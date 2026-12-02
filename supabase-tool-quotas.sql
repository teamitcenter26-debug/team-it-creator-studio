-- Team IT Creator Studio — Free-plan daily quotas for the two newest tools
-- Owner request, 2026-12-02 (voice call — free/paid plan rules):
--   * FREE plan: 10 uses per Asia/Dhaka calendar day on each tool,
--     then the action locks until tomorrow (or until they buy a paid
--     plan). Paid plans are UNLIMITED.
--   * Event Calendar: ONE download (CSV or Word File) = 1 use. Copy
--     keywords, filtering, browsing and viewing cost nothing.
--   * Prompt Engineering: ONE Generate click = 1 use, however many
--     prompts it produces. Copy / Clear / Export of already generated
--     prompts cost nothing.
--   * The PricingCard already promises both limits on the Free card
--     ("Event Calendar — 10 uses per day", "Prompt Engineering — 10
--     prompt generations per day"); this file is the missing half
--     that makes the promise true.
--
-- Run this ONCE in the Supabase SQL Editor for project
-- team-it-creator-studio (ref zytrenbezdmaexwvnnzp). It only ADDS a
-- table, its policies and two config rows; it changes no existing
-- data. It is safe to run twice (IF NOT EXISTS / ON CONFLICT).
--
-- How it is used (client-side, same pattern as the daily metadata
-- limit in src/lib/dailyLimit.ts and the monthly video limit in
-- src/lib/monthlyVideoLimit.ts):
--   * src/lib/toolQuota.ts reads public.user_daily_tool_usage.uses
--     for (user_id, today in Asia/Dhaka, tool) and blocks Free users
--     at 10;
--   * after each SUCCESSFUL action it records +1 in the same row;
--   * the limits come from public.app_config keys
--     free_daily_event_calendar_limit and free_daily_prompt_limit
--     (default 10 when unreadable).
-- A new day is a new (user_id, day, tool) row, so the count resets
-- automatically at midnight Asia/Dhaka.
-- Until this file is run, the tools stay open for everyone: a
-- missing user_daily_tool_usage table means usage is unknown (null)
-- and the gate never blocks on a guess.

-- =====================================================================
-- user_daily_tool_usage — Free-plan daily per-tool counter
--    (user_id, day, tool) primary key makes a double increment for
--    one day impossible to store as two rows. A NEW table (not new
--    columns on user_daily_usage): the generations column there
--    belongs to metadata generations, and sharing it would let
--    metadata use eat these tools' quota. One row per tool also
--    means a future tool needs no schema change — just a new tool
--    key and an app_config row.
-- =====================================================================
create table if not exists public.user_daily_tool_usage (
  user_id uuid not null references public.profiles (id) on delete cascade,
  day text not null,
  tool text not null,
  uses integer not null default 0 check (uses >= 0),
  primary key (user_id, day, tool)
);

alter table public.user_daily_tool_usage enable row level security;

drop policy if exists "Users can view own daily tool usage" on public.user_daily_tool_usage;
create policy "Users can view own daily tool usage"
  on public.user_daily_tool_usage for select using (auth.uid() = user_id);

drop policy if exists "Users can insert own daily tool usage" on public.user_daily_tool_usage;
create policy "Users can insert own daily tool usage"
  on public.user_daily_tool_usage for insert with check (auth.uid() = user_id);

drop policy if exists "Users can update own daily tool usage" on public.user_daily_tool_usage;
create policy "Users can update own daily tool usage"
  on public.user_daily_tool_usage for update using (auth.uid() = user_id);

drop policy if exists "Owner can view all daily tool usage" on public.user_daily_tool_usage;
create policy "Owner can view all daily tool usage"
  on public.user_daily_tool_usage for select
  using ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com');

grant select, insert, update on public.user_daily_tool_usage to authenticated;

comment on table public.user_daily_tool_usage is 'Free-plan daily per-tool counter, keyed by (user_id, day, tool). Event Calendar downloads and Prompt Engineering generations, 10/day each.';

-- =====================================================================
-- app_config — the two Free daily limits (default 10 each)
-- =====================================================================
insert into public.app_config (key, value)
values ('free_daily_event_calendar_limit', '10')
on conflict (key) do nothing;

insert into public.app_config (key, value)
values ('free_daily_prompt_limit', '10')
on conflict (key) do nothing;
