-- Approval is a durable decision; publication is a separately retryable operation.
-- Keep the private bucket private. No direct writes to storage metadata.
alter table public.event_claim_image_proposals
 add column publication_status text not null default 'not_started'
 check (publication_status in ('not_started','publishing','failed','published')),
 add column publication_attempts integer not null default 0 check (publication_attempts >= 0),
 add column publication_token uuid,
 add column publication_started_at timestamptz,
 add column publication_error text,
 add column published_at timestamptz,
 add column published_by uuid references auth.users(id) on delete set null,
 add column published_image_url text,
 add column approval_cover_url text;

-- A claimant can insert only an untouched publication record.
create policy "claim proposal initial publication fields" on public.event_claim_image_proposals
as restrictive for insert to authenticated
with check (publication_status='not_started' and publication_attempts=0
 and publication_token is null and publication_started_at is null and publication_error is null
 and published_at is null and published_by is null and published_image_url is null
 and approval_cover_url is null);

create policy "super admins preview claim images" on storage.objects
for select to authenticated
using (bucket_id = 'event-claim-images' and (select public.is_super_admin()));

-- Reserved namespace: only an approved proposal may be copied here.
-- Restrictive policies also constrain pre-existing permissive admin/merchant policies.
create policy "approved claim publication insert guard" on storage.objects
as restrictive for insert to authenticated
with check (
 bucket_id <> 'event-images' or split_part(name,'/',1) <> 'claim-approved'
 or ((select public.is_super_admin()) and exists (
  select 1 from public.event_claim_image_proposals p
  where p.status='approved'
    and p.publication_status='publishing'
    and exists (select 1 from public.event_claim_requests c where c.id=p.claim_id and c.event_id=p.event_id and c.claimant_user_id=p.submitted_by and c.status='approved')
    and objects.name='claim-approved/' || p.id::text || '/' || split_part(p.image_url,'/',11)
 ))
);
-- Do not allow overwrites or deletes of this immutable publication namespace via user JWT.
create policy "claim publication immutable update" on storage.objects
as restrictive for update to authenticated
using (bucket_id <> 'event-images' or split_part(name,'/',1) <> 'claim-approved')
with check (bucket_id <> 'event-images' or split_part(name,'/',1) <> 'claim-approved');
create policy "claim publication immutable delete" on storage.objects
as restrictive for delete to authenticated
using (bucket_id <> 'event-images' or split_part(name,'/',1) <> 'claim-approved');

create or replace function public.review_event_claim_image(p_id uuid, p_approve boolean, p_note text default null)
returns void language plpgsql security definer set search_path = '' as $function$
declare v public.event_claim_image_proposals%rowtype; v_path text; v_cover text;
 v_prefix constant text := 'https://uiyrbqqvgnfhfdhedmav.supabase.co/storage/v1/object/public/event-claim-images/';
begin
 if auth.uid() is null or not public.is_super_admin() then raise exception 'Not authorized'; end if;
 if p_approve is null then raise exception 'Decision required'; end if;
 select * into v from public.event_claim_image_proposals where id=p_id and status='pending' for update;
 if not found then raise exception 'Proposal not pending'; end if;
 if p_approve then
   if not v.copyright_confirmed or not exists (
     select 1 from public.event_claim_requests c where c.id=v.claim_id and c.event_id=v.event_id
       and c.claimant_user_id=v.submitted_by and c.status='approved'
   ) then raise exception 'Claim or copyright confirmation invalid'; end if;
   if left(v.image_url,length(v_prefix))<>v_prefix then raise exception 'Invalid private image URL'; end if;
   v_path:=substr(v.image_url,length(v_prefix)+1);
   if split_part(v_path,'/',1)<>v.submitted_by::text or split_part(v_path,'/',2)<>v.claim_id::text
      or v_path !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}[.](jpg|png|webp)$'
      or not exists(select 1 from storage.objects where bucket_id='event-claim-images' and name=v_path)
   then raise exception 'Invalid image upload'; end if;
   select cover_image_url into v_cover from public.events where id=v.event_id;
   if not found then raise exception 'Event not found'; end if;
 end if;
 update public.event_claim_image_proposals set status=case when p_approve then 'approved' else 'rejected' end,
 reviewed_by=auth.uid(),reviewed_at=now(),review_note=left(coalesce(p_note,''),1000),approval_cover_url=v_cover,
 publication_status='not_started',publication_attempts=0,publication_token=null,publication_started_at=null,
 publication_error=null,published_at=null,published_by=null,published_image_url=null where id=p_id;
end; $function$;

create or replace function public.begin_claim_image_publication(p_id uuid)
returns uuid language plpgsql security definer set search_path='' as $function$
declare v public.event_claim_image_proposals%rowtype; token uuid;
begin
 if auth.uid() is null or not public.is_super_admin() then raise exception 'Not authorized'; end if;
 select * into v from public.event_claim_image_proposals where id=p_id and status='approved' for update;
 if not found then raise exception 'Approval required'; end if;
 if v.publication_status='published' then return null; end if;
 if v.publication_status='publishing' and v.publication_started_at > now()-interval '5 minutes'
 then raise exception 'Publication already in progress'; end if;
 token:=gen_random_uuid();
 update public.event_claim_image_proposals set publication_status='publishing',
 publication_token=token,publication_started_at=now(),publication_attempts=publication_attempts+1,
 publication_error=null where id=p_id;
 return token;
end; $function$;

create or replace function public.finish_claim_image_publication(p_id uuid,p_token uuid,p_error text default null)
returns text language plpgsql security definer set search_path='' as $function$
declare v public.event_claim_image_proposals%rowtype; dest text; url text; current_cover text;
begin
 if auth.uid() is null or not public.is_super_admin() then raise exception 'Not authorized'; end if;
 select * into v from public.event_claim_image_proposals where id=p_id and status='approved' for update;
 if not found then raise exception 'Approval required'; end if;
 if v.publication_status='published' then return 'published'; end if;
 if v.publication_status<>'publishing' or p_token is null or v.publication_token is distinct from p_token
 then raise exception 'Stale publication attempt'; end if;
 if p_error is not null then
  update public.event_claim_image_proposals set publication_status='failed',publication_error=left(p_error,500),publication_token=null where id=p_id;
  return 'failed';
 end if;
 dest:='claim-approved/'||v.id::text||'/'||split_part(v.image_url,'/',11);
 url:='https://uiyrbqqvgnfhfdhedmav.supabase.co/storage/v1/object/public/event-images/'||dest;
 if not exists(select 1 from storage.objects where bucket_id='event-images' and name=dest) then raise exception 'Public image copy required'; end if;
 if not exists(select 1 from public.event_claim_requests c where c.id=v.claim_id and c.event_id=v.event_id and c.claimant_user_id=v.submitted_by and c.status='approved') then raise exception 'Claim no longer approved'; end if;
 select cover_image_url into current_cover from public.events where id=v.event_id for update;
 if not found then raise exception 'Event not found'; end if;
 if current_cover is distinct from v.approval_cover_url then raise exception 'Event cover changed since approval; manual review required'; end if;
 update public.events set cover_image_url=url where id=v.event_id;
 update public.event_claim_image_proposals set publication_status='published',published_at=now(),published_by=auth.uid(),published_image_url=url,publication_token=null,publication_error=null where id=p_id;
 return 'published';
end; $function$;

revoke execute on function public.review_event_claim_image(uuid,boolean,text) from public,anon;
revoke execute on function public.begin_claim_image_publication(uuid) from public,anon;
revoke execute on function public.finish_claim_image_publication(uuid,uuid,text) from public,anon;
grant execute on function public.review_event_claim_image(uuid,boolean,text) to authenticated;
grant execute on function public.begin_claim_image_publication(uuid) to authenticated;
grant execute on function public.finish_claim_image_publication(uuid,uuid,text) to authenticated;
