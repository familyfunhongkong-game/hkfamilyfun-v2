-- Applied to production via migration member_read_verified_public_events.
-- Replays only if the policy does not already exist.
do $do$
declare gate text; cover text; base text;
begin
if exists (select 1 from pg_policies where schemaname='public' and tablename='events' and policyname='Members can read verified public events') then return; end if;
select qual into strict gate from pg_policies where schemaname='public' and tablename='events' and policyname='Public first verified revision gate' and permissive='RESTRICTIVE';
select qual into strict cover from pg_policies where schemaname='public' and tablename='events' and policyname='Public requires non-placeholder cover' and permissive='RESTRICTIVE';
select qual into strict base from pg_policies where schemaname='public' and tablename='events' and policyname='Public can view published events';
execute format('create policy "Members can read verified public events" on public.events for select to authenticated using ((%s) and (%s) and (%s))',base,gate,cover);
end $do$;
-- Rollback: drop policy "Members can read verified public events" on public.events;
-- Follow-up: keep predicates synchronized when publication gates change.
