-- Team IT Creator Studio — Free-plan DAILY image-upscale allowance (50/day)
-- Owner order, 2026-12-06 (voice call): a Free-plan contributor gets
-- 50 image upscales per Asia/Dhaka calendar day, resetting at midnight
-- Dhaka. Paid plans are unlimited. SUPERSEDES the 2026-11-30 rule
-- (10 upscales TOTAL, one time, ever — "একবারই থাকবে", "সর্বোচ্চ দশটা").
--
-- Run ONCE in the Supabase SQL Editor for project
-- team-it-creator-studio (ref zytrenbezdmaexwvnnzp). Safe to run twice
-- (IF NOT EXISTS / ON CONFLICT / CREATE OR REPLACE). DO NOT RUN without
-- the owner's per-statement approval (his database rule).
--
-- What changes, and why this shape:
-- * NEW table public.user_daily_upscale_usage (user_id, day, uses) —
--   one row per user per Dhaka day; a new day is a new row, so the
--   count resets automatically at midnight Asia/Dhaka. Same pattern
--   as user_daily_tool_usage (supabase-tool-quotas.sql).
-- * check_upscale_use() and record_upscale_use() are REDEFINED here
--   (CREATE OR REPLACE) with the SAME signatures and return shapes, so
--   the Windows desktop app needs NO code change to pick up the new
--   rule: it calls both RPCs by name and reads limit/used from their
--   answers. The limit now comes from app_config key
--   'free_daily_upscale_limit' (default 50). The day is computed
--   SERVER-SIDE from (now() at time zone 'Asia/Dhaka')::date, so the
--   browser cannot shift the day.
-- * The OLD lifetime table public.user_total_usage and the old config
--   key 'free_upscale_limit' are LEFT IN PLACE (not dropped): they hold
--   historical counts. Nothing reads them after this change.
-- * The new daily table gets NO direct INSERT/UPDATE policy — only the
--   SECURITY DEFINER RPC writes it (N3 pattern, same as the other
--   quota tables). The website dashboard only READS today's row.

-- =====================================================================
-- user_daily_upscale_usage — Free-plan daily upscale counter
--    (user_id, day, uses); day is YYYY-MM-DD in Asia/Dhaka.
-- =====================================================================
create table if not exists public.user_daily_upscale_usage (
  user_id uuid not null references public.profiles (id) on delete cascade,
  day text not null,
  uses integer not null default 0 check (uses >= 0),
  primary key (user_id, day)
);

alter table public.user_daily_upscale_usage enable row level security;

drop policy if exists "Users can view own daily upscale usage" on public.user_daily_upscale_usage;
create policy "Users can view own daily upscale usage"
  on public.user_daily_upscale_usage for select using (auth.uid() = user_id);

drop policy if exists "Owner can view all daily upscale usage" on public.user_daily_upscale_usage;
create policy "Owner can view all daily upscale usage"
  on public.user_daily_upscale_usage for select
  using ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com');

grant select on public.user_daily_upscale_usage to authenticated;

comment on table public.user_daily_upscale_usage is 'Free-plan daily image-upscale counter, keyed by (user_id, day in Asia/Dhaka). 50/day, resets at midnight Dhaka. Owner order 2026-12-06, supersedes the lifetime 10-total rule.';

-- =====================================================================
-- app_config — free_daily_upscale_limit (default 50)
-- =====================================================================
insert into public.app_config (key, value)
values ('free_daily_upscale_limit', '50')
on conflict (key) do nothing;

-- =====================================================================
-- 1. check_upscale_use — read-only: is one more free upscale
--    allowed right now? Returns jsonb:
--    { allowed, used, limit, unlimited, reason? }.
--    Paid / owner users get { allowed: true, unlimited: true }.
--    Same signature and return shape as before (desktop app calls it
--    by name); only the counter is now DAILY (50/day) instead of
--    lifetime (10 total).
-- =====================================================================
create or replace function public.check_upscale_use()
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
  v_is_owner boolean := false;
  v_limit int := 50;
  v_used int := 0;
  v_day text := to_char((now() at time zone 'Asia/Dhaka')::date, 'YYYY-MM-DD');
begin
  if v_user is null then
    return jsonb_build_object('allowed', false, 'used', null, 'limit', null, 'unlimited', false, 'reason', 'not_signed_in');
  end if;

  select plan, plan_active, plan_expires_at, is_owner
    into v_plan, v_active, v_expires, v_is_owner
    from public.profiles where id = v_user;

  -- Owner bypass (column flag, or JWT email as transition cover).
  if coalesce(v_is_owner, false)
     or (v_email is not null and lower(v_email) = 'teamitcenter26@gmail.com') then
    return jsonb_build_object('allowed', true, 'used', null, 'limit', null, 'unlimited', true);
  end if;

  -- Paid + active + not expired => unlimited.
  if v_plan is not null and v_plan <> 'Free' and coalesce(v_active, false)
     and (v_expires is null or v_expires > now()) then
    return jsonb_build_object('allowed', true, 'used', null, 'limit', null, 'unlimited', true);
  end if;

  select case when value ~ '^[0-9]+$' then value::int else 50 end
    into v_limit
    from public.app_config where key = 'free_daily_upscale_limit';
  v_limit := coalesce(v_limit, 50);
  if v_limit < 1 then v_limit := 50; end if;

  select uses into v_used
    from public.user_daily_upscale_usage where user_id = v_user and day = v_day;
  v_used := coalesce(v_used, 0);

  return jsonb_build_object('allowed', v_used < v_limit, 'used', v_used, 'limit', v_limit, 'unlimited', false);
end;
$$;

revoke all on function public.check_upscale_use() from public;
grant execute on function public.check_upscale_use() to authenticated;

comment on function public.check_upscale_use() is
  'Free daily upscale allowance, 50/day (Asia/Dhaka), owner order 2026-12-06. Read-only check; record_upscale_use() does the atomic count after success.';

-- =====================================================================
-- 2. record_upscale_use — atomic server-side +1 on TODAY's counter
--    (public.user_daily_upscale_usage, 50 per Dhaka day, resets at
--    midnight). Same signature and return shape as the lifetime
--    version it replaces ({ ok, used, limit, unlimited, reason? }),
--    so the desktop app needs no code change.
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
  v_limit int := 50;
  v_current int;
  v_new int;
  v_day text := to_char((now() at time zone 'Asia/Dhaka')::date, 'YYYY-MM-DD');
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

  select case when value ~ '^[0-9]+$' then value::int else 50 end
    into v_limit
    from public.app_config where key = 'free_daily_upscale_limit';
  v_limit := coalesce(v_limit, 50);
  if v_limit < 1 then v_limit := 50; end if;

  select uses into v_current
    from public.user_daily_upscale_usage where user_id = v_user and day = v_day;
  v_current := coalesce(v_current, 0);
  if v_current >= v_limit then
    return jsonb_build_object('ok', false, 'used', v_current, 'limit', v_limit, 'reason', 'limit_reached');
  end if;

  insert into public.user_daily_upscale_usage (user_id, day, uses)
  values (v_user, v_day, 1)
  on conflict (user_id, day) do update
    set uses = public.user_daily_upscale_usage.uses + 1
    where public.user_daily_upscale_usage.uses < v_limit
  returning uses into v_new;

  if v_new is null then
    select uses into v_current
      from public.user_daily_upscale_usage where user_id = v_user and day = v_day;
    return jsonb_build_object('ok', false, 'used', coalesce(v_current, v_limit), 'limit', v_limit, 'reason', 'limit_reached');
  end if;

  return jsonb_build_object('ok', true, 'used', v_new, 'limit', v_limit);
end;
$$;

revoke all on function public.record_upscale_use() from public;
grant execute on function public.record_upscale_use() to authenticated;

comment on function public.record_upscale_use() is 'Free daily upscale counter, 50/day (Asia/Dhaka), owner order 2026-12-06. Atomic server-side +1 on today''s row, refused at the limit.';
