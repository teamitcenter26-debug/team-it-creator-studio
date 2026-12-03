-- Team IT Creator Studio — Gemini fallback usage log + monthly cap
-- (owner decision 2026-12-03 ~18:06: FALLBACK — when a contributor's
-- own Gemini key fails, the admin's paid Gemini key steps in once,
-- server-side, via supabase/functions/gemini-fallback).
--
-- WHAT THIS FILE DOES (run ONCE in the Supabase dashboard, SQL
-- Editor, project team-it-creator-studio, ref zytrenbezdmaexwvnnzp):
--   1. Creates public.gemini_fallback_usage — one row per Gemini
--      attempt made through the fallback (user, model, success,
--      error code, time), so the owner can see how much of his key
--      is being spent.
--   2. Seeds the monthly fallback budget
--      (app_config gemini_fallback_monthly_cap = '500' calls/month;
--      the owner changes it in /admin). A cap of 0 switches the
--      fallback off entirely.
--
-- ORDER: run this file BEFORE deploying the gemini-fallback Edge
-- Function. The gemini_api_key row + its owner-only policies are
-- already live (supabase-admin-gemini-key.sql ran 2026-12-03 ~18:10)
-- and this file does NOT touch them. The file is safe to run twice
-- (CREATE TABLE IF NOT EXISTS / ON CONFLICT DO NOTHING).
--
-- NOT RUN YET — prepared locally 2026-12-03; needs the owner's
-- approval before it is run in the SQL Editor.

create table if not exists public.gemini_fallback_usage (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  model text not null,
  success boolean not null,
  error_code text,
  created_at timestamptz not null default now()
);

alter table public.gemini_fallback_usage enable row level security;

-- Owner-only read (same pattern as the other owner policies):
-- only teamitcenter26@gmail.com can SELECT the usage rows, so a
-- future Admin view can show the spend. No INSERT/UPDATE/DELETE
-- policy for authenticated users: only the service-role Edge
-- Function writes rows (service role bypasses RLS).
drop policy if exists "Owner can view fallback usage" on public.gemini_fallback_usage;
create policy "Owner can view fallback usage"
  on public.gemini_fallback_usage for select
  using ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com');

-- Monthly fallback budget (default 500 calls/month). The number is
-- not a secret, so it stays readable under the public app_config
-- policy like any other non-secret setting.
insert into public.app_config (key, value)
  values ('gemini_fallback_monthly_cap', '500')
  on conflict (key) do nothing;

-- NOTE (stale DROP, not fixed here): supabase-tracker-keys-lockdown.sql
-- and supabase-referrals.sql still DROP the old policy name
-- "Anyone can view app config" — re-running either file would hit
-- ERROR 42710 (policy "Anyone can view public app config" already
-- exists), the same failure the admin-gemini-key SQL hit on its
-- first run (2026-12-03 ~18:09). Fix those two files' DROP names
-- before re-running either of them. This file does not touch those
-- policies.
