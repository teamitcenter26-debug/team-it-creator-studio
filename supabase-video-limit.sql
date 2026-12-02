-- Team IT Creator Studio — Free-plan monthly video limit
-- Owner request, 2026-11-30 (voice call, FINAL video rule):
--   * FREE plan: 10 video renders per calendar month, then auto-lock
--     until the 1st of next month (or until they buy a paid plan).
--   * PAID plans ('1 Month' / '3 Months' / '6 Months' / '12 Months'):
--     UNLIMITED videos, no monthly cap.
--   * One video = one successful MotionStudio render (job status
--     'done'). Failed renders cost nothing.
--
-- Run this in the Supabase SQL Editor for project
-- team-it-creator-studio (ref zytrenbezdmaexwvnnzp). It only ADDS a
-- table and a config row; it changes no existing data.
--
-- How it is used (client-side, same pattern as the daily metadata
-- limit in src/lib/dailyLimit.ts, but monthly):
--   * MotionStudio reads public.user_monthly_usage.videos for
--     (user_id, this month in Asia/Dhaka, 'YYYY-MM') and blocks
--     Free users at 10;
--   * after each SUCCESSFUL render it records +1 in the same row;
--   * the limit comes from public.app_config key
--     free_monthly_video_limit (default 10 when unreadable).
-- A new month is a new (user_id, month) row, so the count resets
-- automatically on the 1st.

-- =====================================================================
-- user_monthly_usage — Free-plan monthly video-render counter
--    (user_id, month) primary key makes a double increment for one
--    month impossible to store as two rows.
-- =====================================================================
create table if not exists public.user_monthly_usage (
  user_id uuid not null references public.profiles (id) on delete cascade,
  month text not null,
  videos integer not null default 0 check (videos >= 0),
  primary key (user_id, month)
);

alter table public.user_monthly_usage enable row level security;

drop policy if exists "Users can view own monthly usage" on public.user_monthly_usage;
create policy "Users can view own monthly usage"
  on public.user_monthly_usage for select using (auth.uid() = user_id);

-- N3 fix (2026-12-02, supabase-quota-enforcement.sql): the direct
-- INSERT / UPDATE policies are GONE on purpose. The counter is written
-- only by the SECURITY DEFINER RPCs check_quota / record_quota_use.
-- Do NOT re-add an insert/update policy here.
drop policy if exists "Users can insert own monthly usage" on public.user_monthly_usage;
drop policy if exists "Users can update own monthly usage" on public.user_monthly_usage;

-- The original file never granted anything on this table, so the
-- website's own read of the monthly count was denied (the counter
-- silently never enforced). SELECT here makes the display work; only
-- the RPCs can write.
grant select on public.user_monthly_usage to authenticated;

drop policy if exists "Owner can view all monthly usage" on public.user_monthly_usage;
create policy "Owner can view all monthly usage"
  on public.user_monthly_usage for select
  using ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com');

-- =====================================================================
-- app_config — free_monthly_video_limit (default 10)
-- =====================================================================
insert into public.app_config (key, value)
values ('free_monthly_video_limit', '10')
on conflict (key) do nothing;
