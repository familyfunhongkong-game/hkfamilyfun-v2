-- Run only against the isolated HK Family Fun staging project.
-- All fixture edits are rolled back, including changes made by triggers.
begin;
set local role anon;
select set_config('hkff.qa_event',(select id::text from public.public_events_i18n where status='published' and start_date>=timezone('Asia/Hong_Kong',now())::date limit 1),true);
set local role anon;
do $$begin assert exists(select 1 from public.public_events_i18n where id=current_setting('hkff.qa_event')::uuid),'baseline visible'; end$$;
reset role;
savepoint baseline;
update public.events set status='archived' where id=current_setting('hkff.qa_event')::uuid;
set local role anon;
do $$begin assert not exists(select 1 from public.public_events_i18n where id=current_setting('hkff.qa_event')::uuid),'archived leaked'; end$$;
rollback to baseline;
update public.events set hidden_pending_confirmation=true where id=current_setting('hkff.qa_event')::uuid;
set local role anon;
do $$begin assert not exists(select 1 from public.public_events_i18n where id=current_setting('hkff.qa_event')::uuid),'held leaked'; end$$;
rollback to baseline;
update public.events set start_date=timezone('Asia/Hong_Kong',now())::date-1,end_date=timezone('Asia/Hong_Kong',now())::date-1 where id=current_setting('hkff.qa_event')::uuid;
set local role anon;
do $$begin assert not exists(select 1 from public.public_events_i18n where id=current_setting('hkff.qa_event')::uuid),'expired leaked'; end$$;
rollback to baseline;
update public.events set start_date=timezone('Asia/Hong_Kong',now())::date,end_date=timezone('Asia/Hong_Kong',now())::date where id=current_setting('hkff.qa_event')::uuid;
set local role anon;
do $$begin assert exists(select 1 from public.public_events_i18n where id=current_setting('hkff.qa_event')::uuid),'end date excluded prematurely'; end$$;
rollback to baseline;
update public.events set start_date=timezone('Asia/Hong_Kong',now())::date+10,end_date=timezone('Asia/Hong_Kong',now())::date+11,hidden_pending_confirmation=false where id=current_setting('hkff.qa_event')::uuid;
set local role anon;
do $$begin assert exists(select 1 from public.public_events_i18n where id=current_setting('hkff.qa_event')::uuid and start_date=timezone('Asia/Hong_Kong',now())::date+10),'new schedule missing'; end$$;
rollback to baseline;
update public.events
set status='postponed'
where id=current_setting('hkff.qa_event')::uuid;
set local role anon;
do $qa$
begin
  assert not exists (
    select 1 from public.public_events_i18n
    where id=current_setting('hkff.qa_event')::uuid
  ), 'postponed event still publicly discoverable';
end
$qa$;
reset role;

update public.events
set status='cancelled'
where id=current_setting('hkff.qa_event')::uuid and status='postponed';
set local role anon;
do $qa$
begin
  assert not exists (
    select 1 from public.public_events_i18n
    where id=current_setting('hkff.qa_event')::uuid
  ), 'cancelled event still publicly discoverable';
end
$qa$;
rollback;
select 'PASS: public baseline, archive, hold, expiry, inclusive end date, replacement dates, postponement and cancellation' as checks;
