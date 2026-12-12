-- ⚠️ DO NOT RE-RUN (security audit 2026-12-11): re-running reactivates every deactivated account and resets inactive paid profiles to Free.
-- Kept as history only. Current fixes: supabase-security-fixes-2026-12-11.sql

-- Team IT Creator Studio — Free Plan grant fix (owner, 2026-11-30)
-- Run this once in the Supabase Dashboard: SQL Editor → New query → paste → Run.
--
-- Problem: a contributor signed up through a referral link, the
-- signup page said "your Contributor Free Plan is active", but at
-- login the account had no active plan ("Buy a plan first"). The
-- Free Plan grant lived only in the signup page's browser code and
-- failed silently, while the handle_new_user() trigger created the
-- profile with plan_active = false.
--
-- Fix 1: the trigger itself grants the Free Plan (plan 'Free',
-- plan_active = true, ৳0) to every new account, inside the database.
-- Fix 2: backfill — every existing account with no active plan gets
-- the Free Plan (accounts with an approved paid plan already have
-- plan_active = true and are untouched).

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
as $$
begin
  insert into public.profiles (id, full_name, plan, plan_active)
  values (new.id, new.raw_user_meta_data ->> 'full_name', 'Free', true)
  on conflict (id) do nothing;
  return new;
end;
$$;

update public.profiles
set plan = 'Free', plan_active = true
where plan_active is distinct from true;

-- Verify: newest accounts should all show plan 'Free', plan_active true.
select id, email, plan, plan_active, created_at
from public.profiles
order by created_at desc
limit 10;
