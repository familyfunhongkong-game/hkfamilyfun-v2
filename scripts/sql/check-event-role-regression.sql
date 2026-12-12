-- Read-only role regression; run with administrative SQL connection.
-- No user records, events or policies are modified. Never expose JWT values.
begin;
select set_config('hkff.qa.total',(select count(*)::text from public.events),true);
set local role anon;
select set_config('hkff.qa.public_ids',(select coalesce(jsonb_agg(id order by id),'[]'::jsonb)::text from public.events),true);
do $$ begin
if (select count(*) from public.public_events_i18n) <> jsonb_array_length(current_setting('hkff.qa.public_ids')::jsonb) then raise exception 'Public catalogue count mismatch'; end if;
end $$;
reset role;
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated","email":"qa-nonexistent@example.invalid"}',true);
set local role authenticated;
do $$ begin
if public.is_platform_admin() then raise exception 'Ordinary QA identity is admin'; end if;
if (select coalesce(jsonb_agg(id order by id),'[]'::jsonb) from public.events) <> current_setting('hkff.qa.public_ids')::jsonb then raise exception 'Public/member row parity failed'; end if;
if exists(select 1 from public.events where status<>'published' or coalesce(hidden_pending_confirmation,false) or cover_image_url ilike '%placeholder%') then raise exception 'Invalid event visible to member'; end if;
end $$;
reset role;
select set_config('request.jwt.claims',coalesce((select jsonb_build_object('sub',m.owner_user_id,'role','authenticated','email',coalesce(u.email,''))::text from public.merchants m left join auth.users u on u.id=m.owner_user_id where m.owner_user_id is not null and not exists(select 1 from public.admin_users a where a.status='active' and (a.user_id=m.owner_user_id or lower(a.email)=lower(u.email))) order by m.id limit 1),'{}'),true);
set local role authenticated;
do $$ begin
if auth.uid() is null or public.is_platform_admin() then raise exception 'Non-admin merchant fixture missing'; end if;
if exists(select 1 from public.events e where not (current_setting('hkff.qa.public_ids')::jsonb ? e.id::text) and not exists(select 1 from public.merchants m where m.id=e.merchant_id and m.owner_user_id=auth.uid())) then raise exception 'Merchant sees unauthorized event'; end if;
if exists(select 1 from jsonb_array_elements_text(current_setting('hkff.qa.public_ids')::jsonb) p(id) where not exists(select 1 from public.events e where e.id::text=p.id)) then raise exception 'Merchant cannot see public event'; end if;
end $$;
reset role;
select set_config('request.jwt.claims',coalesce((select jsonb_build_object('sub',user_id,'role','authenticated','email',email)::text from public.admin_users where status='active' and user_id is not null order by user_id limit 1),'{}'),true);
set local role authenticated;
do $$ begin
if not public.is_platform_admin() or (select count(*) from public.events) <> current_setting('hkff.qa.total')::bigint then raise exception 'Admin visibility failed'; end if;
end $$;
reset role;
select 'PASS' as four_role_regression, jsonb_array_length(current_setting('hkff.qa.public_ids')::jsonb) as public_count;
rollback;
