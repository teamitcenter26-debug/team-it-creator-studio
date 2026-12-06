-- Admission page text (owner, 2026-12-06 ~15:03): the two date lines on
-- the public /admission page — "ভর্তি চলবে" (admission period) and
-- "ক্লাস শুরু" (class start) — stored in public.app_config so the owner
-- edits them himself from the Admission tab of the Admin panel, with no
-- code change. The public pages read them from app_config and fall back
-- to the values below when the rows are missing.
--
-- NO new policy or grant is needed for these keys:
--  * reads: the live "Anyone can view public app config" policy already
--    lets everyone (anon included) read every key except the three
--    secret keys (adobe_api_key, shutterstock_api_token, gemini_api_key);
--  * writes: the live "Owner can update app config" policy already lets
--    the owner update any key, and the grants on app_config (select to
--    anon + authenticated, update to authenticated) already exist.
-- Only the two seed rows below are needed — and only once, because
-- there is no INSERT policy for signed-in users, by design. Until this
-- runs, the Admin editor shows the setup notice and the public pages
-- keep showing the current dates below.
insert into public.app_config (key, value) values
  ('admission_dates', '১৬–৩০ ডিসেম্বর ২০২৬'),
  ('admission_class_start', 'জানুয়ারি ২০২৭')
on conflict (key) do nothing;
