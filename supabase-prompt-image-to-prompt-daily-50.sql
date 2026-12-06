-- Team IT Creator Studio — Free-plan daily Prompt Engineering +
-- Image to Prompt allowances: 10 → 50/day
-- Owner order, 2026-12-06 (voice call, decisive):
-- * Prompt Engineering: Free gets 50 prompt generations per
--   Asia/Dhaka calendar day (was 10/day). NOT Unlimited — the old
--   Free card copy "Unlimited Prompt Engine" was wrong.
-- * Image to Prompt: Free gets 50 image prompts per Asia/Dhaka
--   calendar day (was 10/day; its own counter, separate from the
--   Metadata Generator counter, H3 fix).
-- Paid plans stay unlimited. Event Calendar stays 10/day (NOT
-- changed here — free_daily_event_calendar_limit untouched).
--
-- Run ONCE in the Supabase SQL Editor for project
-- team-it-creator-studio (ref zytrenbezdmaexwvnnzp). Safe to run twice
-- (ON CONFLICT upsert). DO NOT RUN without the owner's per-statement
-- approval (his database rule).
--
-- Why these two statements are the whole enforcement change:
-- * check_quota() / record_quota_use() in supabase-quota-enforcement.sql
--   read the limit from public.app_config keys
--   'free_daily_prompt_limit' and 'free_daily_image_to_prompt_limit'
--   (10 when the row is missing). Setting each row to '50' raises the
--   enforced limit for every caller — PromptEngineeringTool and
--   ImageToPrompt (src/lib/toolQuota.ts) — and the website display
--   reads the same keys through getToolDailyLimit() (code default
--   also 50 per tool now).
-- * No function is redefined here and no counter table changes: the
--   daily reset (new Asia/Dhaka day = fresh count) already works,
--   and the counters live in public.user_daily_tool_usage, one row
--   per (user, day, tool).
-- * RUN THIS BEFORE the matching code goes live: until these rows
--   are '50', the server RPCs still enforce 10 while the new code
--   displays 50 — a Free user would see "Today: 0 / 50" and then
--   get blocked at 10.
-- * This file does NOT touch the metadata limit
--   (free_daily_metadata_limit, already 50 — see
--   supabase-metadata-daily-50.sql), the upscale limit, the video
--   limit, or the Event Calendar limit.

insert into public.app_config (key, value)
values ('free_daily_prompt_limit', '50')
on conflict (key) do update set value = excluded.value;

insert into public.app_config (key, value)
values ('free_daily_image_to_prompt_limit', '50')
on conflict (key) do update set value = excluded.value;
