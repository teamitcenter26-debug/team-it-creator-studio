-- Admission applications (owner, 2026-12-06 ~12:42): when a student submits
-- the Microstock Contributor Training admission Google Form, their answers
-- are synced into this table (scripts/sync-admission-responses.ts) and the
-- owner reviews each one in the admin panel's "ভর্তি / Admission" section.
-- Approval = admission OK. No email, no notification, no other side effect
-- on approval — just the status.
--
-- ONE-TIME SETUP — run this in the Supabase dashboard (SQL Editor).
-- Safe to re-run: create table / policy use if not exists / drop if
-- exists first, so nothing is duplicated or lost.
-- DO NOT RUN without the owner's separate approval.
--
-- SECURITY: rows are written only by the sync script with the service-role
-- key (service role bypasses RLS, so there is deliberately NO insert policy
-- for anon/authenticated). The owner — and only the owner — may SELECT and
-- UPDATE (Approve/Reject) through the admin panel. Nobody else can read,
-- change or erase an application.
--
-- Columns mirror the live form (verified 2026-12-06, formId
-- 1PIePZJDh4NwI555_KS_JdIoqP7q2fSxwdObqMBlRwXs):
--   name            "আপনার পূর্ণ নাম"            (required)
--   mobile          "মোবাইল নম্বর"               (required)
--   email           "ইমেইল ঠিকানা (ঐচ্ছিক)"      (optional)
--   district        "আপনার জেলা"                 (required)
--   device          "আপনার কি কম্পিউটার অথবা ল্যাপটপ আছে?"
--                   (required; হ্যাঁ, কম্পিউটার আছে / হ্যাঁ, ল্যাপটপ আছে /
--                    দুটিই আছে / নেই)
--   payment_method  "পেমেন্ট মাধ্যম"             (required; bKash Personal)
--   sender_number   "যে নম্বর থেকে টাকা পাঠিয়েছেন" (required)
--   trx_id          "Transaction ID (TrxID)"     (required)
--   confirmed       "৩. ভর্তি নিশ্চিতকরণ" checkbox (required)

create table if not exists public.admission_applications (
  id uuid primary key default gen_random_uuid(),
  google_response_id text not null unique,
  name text not null,
  mobile text not null,
  email text,
  district text not null,
  device text not null,
  payment_method text not null,
  sender_number text not null,
  trx_id text not null,
  confirmed boolean not null default false,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  submitted_at timestamptz not null default now(),
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.admission_applications enable row level security;

drop policy if exists "Owner can view admission applications" on public.admission_applications;
create policy "Owner can view admission applications"
  on public.admission_applications for select
  using ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com');

drop policy if exists "Owner can review admission applications" on public.admission_applications;
create policy "Owner can review admission applications"
  on public.admission_applications for update
  using ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com')
  with check ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com');

-- GRANTS: the admin panel reads/updates through the anon key as the owner,
-- so authenticated needs SELECT + UPDATE — without these PostgREST returns
-- 42501 and the list fails silently (same missing-grant pattern as the
-- gemini_fallback_usage and discount_codes fixes, 2026-12-03). No INSERT
-- grant: only the service-role sync script writes rows. No DELETE grant:
-- applications are never deleted from the panel.
grant select, update on public.admission_applications to authenticated;
