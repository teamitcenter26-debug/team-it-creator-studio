-- Shared tracker keys (owner, 2026-12-02 — FINAL).
-- The Adobe API key and the Shutterstock API token are set ONCE by
-- the owner in the Admin panel; every contributor's tracker search
-- uses them. The contributor panel keeps ONLY the Gemini API key box.
-- The third row is the on/off switch for the small inline
-- "Coming Soon" notice in both contributor tracker panels
-- ("1" = shown, "0" = hidden; shown by default).
--
-- Run this ONCE in the Supabase dashboard (SQL Editor). The key rows
-- start empty; the owner then saves the real key/token in /admin.
-- Until this is run, saving a key in the Admin panel reports that
-- the setting is not set up yet instead of pretending it worked.
insert into public.app_config (key, value) values ('adobe_api_key', '') on conflict (key) do nothing;
insert into public.app_config (key, value) values ('shutterstock_api_token', '') on conflict (key) do nothing;
insert into public.app_config (key, value) values ('tracker_coming_soon', '1') on conflict (key) do nothing;
