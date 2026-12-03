-- Team IT Creator Studio — Admin Gemini key (owner, 2026-12-03).
--
-- The owner's paid Gemini key lives in the ADMIN dashboard only
-- (key control correction, voice call 2026-12-03 ~17:50–17:51, which
-- supersedes the 17:47 plan to keep his paid key in the contributor
-- panel). The Admin panel gets a Gemini key box for it
-- (src/lib/adminGeminiKey.ts + src/app/admin/page.tsx, section
-- "geminiKey"). Contributors still use ONLY their own key, in their
-- own contributor panel, for their own generation.
--
-- WHAT THIS FILE DOES (run ONCE in the Supabase dashboard, SQL
-- Editor, project team-it-creator-studio, ref zytrenbezdmaexwvnnzp):
--   1. Seeds the app_config row for the key (starts empty; the owner
--      then saves his paid key in /admin). Until this runs, saving in
--      the Admin panel reports "not set up yet" instead of pretending
--      it worked.
--   2. Adds 'gemini_api_key' to BOTH app_config SELECT policies, so
--      the new key is owner-only like the two tracker keys:
--        * "Anyone can view public app config" — everyone can still
--          read every key EXCEPT the three secret keys.
--        * "Owner can view tracker keys" — ONLY the owner account
--          (teamitcenter26@gmail.com) can SELECT the three secret
--          keys. The Admin panel's key box runs as the owner.
--
-- ORDER — READ THIS BEFORE RUNNING:
--   Run the WHOLE file, seed + policies together. NEVER run the seed
--   insert on its own: until the policies below run, the current
--   public policy would let ANYONE read the new key through the
--   Supabase API. The file is safe to run twice (ON CONFLICT DO
--   NOTHING / DROP POLICY IF EXISTS).
--
-- SYNC: the same two policies are also written in
-- supabase-tracker-keys-lockdown.sql and supabase-referrals.sql
-- (the files that originally created them). All three files were
-- updated together with 'gemini_api_key', so re-running any of them
-- later cannot silently reopen the hole. Keep all three in sync if
-- this ever changes.
--
-- NOT RUN YET — prepared locally 2026-12-03; needs the owner's
-- approval before it is run in the SQL Editor.

insert into public.app_config (key, value) values ('gemini_api_key', '') on conflict (key) do nothing;

drop policy if exists "Anyone can view public app config" on public.app_config;
create policy "Anyone can view public app config"
  on public.app_config for select
  using (key not in ('adobe_api_key', 'shutterstock_api_token', 'gemini_api_key'));

drop policy if exists "Owner can view tracker keys" on public.app_config;
create policy "Owner can view tracker keys"
  on public.app_config for select
  using (
    key in ('adobe_api_key', 'shutterstock_api_token', 'gemini_api_key')
    and (auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com'
  );
