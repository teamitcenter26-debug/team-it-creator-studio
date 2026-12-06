-- SUPERSEDED 2026-12-06 (owner order, voice call): the Free-plan
-- upscale rule is now 50 per Asia/Dhaka day — see
-- supabase-upscaler-daily-50.sql. This file's lifetime-10 rule no
-- longer applies. The user_total_usage table it created is left in
-- place (historical counts only); do not re-run this file.
--
-- Team IT Creator Studio — Free-plan LIFETIME image-upscale allowance
-- Owner request, 2026-11-30 (voice call, CORRECTED ~16:34 — SUPERSEDES
-- the 10/day rule): a Free-plan contributor/customer gets 10 image
-- upscales TOTAL, one time, ever ("একবারই থাকবে", "সর্বোচ্চ দশটা").
-- It does NOT reset daily. After the 10th free upscale the upscaler
-- locks until they buy a paid plan. Paid plans are unlimited.
--
-- Run this in the Supabase SQL Editor for project
-- team-it-creator-studio (ref zytrenbezdmaexwvnnzp). It only ADDS a
-- table and a config row; it changes no existing data.
--
-- How it is used (client-side, in the Windows desktop Image Upscaler):
--   * the desktop app reads public.user_total_usage.upscales for the
--     signed-in user and blocks Free users at 10;
--   * after each SUCCESSFUL upscale it records +1 in the same row;
--   * the limit comes from public.app_config key free_upscale_limit
--     (default 10 when unreadable).
-- One row per user (user_id primary key) — the count never resets.
--
-- N3 NOTE (2026-12-02, supabase-quota-enforcement.sql): the server-side
-- RPC record_upscale_use() now exists for this counter (atomic +1,
-- refused at 10, never resettable). The direct INSERT / UPDATE policies
-- below STAY until the desktop app migrates to that RPC — removing them
-- first would break the desktop app's counting. See SECTION C of
-- supabase-quota-enforcement.sql before touching these policies.
--
-- NOTE: an earlier draft of this file added a daily `upscales` column
-- to public.user_daily_usage. That shape was WRONG for a lifetime
-- allowance and was never run live. If it was ever run by mistake,
-- the cleanup lines below remove it and its config key (no real data
-- is lost — the column never held real counts).

-- Drop the wrong daily shape if it somehow exists (no-op otherwise).
alter table public.user_daily_usage
  drop column if exists upscales;

delete from public.app_config where key = 'free_daily_upscale_limit';

-- =====================================================================
-- user_total_usage — Free-plan LIFETIME upscale counter
--    user_id primary key: one row per user, the count never resets.
-- =====================================================================
create table if not exists public.user_total_usage (
  user_id uuid not null references public.profiles (id) on delete cascade,
  upscales integer not null default 0 check (upscales >= 0),
  primary key (user_id)
);

alter table public.user_total_usage enable row level security;

drop policy if exists "Users can view own total usage" on public.user_total_usage;
create policy "Users can view own total usage"
  on public.user_total_usage for select using (auth.uid() = user_id);

drop policy if exists "Users can insert own total usage" on public.user_total_usage;
create policy "Users can insert own total usage"
  on public.user_total_usage for insert with check (auth.uid() = user_id);

drop policy if exists "Users can update own total usage" on public.user_total_usage;
create policy "Users can update own total usage"
  on public.user_total_usage for update using (auth.uid() = user_id);

drop policy if exists "Owner can view all total usage" on public.user_total_usage;
create policy "Owner can view all total usage"
  on public.user_total_usage for select
  using ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com');

-- =====================================================================
-- app_config — free_upscale_limit (default 10)
-- =====================================================================
insert into public.app_config (key, value)
values ('free_upscale_limit', '10')
on conflict (key) do nothing;
