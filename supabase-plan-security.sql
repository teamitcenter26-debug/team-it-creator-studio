-- NOTE (security audit 2026-12-11): the owner checks below use
-- IS DISTINCT FROM — the original <> let a no-email caller (anon
-- key) activate paid plans free. Fixed live by
-- supabase-security-fixes-2026-12-11.sql and written back here.

-- Team IT Creator Studio — plan security (owner, 2026-11-30)
-- Run this once in the Supabase Dashboard: SQL Editor → New query → paste → Run.
-- RUN supabase-plan-expiry.sql FIRST — activate_plan() below writes
-- the plan_expires_at column that file adds.
--
-- THE HOLE (finding F4, owner-ordered check 2026-11-30 ~17:04):
-- the old policy "Users can update own profile" let ANY signed-in
-- user UPDATE their own profiles row with no column restriction, so
-- a technically able user could set their own plan='1 Month',
-- plan_active=true straight through the Supabase API and every
-- client-side gate (ToolGate, quotas, IP Checker, Vector Scripts)
-- would open paid tools for them. The normal UI never exposed this,
-- but the hole was real and the free/paid split did not actually hold.
--
-- THE FIX — two layers, both needed (RLS policies alone cannot
-- restrict columns; table privileges alone cannot restrict rows):
-- 1. PRIVILEGES: the authenticated role loses table-level UPDATE and
--    INSERT on profiles, and gets back UPDATE only on the three
--    columns a user may legitimately change about themselves
--    (full_name, bkash_number, email). The plan columns (plan,
--    plan_active, plan_expires_at, referral_code, referred_by,
--    referral_suspended) can no longer be written by any direct API
--    call from any signed-in user — including the owner.
-- 2. SECURITY DEFINER FUNCTIONS (run as postgres, bypass RLS):
--    - claim_free_plan() — any signed-in user, own row only: sets
--      plan 'Free', plan_active true, plan_expires_at NULL.
--      Used by: signup grant, Google-sign-in callback, BookFreePlan.
--    - activate_plan(p_user_id, p_plan) — OWNER ONLY (checks the
--      caller's JWT email): sets a paid plan + plan_active true +
--      plan_expires_at (end of the anniversary day, Asia/Dhaka,
--      computed here from now()). Used by: /admin/payments approve.
--      Returns the expiry, or NULL when no such profile exists.
--    - set_referral_suspended(p_user_id, p_suspended) — OWNER ONLY:
--      suspends / unsuspends referral benefits. Used by:
--      /admin/referrals suspend toggle.
--    The client calls these through src/lib/plan.ts, which falls back
--    to the old direct write while this file has not been run yet.
-- The signup trigger (handle_new_user, supabase-setup.sql /
-- supabase-free-plan-fix.sql) still grants Free inside the database
-- and is untouched — it runs as SECURITY DEFINER and is not affected
-- by the privilege change. The owner SELECT policy and the owner
-- UPDATE policy on profiles stay in place (harmless; the privilege
-- layer above is what now decides which columns can be written).
--
-- HOW TO VERIFY (after running): as a signed-in non-owner user, try
--   update public.profiles set plan = '1 Month' where id = auth.uid();
-- in the SQL Editor as that user — or the equivalent REST call — it
-- must fail with "permission denied". Approving a payment as the
-- owner must still work, and must now fill plan_expires_at.

-- ---- 1. The three plan-change functions ----

create or replace function public.claim_free_plan()
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    return false;
  end if;
  insert into public.profiles (id, plan, plan_active, plan_expires_at)
  values (v_user_id, 'Free', true, null)
  on conflict (id) do update
    set plan = 'Free', plan_active = true, plan_expires_at = null
    where public.profiles.plan is null;
  return true;
end;
$$;

create or replace function public.activate_plan(p_user_id uuid, p_plan text)
returns timestamptz
language plpgsql
security definer
set search_path = public
as $$
declare
  v_months int;
  v_expires timestamptz;
  v_found boolean;
begin
  -- Owner only: the caller must be teamitcenter26@gmail.com.
  if (auth.jwt() ->> 'email') is distinct from 'teamitcenter26@gmail.com' then
    raise exception 'not allowed: only the site owner can activate a paid plan';
  end if;
  v_months := case p_plan
    when '1 Month' then 1
    when '3 Months' then 3
    when '6 Months' then 6
    when '12 Months' then 12
    else null
  end;
  if v_months is null then
    raise exception 'unknown plan: %', p_plan;
  end if;
  -- End of the anniversary day, Asia/Dhaka: e.g. approved 29 Nov
  -- for 1 month -> valid through 29 Dec 23:59:59 Dhaka.
  v_expires := (
    (
      (now() at time zone 'Asia/Dhaka')::date
      + (v_months || ' months')::interval
    )::timestamp + time '23:59:59'
  ) at time zone 'Asia/Dhaka';
  update public.profiles
  set plan = p_plan, plan_active = true, plan_expires_at = v_expires
  where id = p_user_id;
  v_found := found;
  if not v_found then
    return null;
  end if;
  return v_expires;
end;
$$;

create or replace function public.set_referral_suspended(p_user_id uuid, p_suspended boolean)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Owner only: the caller must be teamitcenter26@gmail.com.
  if (auth.jwt() ->> 'email') is distinct from 'teamitcenter26@gmail.com' then
    raise exception 'not allowed: only the site owner can suspend referrals';
  end if;
  update public.profiles
  set referral_suspended = p_suspended
  where id = p_user_id;
  return found;
end;
$$;

-- ---- 2. Lock the plan columns for direct API writes ----
-- NOTE: a column-level REVOKE alone does nothing while the role
-- still holds the table-level UPDATE (supabase-payments.sql granted
-- "select, insert, update on public.profiles to authenticated"), so
-- the table-level privilege is revoked first and only the safe
-- self-service columns are granted back.

revoke update on public.profiles from authenticated, anon;
revoke insert on public.profiles from authenticated, anon;
revoke delete on public.profiles from authenticated, anon;

grant select on public.profiles to authenticated;
grant update (full_name, bkash_number, email) on public.profiles to authenticated;

-- The RLS UPDATE policy stays row-scoped (own row only); the
-- privilege layer above is what now blocks the plan columns.
drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- The functions are the only plan-change path: any signed-in user
-- may call them (each enforces its own caller check inside).
revoke all on function public.activate_plan(uuid, text) from public, anon;
revoke all on function public.set_referral_suspended(uuid, boolean) from public, anon;
revoke all on function public.claim_free_plan() from public, anon;
grant execute on function public.claim_free_plan() to authenticated;
grant execute on function public.activate_plan(uuid, text) to authenticated;
grant execute on function public.set_referral_suspended(uuid, boolean) to authenticated;

-- Verify: the functions exist and the grants are as intended.
select proname, prosecdef from pg_proc
where proname in ('claim_free_plan', 'activate_plan', 'set_referral_suspended');
