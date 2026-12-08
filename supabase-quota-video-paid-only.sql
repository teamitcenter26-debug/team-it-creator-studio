-- Team IT Creator Studio — Video Studio PAID-ONLY backstop (audit M2, 2026-12-07)
--
-- WHAT WAS WRONG: check_quota / record_quota_use
-- (supabase-quota-enforcement.sql, N3 fix 2026-12-02) still allow a
-- Free user 10 videos/month (p_kind = 'video', app_config
-- free_monthly_video_limit). The owner superseded that on 2026-12-06:
-- Video Studio is LOCKED for Free, paid only. The client ToolGate
-- already locks it, but the server backstop still said "allowed" —
-- anyone bypassing the client gate could render 10 videos/month free.
--
-- WHAT THIS FILE DOES: redefines ONLY the two RPCs (CREATE OR
-- REPLACE, same signatures, same return shapes) with one added guard
-- each: for p_kind = 'video', a Free user — or a paid plan past its
-- expiry, which reads as Free — gets allowed:false / ok:false with
-- reason 'paid_only'. Everything else is VERBATIM from
-- supabase-quota-enforcement.sql: the owner bypass, the paid
-- unlimited path, the numeric clamp (a missing/non-numeric limit
-- still falls back to 10 for the OTHER kinds), the counter reads and
-- the guarded upserts, and the grants. No policy, table or other
-- function is touched.
--
-- SAFE TO RUN ONCE on top of the live DB (it only replaces the two
-- functions and re-issues their grants — the same statements the
-- enforcement file already ran). Do NOT re-run the whole
-- supabase-quota-enforcement.sql file: this file is the targeted
-- change. Do NOT run without the owner's per-statement approval
-- (his database rule).
--
-- VERIFY AFTER RUNNING (as a Free test account, in the SQL Editor):
--   select check_quota('video');
--     -> {"allowed": false, ..., "reason": "paid_only"}
--   select record_quota_use('video');
--     -> {"ok": false, ..., "reason": "paid_only"}
--   select check_quota('metadata');
--     -> unchanged behaviour (allowed while under the 50/day limit).
-- A paid test account still gets {"allowed": true, "unlimited": true}
-- for 'video'.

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

  -- PAID-ONLY VIDEO (owner, 2026-12-06 — Video Studio is paid-only;
  -- audit M2, 2026-12-07: the old Free 10 videos/month backstop is
  -- closed). A Free user — or a paid plan past its expiry, which
  -- reads as Free — gets NO video allowance at all. The client
  -- ToolGate already locks the studio; this is the server backstop
  -- for anyone who bypasses it. Other kinds are untouched.
  if p_kind = 'video' then
    return jsonb_build_object('allowed', false, 'used', null, 'limit', null, 'unlimited', false, 'reason', 'paid_only');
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

  -- PAID-ONLY VIDEO (owner, 2026-12-06 — Video Studio is paid-only;
  -- audit M2, 2026-12-07: the old Free 10 videos/month backstop is
  -- closed). A Free user — or a paid plan past its expiry, which
  -- reads as Free — cannot record a video use at all.
  if p_kind = 'video' then
    return jsonb_build_object('ok', false, 'used', null, 'limit', null, 'unlimited', false, 'reason', 'paid_only');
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

comment on function public.check_quota(text) is 'N3 fix: server-side free-quota check (metadata/video/event-calendar/prompt-engineering/image-to-prompt). Fail-closed: the website blocks a Free user when this errors. M2 (2026-12-07): p_kind video is paid-only — Free users get allowed:false, reason paid_only.';
comment on function public.record_quota_use(text) is 'N3 fix: atomic server-side quota increment (+1, refused at the limit). The only write path for the website counters. M2 (2026-12-07): p_kind video is paid-only — Free users get ok:false, reason paid_only.';
