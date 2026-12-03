-- Team IT Creator Studio — N2 FIX (part 1 of 2): lock the shared tracker
-- keys out of public reads (2026-12-02)
--
-- WHAT WAS WRONG (finding N2, re-check 2026-12-02):
-- the shared Adobe API key (adobe_api_key) and Shutterstock API token
-- (shutterstock_api_token) live in public.app_config, and the policy
-- "Anyone can view app config" let ANYONE — signed out, no account —
-- read them through the Supabase API. The keys also travelled to every
-- contributor's browser whenever the trackers searched.
--
-- WHAT THIS FILE DOES
--   Replaces the blanket public SELECT with two policies:
--     * "Anyone can view public app config" — anon + signed-in users
--       can still read every app_config key EXCEPT the secret keys.
--       (The Free limits, commission rate, min withdrawal, Coming Soon
--       toggles and everything else the site reads publicly keep
--       working exactly as before.)
--     * "Owner can view tracker keys" — ONLY the owner account
--       (teamitcenter26@gmail.com) can SELECT the secret keys.
--       The Admin panel's key boxes keep working: they run as the
--       owner. The Edge Function proxy reads the keys with the
--       service-role key, which bypasses RLS entirely.
--   The owner-only UPDATE policy is unchanged (it was already
--   owner-only), and the grants are unchanged.
--
-- SYNC (2026-12-03): a third secret key joined the lists — the
-- owner's admin Gemini key ('gemini_api_key', supabase-admin-gemini-key.sql).
-- The same two policies are also written in supabase-referrals.sql
-- and supabase-admin-gemini-key.sql; keep all three files in sync if
-- this ever changes.
--
-- ORDER — READ THIS BEFORE RUNNING:
--   Run this ONLY AFTER BOTH of these are live:
--     1. the tracker-search Edge Function is DEPLOYED
--        (supabase/functions/tracker-search — see its README), AND
--     2. the rewired website code is DEPLOYED (src/lib/trackerSearch.ts
--        + the two tracker components, which search through the proxy
--        instead of reading the keys from the browser).
--   If this SQL runs first, tracker search breaks for everyone: the
--   contributors' browsers can no longer read the keys, and the old
--   client code has no other way to search. After the proxy is live,
--   the keys never reach a browser again — the ONLY remaining readers
--   are the owner (Admin panel) and the proxy (service role).
--
-- Run this ONCE in the Supabase dashboard (SQL Editor) for project
-- team-it-creator-studio (ref zytrenbezdmaexwvnnzp). Safe to run
-- twice (DROP POLICY IF EXISTS).
--
-- NOTE: the same two policies are now also written into
-- supabase-referrals.sql (the file that originally created the blanket
-- policy), so re-running that file later cannot silently reopen the
-- hole. Keep both files in sync if this ever changes.

drop policy if exists "Anyone can view app config" on public.app_config;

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

-- The UPDATE policy stays exactly as it was (owner-only already):
--   "Owner can update app config" — update using email = owner.
-- No INSERT / DELETE policy exists for authenticated users; only the
-- owner (via SQL Editor) manages config rows. Nothing below changes
-- the grants (select to anon + authenticated, update to authenticated);
-- RLS is what gates the two secret keys now.
