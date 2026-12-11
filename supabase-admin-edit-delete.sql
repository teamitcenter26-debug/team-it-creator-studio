-- Team IT Creator Studio — admin panel full edit/delete (owner order,
-- 2026-12-11 ~18:02; database setup prepared 2026-12-11).
--
-- PURPOSE: give the admin panel the missing DELETE ability (and the
-- owner-only plan-edit function) so the owner can fully edit/delete
-- records from the panel instead of only approving/rejecting them:
--   * online + offline admission applications can be deleted,
--   * contact messages can be deleted,
--   * discount codes can be deleted (policy already existed — only
--     the missing grant is added here),
--   * class payments, plan payments and withdrawal requests can be
--     deleted / reversed,
--   * a contributor's plan (plan / plan_active / plan_expires_at)
--     can be set directly by the owner through admin_set_plan().
--
-- ONE-TIME SETUP — run this in the Supabase dashboard (SQL Editor).
-- DO NOT RUN without the owner's separate approval. This file is
-- prepared locally for owner review first; nothing in it has been
-- run against the live database yet.
-- Safe to re-run: every policy is dropped if exists before it is
-- created, the function uses create or replace, and GRANTs are
-- naturally idempotent — so re-running duplicates nothing and loses
-- no data.
--
-- SECURITY: every DELETE below is owner-only, with the same
-- condition as the existing owner policies:
--   (auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com'
-- The table-level DELETE grant goes to authenticated only (the role
-- the admin panel signs in as); the owner-only RLS policy is what
-- actually decides who may delete — the grant alone lets no other
-- signed-in user delete anything. A policy without the grant would
-- fail with 42501 "permission denied" (the discount_codes /
-- gemini_fallback_usage missing-grant pattern, 2026-12-03), and a
-- grant without the policy would let any signed-in user delete —
-- both halves are needed, which is why each section below adds both
-- (except where one half already exists, noted in that section).
--
-- What this file deliberately does NOT do:
--   * No anon access anywhere — nothing is granted to anon, and no
--     policy lets a signed-out visitor delete anything.
--   * It does NOT touch public.profiles grants at all. The plan
--     columns stay locked for direct API writes exactly as
--     supabase-plan-security.sql left them (authenticated may update
--     only full_name / bkash_number / email; plan columns change
--     only through SECURITY DEFINER functions). Never re-grant
--     broad profiles privileges — that would reopen the plan hole
--     (the supabase-payments.sql line 57 hazard).
--   * No contributor account deletion. Deleting an auth user needs
--     the service-role auth admin API, which this file does not
--     provide; the owner account (teamitcenter26@gmail.com) and
--     Shiuly Begum (shiulybegum907@gmail.com) must never be
--     deletable in any case.
--   * It changes no existing data and no existing policy — it only
--     adds the delete policies/grants and one function.

-- =====================================================================
-- 1. admission_applications — owner can delete an online admission
--    application from the admin panel.
--    Existing state (supabase-admission-applications.sql): owner
--    SELECT + UPDATE policies, grant select/update to authenticated,
--    no DELETE policy and no DELETE grant.
-- =====================================================================
drop policy if exists "Owner can delete admission applications" on public.admission_applications;
create policy "Owner can delete admission applications"
  on public.admission_applications for delete
  using ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com');

grant delete on public.admission_applications to authenticated;

-- =====================================================================
-- 2. offline_admission_applications — owner can delete an offline
--    admission application from the admin panel.
--    Existing state (supabase-offline-admissions.sql): owner
--    SELECT + UPDATE policies, grant select/update to authenticated
--    (plus insert for the public form), no DELETE policy/grant.
-- =====================================================================
drop policy if exists "Owner can delete offline admission applications" on public.offline_admission_applications;
create policy "Owner can delete offline admission applications"
  on public.offline_admission_applications for delete
  using ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com');

grant delete on public.offline_admission_applications to authenticated;

-- =====================================================================
-- 3. contact_messages — owner can delete a contact message from the
--    admin panel.
--    Existing state (supabase-contact-messages.sql): owner SELECT
--    policy only, grant select to authenticated, no DELETE
--    policy/grant (messages were write-once until now).
-- =====================================================================
drop policy if exists "Owner can delete contact messages" on public.contact_messages;
create policy "Owner can delete contact messages"
  on public.contact_messages for delete
  using ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com');

grant delete on public.contact_messages to authenticated;

-- =====================================================================
-- 4. discount_codes — grant DELETE only.
--    The owner DELETE policy "Owner can delete discount codes"
--    already exists (supabase-discount-codes.sql), so it is NOT
--    recreated here. The grant was deliberately withheld in
--    supabase-discount-codes-grants-fix.sql because no admin flow
--    deleted a code at that time; that file said to add exactly
--    this grant when a delete button is added — that time is now.
-- =====================================================================
grant delete on public.discount_codes to authenticated;

-- =====================================================================
-- 5. class_payments — owner can delete a paid-class payment record
--    from the admin panel (e.g. removing a wrong/test payment).
--    Existing state (supabase-paid-classes.sql): owner review
--    (UPDATE) policy, grant select/insert/update to authenticated,
--    no DELETE policy/grant.
-- =====================================================================
drop policy if exists "Owner can delete class payments" on public.class_payments;
create policy "Owner can delete class payments"
  on public.class_payments for delete
  using ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com');

grant delete on public.class_payments to authenticated;

-- =====================================================================
-- 6. payments — owner can delete a plan payment record from the
--    admin panel (e.g. removing a wrong/test payment, or clearing
--    a payment after reversing its approval with admin_set_plan()).
--    Existing state (supabase-payments.sql): owner UPDATE policy,
--    and grant select/insert/update/DELETE to authenticated already
--    exists — but there is no owner DELETE policy, so today nobody
--    can actually delete a payment row through the API. The grant
--    is repeated below only for idempotence / completeness.
-- =====================================================================
drop policy if exists "Owner can delete payments" on public.payments;
create policy "Owner can delete payments"
  on public.payments for delete
  using ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com');

-- Already granted in supabase-payments.sql; repeated so this file
-- is complete and safe to re-run on its own.
grant delete on public.payments to authenticated;

-- =====================================================================
-- 7. withdrawal_requests — owner can delete a withdrawal request
--    from the admin panel (e.g. removing a wrong/test request).
--    Existing state (supabase-referrals.sql): owner UPDATE policy,
--    grant select/insert/update to authenticated, no DELETE
--    policy/grant. Users still cannot delete their own requests —
--    this policy is owner-only.
-- =====================================================================
drop policy if exists "Owner can delete withdrawal requests" on public.withdrawal_requests;
create policy "Owner can delete withdrawal requests"
  on public.withdrawal_requests for delete
  using ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com');

grant delete on public.withdrawal_requests to authenticated;

-- =====================================================================
-- 8. admin_set_plan — owner-only direct plan edit for one user.
--
--    Used by: the admin panel's Contributors plan edit (set a
--    contributor's plan / active flag / expiry by hand) and
--    payment-approval reversal (undoing an approval by setting
--    plan_active back to false / restoring the previous plan).
--
--    Why a function: the plan columns on public.profiles are
--    deliberately not writable through the API (see
--    supabase-plan-security.sql) — not even by the owner. Like
--    activate_plan(), this SECURITY DEFINER function runs as
--    postgres and is the only path that writes them; it enforces
--    the owner check itself, so granting EXECUTE to authenticated
--    (same pattern as activate_plan) is safe.
--
--    HARD SAFETY: the owner can never deactivate his own account
--    through this function — if the target user is
--    teamitcenter26@gmail.com and the call would set
--    plan_active = false, it raises an exception and changes
--    nothing, so the owner can never lock himself out. Changing
--    the owner's plan name or expiry (with plan_active = true)
--    stays allowed.
--
--    Returns true when a profile row was updated, false when no
--    profile exists for p_user_id.
--
--    NOTE: contributor account DELETION is deliberately not
--    provided here or anywhere in this file — deleting an auth
--    user needs the service-role auth admin API, and the owner
--    account (teamitcenter26@gmail.com) and Shiuly Begum
--    (shiulybegum907@gmail.com) must never be deletable.
-- =====================================================================
create or replace function public.admin_set_plan(
  p_user_id uuid,
  p_plan text,
  p_plan_active boolean,
  p_plan_expires_at timestamptz
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_target_email text;
begin
  -- Owner only: the caller must be teamitcenter26@gmail.com.
  -- "is distinct from" (not <>) so a missing/null email claim is
  -- refused too, instead of slipping past a null comparison.
  if (auth.jwt() ->> 'email') is distinct from 'teamitcenter26@gmail.com' then
    raise exception 'not allowed: only the site owner can set a contributor plan';
  end if;

  -- Hard safety: never deactivate the owner's own account.
  select email into v_target_email
  from auth.users
  where id = p_user_id;
  if lower(coalesce(v_target_email, '')) = 'teamitcenter26@gmail.com'
     and p_plan_active is distinct from true then
    raise exception 'refused: the owner account can never be deactivated';
  end if;

  update public.profiles
  set plan = p_plan,
      plan_active = p_plan_active,
      plan_expires_at = p_plan_expires_at
  where id = p_user_id;
  return found;
end;
$$;

-- Any signed-in user may call it; the function itself enforces the
-- owner-only check above (same pattern as activate_plan).
grant execute on function public.admin_set_plan(uuid, text, boolean, timestamptz) to authenticated;

-- =====================================================================
-- 9. Verify (run after the setup; expect the rows described)
-- =====================================================================

-- The owner DELETE policies (expect 7 rows — one per table,
-- including the pre-existing discount_codes policy; every qual
-- must be the owner-email condition):
select tablename, policyname, cmd, qual
from pg_policies
where schemaname = 'public'
  and cmd = 'DELETE'
  and tablename in (
    'admission_applications',
    'offline_admission_applications',
    'contact_messages',
    'discount_codes',
    'class_payments',
    'payments',
    'withdrawal_requests'
  )
order by tablename;

-- The DELETE grants (expect 7 rows, all grantee = authenticated;
-- no anon row may appear):
select table_name, grantee, privilege_type
from information_schema.role_table_grants
where table_schema = 'public'
  and privilege_type = 'DELETE'
  and table_name in (
    'admission_applications',
    'offline_admission_applications',
    'contact_messages',
    'discount_codes',
    'class_payments',
    'payments',
    'withdrawal_requests'
  )
order by table_name, grantee;

-- admin_set_plan exists and is SECURITY DEFINER (expect 1 row,
-- prosecdef = true):
select p.proname, p.prosecdef
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname = 'admin_set_plan';
