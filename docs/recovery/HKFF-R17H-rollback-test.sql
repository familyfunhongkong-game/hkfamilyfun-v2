-- HKFF Production only. Dry-run rollback rehearsal; no persistent changes.
-- Tested 2026-12-26 after Long Caring localization. If any future revisions change,
-- identity parity fails safely. Do not replace ROLLBACK with COMMIT without release approval.
BEGIN;
DO $rollback$
DECLARE p record; role_before text:=current_user; ids_before uuid[]; ids_after uuid[]; members_before uuid[]; members_after uuid[]; id_target uuid:='29a20336-18d9-4f4c-bb21-e6c7ad62df80'; old_part text; new_part text; new_stamp timestamptz; n int:=0;
BEGIN
 PERFORM set_config('lock_timeout','5s',true);
 LOCK TABLE public.events IN ACCESS EXCLUSIVE MODE;
 SELECT approved_revision INTO STRICT new_stamp FROM hkff_r17g_private.event_publication_approvals WHERE event_id=id_target;
 old_part:=format('(id = %L::uuid) AND (updated_at = %L::timestamp with time zone)',id_target::text,'2026-12-25 01:58:43.440664+00');
 new_part:=format('(id = %L::uuid) AND (updated_at = %L::timestamp with time zone)',id_target::text,to_char(new_stamp AT TIME ZONE 'UTC','YYYY-MM-DD HH24:MI:SS.US')||'+00');
 EXECUTE 'SET LOCAL ROLE anon'; SELECT array_agg(id ORDER BY id) INTO ids_before FROM public.public_events_i18n; EXECUTE format('SET LOCAL ROLE %I',role_before);
 EXECUTE 'SET LOCAL ROLE authenticated'; SELECT array_agg(id ORDER BY id) INTO members_before FROM public.events; EXECUTE format('SET LOCAL ROLE %I',role_before);
 FOR p IN SELECT * FROM hkff_r17g_private.policy_backup WHERE policyname IN ('Public first verified revision gate','Members can read verified public events') LOOP
  IF length(p.qual)-length(replace(p.qual,old_part,''))<>length(old_part) THEN RAISE EXCEPTION 'Unexpected backup policy'; END IF;
  EXECUTE format('ALTER POLICY %I ON public.events USING (%s)',p.policyname,replace(p.qual,old_part,new_part)); n:=n+1;
 END LOOP;
 IF n<>2 THEN RAISE EXCEPTION 'Expected two backed-up policies'; END IF;
 EXECUTE 'SET LOCAL ROLE anon'; SELECT array_agg(id ORDER BY id) INTO ids_after FROM public.public_events_i18n; EXECUTE format('SET LOCAL ROLE %I',role_before);
 EXECUTE 'SET LOCAL ROLE authenticated'; SELECT array_agg(id ORDER BY id) INTO members_after FROM public.events; EXECUTE format('SET LOCAL ROLE %I',role_before);
 IF ids_before IS DISTINCT FROM ids_after OR members_before IS DISTINCT FROM members_after THEN RAISE EXCEPTION 'Rollback parity failed; rollback transaction'; END IF;
END $rollback$;
SELECT 'PASS: rollback preserves catalogue and translated card' AS result;
ROLLBACK;
