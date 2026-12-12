-- ⚠️ DO NOT RE-RUN (security audit 2026-12-11): re-running reverts check_quota/record_quota_use to the pre-2026-12-07 version (Free video quota returns) and record_upscale_use to lifetime-10.
-- Kept as history only. Current fixes: supabase-security-fixes-2026-12-11.sql

-- Team IT Creator Studio — N3 FIX: server-side free-quota enforcement (2026-12-02)
--
-- WHAT WAS WRONG (finding N3 / F-A23-02 / S-03, re-check 2026-12-02):
-- the five free-quota counters were written directly from the browser
-- (read-then-write on the counter tables), and every counter table had
-- an unrestricted "Users can insert/update own" policy. Any technically
-- able user could reset their own counters to 0 through the Supabase
-- API and use the free tools without limit.
--
-- WHAT THIS FILE DOES
--   1. Two SECURITY DEFINER RPCs that are the ONLY write path for the
--      website counters. Both run as the database owner, so they
--      work after the direct-write policies below are removed:
--        check_quota(p_kind)       — read-only: is one more use allowed?
--        record_quota_use(p_kind)  — atomic check-and-increment (+1, and
--                                    refuses when the counter is already
--                                    at the limit). A user can only ever
--                                    ADD ONE to their OWN counter, never
--                                    set it, decrease it or reset it.
--      p_kind is one of 'metadata' | 'video' | 'event-calendar' |
--      'prompt-engineering' | 'image-to-prompt'. Day/month keys are computed server-side
--      in Asia/Dhaka — the browser can no longer pick the day.
--   2. Drops the direct INSERT / UPDATE policies on the three website
--      counter tables (user_daily_usage, user_daily_tool_usage,
--      user_monthly_usage) and revokes the matching grants, so the
--      counters are read-only for users (SELECT own stays, so the
--      dashboard and the tools still show the used counts).
--   3. Creates record_upscale_use() for the DESKTOP app to adopt later.
--      The user_total_usage policy tightening is in SECTION C below and
--      is COMMENTED OUT on purpose — the desktop app still writes that
--      counter directly today, and removing its write policy before it
--      migrates to the RPC would break its counting. Do NOT uncomment
--      Section C until the desktop app (v1.0.3+) records upscales
--      through record_upscale_use().
--
-- QUOTAS (UNCHANGED — owner rules, do not edit the numbers here):
--   metadata 10/day, video 10/month, event-calendar 10/day,
--   prompt-engineering 10/day, image-to-prompt 10/day,
--   upscales 10 TOTAL (lifetime).
--   Paid plans and the owner account are unlimited (same exemption as
--   ToolGate and the quota hooks). Paid-only tools (IP Risk Checker,
--   Metadata Remover, Script Collection, trackers) are gated by the
--   plan check, NOT by these counters — this file does not touch them.
--
-- FAIL-CLOSED: the rewired website code (src/lib/dailyLimit.ts,
-- src/lib/toolQuota.ts, src/lib/monthlyVideoLimit.ts) treats a missing
-- or erroring RPC as "not allowed" for Free users. That is why the
-- ORDER MATTERS:
--   RUN THIS SQL FIRST, then deploy the website code that calls the
--   RPCs. If the code goes live before this SQL runs, Free users are
--   blocked on every gated tool until the SQL runs.
--
-- Run this ONCE in the Supabase dashboard (SQL Editor) for project
-- team-it-creator-studio (ref zytrenbezdmaexwvnnzp). Safe to run
-- twice (CREATE OR REPLACE / DROP POLICY IF EXISTS).
--
-- NOTE (N5 hardening): both new functions set search_path = public,
-- so they cannot be redirected by a search_path attack.

-- =====================================================================
-- 1. check_quota — read-only: is one more use allowed right now?
--    Returns jsonb { allowed, used, limit, unlimited, reason? }.
--    allowed = false when: not signed in, bad kind, or used >= limit.
--    Paid / owner users get { allowed: true, unlimited: true }.
-- =====================================================================
create or replace function public.check_quota(p_kind text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_email text := nullif(auth.jwt() ->> 'email', '');
  v_day date := (now() at time zone 'Asia/Dhaka')::date;
  v_month text := to_char(now() at time zone 'Asia/Dhaka', 'YYYY-MM');
  v_plan text;
  v_active boolean;
  v_expires timestamptz;
  v_limit int := 10;
  v_used int := 0;
  v_key text;
begin
  if v_user is null then
    return jsonb_build_object('allowed', false, 'used', null, 'limit', null, 'unlimited', false, 'reason', 'not_signed_in');
  end if;

  if p_kind not in ('metadata', 'video', 'event-calendar', 'prompt-engineering', 'image-to-prompt') then
    return jsonb_build_object('allowed', false, 'used', null, 'limit', null, 'unlimited', false, 'reason', 'bad_kind');
  end if;

  -- Owner bypass (same exemption as ToolGate and the quota hooks).
  if v_email is not null and lower(v_email) = 'teamitcenter26@gmail.com' then
    return jsonb_build_object('allowed', true, 'used', null, 'limit', null, 'unlimited', true);
  end if;

  select plan, plan_active, plan_expires_at
    into v_plan, v_active, v_expires
    from public.profiles where id = v_user;

  -- Paid + active + not expired => unlimited.
  -- Mirrors getEffectivePlan() in src/lib/plan.ts (NULL expiry = not expired).
  if v_plan is not null and v_plan <> 'Free' and coalesce(v_active, false)
     and (v_expires is null or v_expires > now()) then
    return jsonb_build_object('allowed', true, 'used', null, 'limit', null, 'unlimited', true);
  end if;

  v_key := case p_kind
    when 'metadata' then 'free_daily_metadata_limit'
    when 'video' then 'free_monthly_video_limit'
    when 'event-calendar' then 'free_daily_event_calendar_limit'
    when 'prompt-engineering' then 'free_daily_prompt_limit'
    when 'image-to-prompt' then 'free_daily_image_to_prompt_limit'
  end;

  -- Admin-set limit; 10 when the row is missing or not a plain number.
  select case when value ~ '^[0-9]+$' then value::int else 10 end
    into v_limit
    from public.app_config where key = v_key;
  v_limit := coalesce(v_limit, 10);
  if v_limit < 1 then v_limit := 10; end if;

  if p_kind = 'metadata' then
    select generations into v_used
      from public.user_daily_usage where user_id = v_user and day = v_day;
  elsif p_kind = 'video' then
    select videos into v_used
      from public.user_monthly_usage where user_id = v_user and month = v_month;
  elsif p_kind = 'event-calendar' then
    select uses into v_used
      from public.user_daily_tool_usage
      where user_id = v_user and day = v_day::text and tool = 'event-calendar';
  elsif p_kind = 'image-to-prompt' then
    select uses into v_used
      from public.user_daily_tool_usage
      where user_id = v_user and day = v_day::text and tool = 'image-to-prompt';
  else
    select uses into v_used
      from public.user_daily_tool_usage
      where user_id = v_user and day = v_day::text and tool = 'prompt-engineering';
  end if;
  v_used := coalesce(v_used, 0);

  return jsonb_build_object('allowed', v_used < v_limit, 'used', v_used, 'limit', v_limit, 'unlimited', false);
end;
$$;

-- =====================================================================
-- 2. record_quota_use — atomic check-and-increment (+1).
--    Returns jsonb { ok, used, limit, unlimited, reason? }.
--    ok = false when: not signed in, bad kind, or the counter is
--    already at the limit. The increment is guarded inside the
--    upsert itself, so two concurrent calls can never push the
--    counter past the limit. A caller can only add ONE to their OWN
--    counter — there is no way to set, decrease or reset it.
--    Paid / owner users get { ok: true, unlimited: true } and no
--    counter row is touched.
-- =====================================================================
create or replace function public.record_quota_use(p_kind text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_email text := nullif(auth.jwt() ->> 'email', '');
  v_day date := (now() at time zone 'Asia/Dhaka')::date;
  v_month text := to_char(now() at time zone 'Asia/Dhaka', 'YYYY-MM');
  v_plan text;
  v_active boolean;
  v_expires timestamptz;
  v_limit int := 10;
  v_current int;
  v_new int;
  v_key text;
begin
  if v_user is null then
    return jsonb_build_object('ok', false, 'used', null, 'limit', null, 'unlimited', false, 'reason', 'not_signed_in');
  end if;

  if p_kind not in ('metadata', 'video', 'event-calendar', 'prompt-engineering', 'image-to-prompt') then
    return jsonb_build_object('ok', false, 'used', null, 'limit', null, 'unlimited', false, 'reason', 'bad_kind');
  end if;

  -- Owner bypass (same exemption as ToolGate and the quota hooks).
  if v_email is not null and lower(v_email) = 'teamitcenter26@gmail.com' then
    return jsonb_build_object('ok', true, 'used', null, 'limit', null, 'unlimited', true);
  end if;

  select plan, plan_active, plan_expires_at
    into v_plan, v_active, v_expires
    from public.profiles where id = v_user;

  -- Paid + active + not expired => no counting needed.
  if v_plan is not null and v_plan <> 'Free' and coalesce(v_active, false)
     and (v_expires is null or v_expires > now()) then
    return jsonb_build_object('ok', true, 'used', null, 'limit', null, 'unlimited', true);
  end if;

  v_key := case p_kind
    when 'metadata' then 'free_daily_metadata_limit'
    when 'video' then 'free_monthly_video_limit'
    when 'event-calendar' then 'free_daily_event_calendar_limit'
    when 'prompt-engineering' then 'free_daily_prompt_limit'
    when 'image-to-prompt' then 'free_daily_image_to_prompt_limit'
  end;

  select case when value ~ '^[0-9]+$' then value::int else 10 end
    into v_limit
    from public.app_config where key = v_key;
  v_limit := coalesce(v_limit, 10);
  if v_limit < 1 then v_limit := 10; end if;

  -- Fast path: already at the limit — refuse without writing.
  if p_kind = 'metadata' then
    select generations into v_current
      from public.user_daily_usage where user_id = v_user and day = v_day;
  elsif p_kind = 'video' then
    select videos into v_current
      from public.user_monthly_usage where user_id = v_user and month = v_month;
  elsif p_kind = 'event-calendar' then
    select uses into v_current
      from public.user_daily_tool_usage
      where user_id = v_user and day = v_day::text and tool = 'event-calendar';
  elsif p_kind = 'image-to-prompt' then
    select uses into v_current
      from public.user_daily_tool_usage
      where user_id = v_user and day = v_day::text and tool = 'image-to-prompt';
  else
    select uses into v_current
      from public.user_daily_tool_usage
      where user_id = v_user and day = v_day::text and tool = 'prompt-engineering';
  end if;
  v_current := coalesce(v_current, 0);
  if v_current >= v_limit then
    return jsonb_build_object('ok', false, 'used', v_current, 'limit', v_limit, 'reason', 'limit_reached');
  end if;

  -- Guarded upsert: the WHERE inside ON CONFLICT DO UPDATE refuses
  -- the increment when a concurrent call reached the limit first,
  -- so the counter can never pass the limit however many calls race.
  if p_kind = 'metadata' then
    insert into public.user_daily_usage (user_id, day, generations)
    values (v_user, v_day, 1)
    on conflict (user_id, day) do update
      set generations = public.user_daily_usage.generations + 1
      where public.user_daily_usage.generations < v_limit
    returning generations into v_new;
  elsif p_kind = 'video' then
    insert into public.user_monthly_usage (user_id, month, videos)
    values (v_user, v_month, 1)
    on conflict (user_id, month) do update
      set videos = public.user_monthly_usage.videos + 1
      where public.user_monthly_usage.videos < v_limit
    returning videos into v_new;
  elsif p_kind = 'event-calendar' then
    insert into public.user_daily_tool_usage (user_id, day, tool, uses)
    values (v_user, v_day::text, 'event-calendar', 1)
    on conflict (user_id, day, tool) do update
      set uses = public.user_daily_tool_usage.uses + 1
      where public.user_daily_tool_usage.uses < v_limit
    returning uses into v_new;
  elsif p_kind = 'image-to-prompt' then
    insert into public.user_daily_tool_usage (user_id, day, tool, uses)
    values (v_user, v_day::text, 'image-to-prompt', 1)
    on conflict (user_id, day, tool) do update
      set uses = public.user_daily_tool_usage.uses + 1
      where public.user_daily_tool_usage.uses < v_limit
    returning uses into v_new;
  else
    insert into public.user_daily_tool_usage (user_id, day, tool, uses)
    values (v_user, v_day::text, 'prompt-engineering', 1)
    on conflict (user_id, day, tool) do update
      set uses = public.user_daily_tool_usage.uses + 1
      where public.user_daily_tool_usage.uses < v_limit
    returning uses into v_new;
  end if;

  if v_new is null then
    -- The guard refused: a concurrent call reached the limit first.
    if p_kind = 'metadata' then
      select generations into v_current
        from public.user_daily_usage where user_id = v_user and day = v_day;
    elsif p_kind = 'video' then
      select videos into v_current
        from public.user_monthly_usage where user_id = v_user and month = v_month;
    elsif p_kind = 'event-calendar' then
      select uses into v_current
        from public.user_daily_tool_usage
        where user_id = v_user and day = v_day::text and tool = 'event-calendar';
    elsif p_kind = 'image-to-prompt' then
      select uses into v_current
        from public.user_daily_tool_usage
        where user_id = v_user and day = v_day::text and tool = 'image-to-prompt';
    else
      select uses into v_current
        from public.user_daily_tool_usage
        where user_id = v_user and day = v_day::text and tool = 'prompt-engineering';
    end if;
    return jsonb_build_object('ok', false, 'used', coalesce(v_current, v_limit), 'limit', v_limit, 'reason', 'limit_reached');
  end if;

  return jsonb_build_object('ok', true, 'used', v_new, 'limit', v_limit);
end;
$$;

revoke all on function public.check_quota(text) from public;
grant execute on function public.check_quota(text) to authenticated;

revoke all on function public.record_quota_use(text) from public;
grant execute on function public.record_quota_use(text) to authenticated;

comment on function public.check_quota(text) is 'N3 fix: server-side free-quota check (metadata/video/event-calendar/prompt-engineering/image-to-prompt). Fail-closed: the website blocks a Free user when this errors.';
comment on function public.record_quota_use(text) is 'N3 fix: atomic server-side quota increment (+1, refused at the limit). The only write path for the website counters.';

-- =====================================================================
-- 3. Remove the direct write paths on the three website counters.
--    After this, a user can SELECT their own counter (the tools still
--    show "used / limit") but can no longer INSERT or UPDATE it —
--    only the two RPCs above can write, and they run as the owner.
-- =====================================================================
drop policy if exists "Users can insert own daily usage" on public.user_daily_usage;
drop policy if exists "Users can update own daily usage" on public.user_daily_usage;
revoke insert, update on public.user_daily_usage from authenticated;
grant select on public.user_daily_usage to authenticated;

drop policy if exists "Users can insert own daily tool usage" on public.user_daily_tool_usage;
drop policy if exists "Users can update own daily tool usage" on public.user_daily_tool_usage;
revoke insert, update on public.user_daily_tool_usage from authenticated;
grant select on public.user_daily_tool_usage to authenticated;

drop policy if exists "Users can insert own monthly usage" on public.user_monthly_usage;
drop policy if exists "Users can update own monthly usage" on public.user_monthly_usage;
revoke insert, update on public.user_monthly_usage from authenticated;
-- The SELECT grant below also matters: supabase-video-limit.sql never
-- granted anything on this table, so the website's own read of the
-- monthly count was denied (the counter silently never enforced).
-- The RPCs above do not need the grant (SECURITY DEFINER), but the
-- tools' "used / limit" display does.
grant select on public.user_monthly_usage to authenticated;

-- =====================================================================
-- 4. record_upscale_use — the SAME +1-only RPC for the lifetime
--    upscale counter (public.user_total_usage, 10 TOTAL, never resets).
--    Created now so the desktop app can adopt it; its policy
--    tightening is in SECTION C below and stays OFF until then.
-- =====================================================================
create or replace function public.record_upscale_use()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_email text := nullif(auth.jwt() ->> 'email', '');
  v_plan text;
  v_active boolean;
  v_expires timestamptz;
  v_limit int := 10;
  v_current int;
  v_new int;
begin
  if v_user is null then
    return jsonb_build_object('ok', false, 'used', null, 'limit', null, 'unlimited', false, 'reason', 'not_signed_in');
  end if;

  -- Owner bypass.
  if v_email is not null and lower(v_email) = 'teamitcenter26@gmail.com' then
    return jsonb_build_object('ok', true, 'used', null, 'limit', null, 'unlimited', true);
  end if;

  select plan, plan_active, plan_expires_at
    into v_plan, v_active, v_expires
    from public.profiles where id = v_user;

  -- Paid + active + not expired => no counting needed.
  if v_plan is not null and v_plan <> 'Free' and coalesce(v_active, false)
     and (v_expires is null or v_expires > now()) then
    return jsonb_build_object('ok', true, 'used', null, 'limit', null, 'unlimited', true);
  end if;

  select case when value ~ '^[0-9]+$' then value::int else 10 end
    into v_limit
    from public.app_config where key = 'free_upscale_limit';
  v_limit := coalesce(v_limit, 10);
  if v_limit < 1 then v_limit := 10; end if;

  select upscales into v_current
    from public.user_total_usage where user_id = v_user;
  v_current := coalesce(v_current, 0);
  if v_current >= v_limit then
    return jsonb_build_object('ok', false, 'used', v_current, 'limit', v_limit, 'reason', 'limit_reached');
  end if;

  insert into public.user_total_usage (user_id, upscales)
  values (v_user, 1)
  on conflict (user_id) do update
    set upscales = public.user_total_usage.upscales + 1
    where public.user_total_usage.upscales < v_limit
  returning upscales into v_new;

  if v_new is null then
    select upscales into v_current
      from public.user_total_usage where user_id = v_user;
    return jsonb_build_object('ok', false, 'used', coalesce(v_current, v_limit), 'limit', v_limit, 'reason', 'limit_reached');
  end if;

  return jsonb_build_object('ok', true, 'used', v_new, 'limit', v_limit);
end;
$$;

revoke all on function public.record_upscale_use() from public;
grant execute on function public.record_upscale_use() to authenticated;

comment on function public.record_upscale_use() is 'N3 fix (desktop app, not yet adopted): atomic server-side lifetime-upscale increment (+1, refused at 10). See SECTION C below before removing the direct write policy.';

-- The website only READS this table (dashboard "Free upscales used").
-- supabase-upscale-limit.sql never granted SELECT on it, which is why
-- the dashboard shows "— / 10" instead of the real count. Granting
-- SELECT (read-only, own rows only via RLS) fixes the display and
-- changes nothing about who can write.
grant select on public.user_total_usage to authenticated;

-- =====================================================================
-- SECTION C — DO NOT RUN YET (commented out on purpose).
-- Removes the direct INSERT / UPDATE policies on user_total_usage.
-- Run ONLY AFTER the desktop app (v1.0.3+) records upscales through
-- record_upscale_use() — until then the desktop app still writes this
-- counter directly from its own code, and removing its write policy
-- would break its counting (it would fail open and stop recording).
-- The website only READS this table (dashboard "Free upscales used"),
-- so Section C does not affect the website at all.
-- =====================================================================
-- drop policy if exists "Users can insert own total usage" on public.user_total_usage;
-- drop policy if exists "Users can update own total usage" on public.user_total_usage;
-- revoke insert, update on public.user_total_usage from authenticated;
