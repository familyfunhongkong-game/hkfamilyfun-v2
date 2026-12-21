-- Review candidate only; not an automatic production migration.
-- Preserve existing public restrictions and merchant/admin policies.
-- Re-run parity and role isolation tests before deployment.
begin;
do $do$
declare gate text; cover text; base text;
begin
select qual into strict gate from pg_policies where schemaname='public' and tablename='events' and policyname='Public first verified revision gate' and permissive='RESTRICTIVE';
select qual into strict cover from pg_policies where schemaname='public' and tablename='events' and policyname='Public requires non-placeholder cover' and permissive='RESTRICTIVE';
select qual into strict base from pg_policies where schemaname='public' and tablename='events' and policyname='Public can view published events';
execute format('create policy "Members can read verified public events" on public.events for select to authenticated using ((%s) and (%s) and (%s))',base,gate,cover);
end $do$;
-- Deliberately rollback: review script, not deployable migration.
rollback;
-- Follow-up: consolidate revision approval predicates to avoid policy drift.
