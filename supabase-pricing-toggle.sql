-- Pricing system toggle (owner, voice call 2026-12-12)
-- PREPARED ONLY — do not run without the owner's explicit approval.
-- Run once in the Supabase Dashboard: SQL Editor -> New query -> paste -> Run.
--
-- Owner's model change: the pricing/plan/payment/referral system is
-- OFF and hidden (restorable from Admin -> Plan & Payment), Creator
-- Studio tools are free for signed-in users, and Adsterra ads run in
-- the Studio panels. Institute side (admissions, paid classes,
-- certificate) is untouched.
--
-- This file does three things, all idempotent:
--   1. Seeds the app_config switch row, default OFF ('false').
--      The code already defaults OFF when the row is missing, so the
--      site is in the free+ads model even before this runs; the seed
--      only makes the Admin toggle able to save. No new policy or
--      grant is needed (same app_config read/update policies as the
--      CSVGen Pro keys).
--   2. Recreates public.has_active_plan() with one extra branch:
--      while pricing is OFF it returns true for everyone (owner:
--      NO sign-in for Studio tools). This helper gates the Master
--      Prompt / Niche PDF storage downloads, so those PDFs unlock
--      anonymously in the OFF model. While pricing is ON the
--      function behaves exactly as the 2026-12-11 certificate
--      repair left it (profile plan_active only; anon false).
--   3. Recreates the scripts / master_prompt_pdfs / niche_pdfs
--      SELECT policies with the same extra branch and grants anon
--      SELECT on those three tables, so the script library and the
--      PDF boxes work with no sign-in while pricing is OFF. The
--      anon grant is safe while ON because the policies still gate
--      every row (anon matches no ON branch). While ON, each policy
--      is exactly its pre-toggle rule. Guarded per table: skipped
--      silently if a table/column does not exist yet.
--
-- Quota RPCs (check_quota / record_quota_use) are deliberately NOT
-- changed: while pricing is OFF the client never calls them (no
-- caps), and while ON they enforce exactly as today.

-- 1. Seed the switch, default OFF. Never overwrites an existing value.
insert into public.app_config (key, value) values
  ('pricing_system_enabled', 'false')
on conflict (key) do nothing;

-- 2. has_active_plan(): pricing OFF = active for everyone (no sign-in).
create or replace function public.has_active_plan()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select
    -- Pricing OFF (missing row counts as OFF, matching the code):
    -- everyone is unlocked, signed in or not.
    (
      not exists (
        select 1 from public.app_config
        where key = 'pricing_system_enabled'
          and lower(trim(value)) in ('true', '1', 'on', 'yes')
      )
    )
    -- Pricing ON: exactly the pre-toggle rule.
    or exists (
      select 1 from public.profiles
      where id = auth.uid()
        and plan_active
    );
$$;

grant execute on function public.has_active_plan() to anon, authenticated;

-- 3. Scripts / PDF-box SELECT policies: same extra branch while
--    pricing is OFF, plus the anon SELECT grants anonymous reads
--    need. Policies still gate every row while pricing is ON.
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public'
      and table_name = 'scripts'
      and column_name = 'is_free'
  ) then
    execute 'drop policy if exists "Paid plan can view scripts" on public.scripts';
    execute $policy$
      create policy "Paid plan can view scripts"
        on public.scripts for select using (
          -- Pricing OFF: everyone reads every script, no sign-in.
          (
            not exists (
              select 1 from public.app_config
              where key = 'pricing_system_enabled'
                and lower(trim(value)) in ('true', '1', 'on', 'yes')
            )
          )
          -- Pricing ON: exactly the 2026-12-10 rule.
          or (is_free and exists (select 1 from public.profiles where id = auth.uid() and plan_active))
          or (auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com'
          or exists (
            select 1 from public.profiles
            where id = auth.uid()
              and plan is not null
              and plan <> 'Free'
              and plan_active
              and (plan_expires_at is null or plan_expires_at > now())
          )
        )
    $policy$;
  end if;
end
$$;


-- 3b. Master Prompt / Niche PDF list policies + anon grants.
do $$
begin
  if to_regclass('public.scripts') is not null then
    execute 'grant select on public.scripts to anon';
  end if;
  if to_regclass('public.master_prompt_pdfs') is not null then
    execute 'grant select on public.master_prompt_pdfs to anon';
    execute 'drop policy if exists "Owner and active plan users can view master prompt PDFs" on public.master_prompt_pdfs';
    execute $policy$
      create policy "Owner and active plan users can view master prompt PDFs"
        on public.master_prompt_pdfs for select
        using (
          not exists (
            select 1 from public.app_config
            where key = 'pricing_system_enabled'
              and lower(trim(value)) in ('true', '1', 'on', 'yes')
          )
          or (auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com'
          or exists (
            select 1 from public.profiles
            where id = auth.uid()
              and plan_active
          )
        )
    $policy$;
  end if;
  if to_regclass('public.niche_pdfs') is not null then
    execute 'grant select on public.niche_pdfs to anon';
    execute 'drop policy if exists "Owner and active plan users can view niche PDFs" on public.niche_pdfs';
    execute $policy$
      create policy "Owner and active plan users can view niche PDFs"
        on public.niche_pdfs for select
        using (
          not exists (
            select 1 from public.app_config
            where key = 'pricing_system_enabled'
              and lower(trim(value)) in ('true', '1', 'on', 'yes')
          )
          or (auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com'
          or exists (
            select 1 from public.profiles
            where id = auth.uid()
              and plan_active
          )
        )
    $policy$;
  end if;
end
$$;

-- Verification (read-only): the switch row, the helper, the policy.
select key, value, updated_at
from public.app_config
where key = 'pricing_system_enabled';

select proname, prosecdef
from pg_proc
where pronamespace = 'public'::regnamespace
  and proname = 'has_active_plan';

select tablename, policyname, qual
from pg_policies
where schemaname = 'public'
  and tablename in ('scripts', 'master_prompt_pdfs', 'niche_pdfs')
  and policyname in (
    'Paid plan can view scripts',
    'Owner and active plan users can view master prompt PDFs',
    'Owner and active plan users can view niche PDFs'
  );
