-- All Stock Market referral links (owner, 2026-12-09 ~16:19): the
-- referral links in the box on the public /about page, next to the
-- CSB Gen Pro box — stored in public.app_config as one JSON array
-- so the owner adds them himself from the Admin panel, with no
-- code change. Contributors click a market's box and go outside to
-- that marketplace in a new tab, where they can open an account
-- with the owner's referral link. The five rows below are the
-- links he supplied himself (voice calls 2026-12-09 ~16:20
-- Shutterstock, ~16:21 Magnific, ~16:21 Vecteezy, ~16:22 Pond5,
-- ~16:25 Dreamstime)
-- — nothing here is invented; more follow from him, one by one.
-- (The Vecteezy URL is vecteezy.com — it stays named "Vecteezy"
-- even though he once called it "Bigstock" while speaking.)
--
-- NO new policy or grant is needed for this key:
--  * reads: the live "Anyone can view public app config" policy already
--    lets everyone (anon included) read every key except the three
--    secret keys (adobe_api_key, shutterstock_api_token, gemini_api_key);
--  * writes: the live "Owner can update app config" policy already lets
--    the owner update any key, and the grants on app_config (select to
--    anon + authenticated, update to authenticated) already exist.
-- Only the one seed row below is needed — and only once, because
-- there is no INSERT policy for signed-in users, by design. Until this
-- runs, the Admin editor shows the setup notice and the public page
-- keeps showing the current list below.
insert into public.app_config (key, value) values
  ('stock_market_links', '[{"name":"Shutterstock","link":"https://submit.shutterstock.com/?rid=398826969&language=en"},{"name":"Magnific","link":"https://contributor.magnific.com?utm_campaign=amirunbegum93&utm_medium=referral-content&utm_source=referral"},{"name":"Vecteezy","link":"https://www.vecteezy.com/contributors?ref=25d77782-cded-4614-b473-dbf17af55a17&sub_id=default"},{"name":"Pond5","link":"https://www.pond5.com?ref=AMIRUNBEGUM45209"},{"name":"Dreamstime","link":"https://www.dreamstime.com/#res55494106"}]')
on conflict (key) do nothing;
