-- Team IT Creator Studio — Free-plan daily image-upscale limit
-- Owner request, 2026-11-30 (voice call): free-plan contributors and
-- customers get 10 image upscales a day, free, in the Windows desktop
-- Image Upscaler app. Paid plans are unlimited.
--
-- Run this in the Supabase SQL Editor for project
-- team-it-creator-studio (ref zytrenbezdmaexwvnnzp). It only ADDS a
-- column and a config row; it changes no existing data.
--
-- How it is used (client-side, same pattern as the metadata limit in
-- src/lib/dailyLimit.ts):
--   * the desktop app reads public.user_daily_usage.upscales for
--     (user_id, today in Asia/Dhaka) and blocks Free users at 10;
--   * after each SUCCESSFUL upscale it records +1 in the same row;
--   * the limit comes from public.app_config key
--     free_daily_upscale_limit (default 10 when unreadable).
-- The existing row-level policies on user_daily_usage already cover
-- the new column (they are row-level, not column-level), so no new
-- policy is needed. A new day is a new (user_id, day) row, so the
-- count resets automatically on the Dhaka calendar date.

alter table public.user_daily_usage
  add column if not exists upscales integer not null default 0 check (upscales >= 0);

insert into public.app_config (key, value)
values ('free_daily_upscale_limit', '10')
on conflict (key) do nothing;

comment on table public.app_config is 'Public config: commission_rate_percent, min_withdrawal_bdt, free_daily_metadata_limit, free_daily_upscale_limit.';
