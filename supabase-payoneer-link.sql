-- Payoneer Sign Up header button (owner, 2026-12-09 ~18:54, voice
-- call): the name + link in the header button between All Stock
-- Market and CSVGen Pro — "Payoneer Sign Up" linking out to his
-- Payoneer referral link, where new contributors open an account —
-- stored in public.app_config so the owner edits them himself from
-- the Admin panel, with no code change. The header reads them from
-- app_config and falls back to the values below when the rows are
-- missing. Same pattern as supabase-csvgen-link.sql.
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
-- runs, the Admin editor shows the setup notice and the header keeps
-- showing the current name + link below.
insert into public.app_config (key, value) values
  ('payoneer_name', 'Payoneer Sign Up'),
  ('payoneer_link', 'http://share.payoneer.com/nav/jrKtU13oQumhfRPwB7CAeBOTMS721aUL05PSJaLcUbRTtnLzu6kNTUENMVoF6IPFpe7mkm39Le5G5Wme8DDbgA2')
on conflict (key) do nothing;
