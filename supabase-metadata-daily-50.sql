-- Team IT Creator Studio — Free-plan daily metadata allowance: 10 → 50/day
-- Owner order, 2026-12-06 (voice call, FINAL free-plan spec ~12:01):
-- a Free-plan contributor gets 50 metadata generations per Asia/Dhaka
-- calendar day (was 10/day). Paid plans stay unlimited.
--
-- Run ONCE in the Supabase SQL Editor for project
-- team-it-creator-studio (ref zytrenbezdmaexwvnnzp). Safe to run twice
-- (ON CONFLICT upsert). DO NOT RUN without the owner's per-statement
-- approval (his database rule).
--
-- Why this one statement is the whole enforcement change:
-- * check_quota() / record_quota_use() in supabase-quota-enforcement.sql
--   read the limit from public.app_config key 'free_daily_metadata_limit'
--   (10 when the row is missing). Setting the row to '50' raises the
--   enforced limit for every caller — Metadata Generator, Image to
--   Prompt's own counter is SEPARATE (free_daily_image_to_prompt_limit,
--   untouched here), and the website display reads the same key through
--   getDailyLimit() in src/lib/dailyLimit.ts (code default also 50).
-- * No function is redefined here and no counter table changes: the
--   daily reset (new Asia/Dhaka day = fresh count) already works.
-- * This file does NOT touch the Prompt Engineering limit
--   (free_daily_prompt_limit, still 10 in code) even though the Free
--   card now says "Unlimited Prompt Engine" — that count is flagged
--   for the owner to confirm before any change is made to it.
-- * This file does NOT touch the video limit (free_monthly_video_limit)
--   or the Image to Prompt limit either.

insert into public.app_config (key, value)
values ('free_daily_metadata_limit', '50')
on conflict (key) do update set value = excluded.value;
