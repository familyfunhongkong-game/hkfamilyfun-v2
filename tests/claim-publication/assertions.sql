\set ON_ERROR_STOP on
-- Test real PostgreSQL RLS and RPC transitions against synthetic local rows.
set role authenticated;
select set_config('request.jwt.claim.sub','20000000-0000-4000-8000-000000000002',false);
do $$
begin
 begin
 insert into public.event_claim_image_proposals(id,claim_id,event_id,submitted_by,image_url,copyright_confirmed,publication_status)
 values ('60000000-0000-4000-8000-000000000006','40000000-0000-4000-8000-000000000004','30000000-0000-4000-8000-000000000003',auth.uid(),'invalid',true,'published');
 raise exception 'forged status allowed';
 exception when insufficient_privilege then null; end;
 if exists(select 1 from storage.objects where bucket_id='event-claim-images') then raise exception 'private leak'; end if;
 begin
 insert into storage.objects values ('event-images','claim-approved/forged.png');
 raise exception 'merchant public namespace bypass';
 exception when insufficient_privilege then null; end;
end $$;
insert into public.event_claim_image_proposals(id,claim_id,event_id,submitted_by,image_url,copyright_confirmed)
 values ('60000000-0000-4000-8000-000000000006','40000000-0000-4000-8000-000000000004','30000000-0000-4000-8000-000000000003',auth.uid(),'https://uiyrbqqvgnfhfdhedmav.supabase.co/storage/v1/object/public/event-claim-images/20000000-0000-4000-8000-000000000002/40000000-0000-4000-8000-000000000004/50000000-0000-4000-8000-000000000005.png',true);
do $$ begin
 begin perform public.review_event_claim_image('60000000-0000-4000-8000-000000000006',true);raise exception 'merchant approved';exception when raise_exception then if sqlerrm<>'Not authorized' then raise;end if;end;
end $$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',false);
do $$ begin
 if not exists(select 1 from storage.objects where bucket_id='event-claim-images') then raise exception 'admin preview denied';end if;
 begin insert into storage.objects values ('event-images','claim-approved/60000000-0000-4000-8000-000000000006/50000000-0000-4000-8000-000000000005.png');raise exception 'premature copy';exception when insufficient_privilege then null;end;
end $$;
select public.review_event_claim_image('60000000-0000-4000-8000-000000000006',true);
reset role;
do $$ begin
 if (select cover_image_url from public.events limit 1)<>'original' then raise exception 'approval changed cover';end if;
 if (select publication_status from public.event_claim_image_proposals limit 1)<>'not_started' then raise exception 'invalid approval state';end if;
end $$;
set role authenticated;
do $$
declare t uuid; t2 uuid; p constant uuid:='60000000-0000-4000-8000-000000000006';
begin
 t:=public.begin_claim_image_publication(p);
 begin perform public.begin_claim_image_publication(p);raise exception 'duplicate start';exception when raise_exception then if sqlerrm<>'Publication already in progress' then raise;end if;end;
 begin perform public.finish_claim_image_publication(p,t);raise exception 'published without copy';exception when raise_exception then if sqlerrm<>'Public image copy required' then raise;end if;end;
 if public.finish_claim_image_publication(p,t,'synthetic network failure')<>'failed' then raise exception 'failure not persisted';end if;
 t2:=public.begin_claim_image_publication(p);
 begin perform public.finish_claim_image_publication(p,t);raise exception 'stale token accepted';exception when raise_exception then if sqlerrm<>'Stale publication attempt' then raise;end if;end;
 insert into storage.objects values ('event-images','claim-approved/60000000-0000-4000-8000-000000000006/50000000-0000-4000-8000-000000000005.png');
 if public.finish_claim_image_publication(p,t2)<>'published' then raise exception 'retry failed';end if;
 if public.begin_claim_image_publication(p) is not null then raise exception 'duplicate publish';end if;
 if public.finish_claim_image_publication(p,t2)<>'published' then raise exception 'idempotency failed';end if;
 delete from storage.objects where bucket_id='event-images'; if found then raise exception 'immutable copy deleted';end if;
end $$;
reset role;
do $$ begin
 if (select publication_attempts from public.event_claim_image_proposals limit 1)<>2 then raise exception 'attempt count';end if;
 if (select cover_image_url from public.events limit 1) not like '%/event-images/claim-approved/%' then raise exception 'wrong cover';end if;
 if has_function_privilege('anon','public.begin_claim_image_publication(uuid)','EXECUTE') then raise exception 'anonymous RPC';end if;
end $$;
set role anon;
do $$ begin
 if exists(select 1 from storage.objects where bucket_id='event-claim-images') then raise exception 'anon private read';end if;
 if not exists(select 1 from storage.objects where bucket_id='event-images') then raise exception 'public object invisible';end if;
end $$;
reset role;
select 'PASS: isolated PostgreSQL RLS, approval, retry, stale token, immutable copy, public visibility' as result;
