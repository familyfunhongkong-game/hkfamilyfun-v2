-- Recorded from successful Production migration 20261207151036; idempotent privilege removal.
revoke truncate on table public.community_tips, public.community_tip_replies from authenticated;
