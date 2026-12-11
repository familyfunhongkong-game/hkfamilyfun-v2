-- Keep moderation, expiry and organizer notices distinct. Existing public views
-- continue to require status = 'published' and therefore exclude both states.
alter table public.events
  drop constraint if exists events_status_check,
  drop constraint if exists events_status_allowed,
  add constraint events_status_allowed check (
    status in ('draft', 'submitted', 'approved', 'published', 'rejected',
               'archived', 'cancelled', 'postponed')
  );
