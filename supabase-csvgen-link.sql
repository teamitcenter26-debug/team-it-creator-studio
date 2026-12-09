-- CSB Gen Pro link box (owner, 2026-12-09 ~16:10): the name + link in
-- the box on the public /about page — "CSB Gen Pro" linking out to his
-- separate panel — stored in public.app_config so the owner edits them
-- himself from the Admin panel, with no code change. The public page
-- reads them from app_config and falls back to the values below when
-- the rows are missing.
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
-- runs, the Admin editor shows the setup notice and the public page
-- keeps showing the current name + link below.
insert into public.app_config (key, value) values
  ('csvgen_name', 'CSB Gen Pro'),
  ('csvgen_link', 'https://csvgen.pro/?ref=DC4BG')
on conflict (key) do nothing;
