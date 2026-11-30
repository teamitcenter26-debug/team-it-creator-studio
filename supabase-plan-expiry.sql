-- Team IT Creator Studio — paid-plan expiry (owner, 2026-11-30)
-- Run this once in the Supabase Dashboard: SQL Editor → New query → paste → Run.
--
-- Rule (owner, voice call 2026-11-30 ~17:03): a paid plan is valid
-- through the END of its anniversary date. Example: a 1-month plan
-- bought (approved) on 29 November is valid through 29 December
-- 23:59:59 Asia/Dhaka; from 30 December 00:00 Dhaka the paid plan
-- stops AUTOMATICALLY and the account falls back to the Free Plan
-- (free limits apply: metadata/prompts 10/day, video 10/month,
-- upscaler 10 total one-time, IP Checker + Vector Scripts locked).
-- To use paid features again they must buy a new plan.
--
-- Enforcement is on READ, not by a job: the site reads
-- plan_expires_at and treats a paid plan past it as 'Free'
-- (src/lib/plan.ts getEffectivePlan — ToolGate, dashboard, login,
-- the daily/monthly quota hooks and the IP Risk Checker all use it).
-- Nothing flips the stored plan, and no scheduled job is needed.
--
-- Run order: run this file BEFORE supabase-plan-security.sql — the
-- activate_plan() function there writes this column.
-- Backfill: existing approved paid plans get their expiry from their
-- latest APPROVED payment (payment created_at + plan months, to
-- 23:59:59 Asia/Dhaka on the anniversary date). If no approved
-- payment record exists for the plan, plan_expires_at stays NULL
-- and the site treats NULL as not-expired (the admin can correct it).

alter table public.profiles
  add column if not exists plan_expires_at timestamptz;

-- Months per paid plan name (must match PRICING_PLANS in src/lib/site.ts).
update public.profiles p
set plan_expires_at = (
  (
    (
      (pay.created_at at time zone 'Asia/Dhaka')::date
      + case pay.plan
          when '1 Month' then interval '1 month'
          when '3 Months' then interval '3 months'
          when '6 Months' then interval '6 months'
          when '12 Months' then interval '12 months'
          else interval '0'
        end
    )::timestamp + time '23:59:59'
  ) at time zone 'Asia/Dhaka'
)
from (
  select distinct on (user_id) user_id, plan, created_at
  from public.payments
  where status = 'approved'
  order by user_id, created_at desc
) pay
where p.id = pay.user_id
  and p.plan = pay.plan
  and p.plan in ('1 Month', '3 Months', '6 Months', '12 Months')
  and p.plan_expires_at is null;

-- Verify: paid plans should show an expiry; Free plans stay NULL.
select id, plan, plan_active, plan_expires_at, created_at
from public.profiles
order by created_at desc
limit 20;
