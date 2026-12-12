-- Social media links in the site footer (owner, 2026-12-10 ~13:02):
-- the owner adds every social profile link himself from the Admin
-- panel ("সোশ্যাল মিডিয়া" tab); the footer on the homepage (and
-- every page) shows the ones he set, and a visitor clicking one goes
-- straight to that social profile. A platform with no link saved is
-- hidden. Values start empty — the owner fills in his real links;
-- nothing is invented here.
--
-- NO new policy or grant is needed for these keys:
--  * reads: the live "Anyone can view public app config" policy already
--    lets everyone (anon included) read every key except the three
--    secret keys (adobe_api_key, shutterstock_api_token, gemini_api_key);
--  * writes: the live "Owner can update app config" policy already lets
--    the owner update any key, and the grants on app_config (select to
--    anon + authenticated, update to authenticated) already exist.
-- Only the seed rows below are needed — and only once, because
-- there is no INSERT policy for signed-in users, by design. Until this
-- runs, the Admin editor shows the setup notice and the footer shows
-- no social links.
insert into public.app_config (key, value) values
  ('social_facebook', ''),
  ('social_youtube', ''),
  ('social_instagram', ''),
  ('social_tiktok', ''),
  ('social_whatsapp', ''),
  ('social_telegram', ''),
  ('social_linkedin', ''),
  ('social_x', '')
on conflict (key) do nothing;
