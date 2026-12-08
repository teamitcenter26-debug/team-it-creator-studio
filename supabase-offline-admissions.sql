-- Offline admission applications (owner, 2026-12-08 ~18:19, voice
-- call): the Team IT Centre in-person course "Computer Basics with
-- Graphics Design + AI Course". Students apply THEMSELVES on the
-- website at /offline-admission (public, no sign-in, mobile or
-- computer) and the owner reviews each one in the admin panel's
-- separate "Offline Admission" section. Approval = admission OK.
-- No email, no notification, no other side effect on approval —
-- just the status.
--
-- Columns mirror the paper form (3-page.pdf, verified 2026-12-08):
--   application_date  তারিখ (auto-filled, today's date)
--   name              নাম (required)
--   father_name       পিতার নাম (required)
--   mother_name       মাতার নাম (required)
--   dob_words         জন্ম তারিখ, কথায় / In Word (required, text)
--   address           ঠিকানা (required)
--   education         শিক্ষাগত যোগ্যতা (optional)
--   mobile            মোবাইল (required)
--   email             email (optional)
--   photo_data        passport-size photo (required, JPG/PNG/WebP,
--                     max 2 MB, stored as a data URL — no Storage
--                     bucket needed; the admin shows it directly)
--   signature_data    student's signature (required — drawn on the
--                     pad, or an uploaded signature image; stored
--                     as a PNG data URL alongside the photo)
--   declaration       অঙ্গীকার — follow the centre's rules (required)
--
-- NO fee / money columns anywhere (owner, 2026-12-08): no fee
-- amounts, no payment fields, no payment text on the page or here.
--
-- ONE-TIME SETUP — run this in the Supabase dashboard (SQL Editor).
-- DO NOT RUN without the owner's separate approval.
-- Safe to re-run: create table / policy use if not exists / drop if
-- exists first, so nothing is duplicated or lost.
--
-- SECURITY (mirrors the online admission files):
-- Rows are written only by the public form (anon + authenticated
-- INSERT, pending rows only — nobody can insert an already approved
-- row). The owner — and only the owner — may SELECT and UPDATE
-- (Approve/Reject) through the admin panel. Nobody else can read,
-- change or erase an application, and nobody can delete.

create table if not exists public.offline_admission_applications (
  id uuid primary key default gen_random_uuid(),
  application_date date not null default CURRENT_DATE,
  name text not null,
  father_name text not null,
  mother_name text not null,
  dob_words text not null,
  address text not null,
  education text,
  mobile text not null,
  email text,
  photo_data text not null,
  signature_data text not null,
  declaration boolean not null default false,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  submitted_at timestamptz not null default now(),
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.offline_admission_applications enable row level security;

drop policy if exists "Owner can view offline admission applications" on public.offline_admission_applications;
create policy "Owner can view offline admission applications"
  on public.offline_admission_applications for select
  using ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com');

drop policy if exists "Owner can review offline admission applications" on public.offline_admission_applications;
create policy "Owner can review offline admission applications"
  on public.offline_admission_applications for update
  using ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com')
  with check ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com');

drop policy if exists "Anyone can submit an offline admission application" on public.offline_admission_applications;
create policy "Anyone can submit an offline admission application"
  on public.offline_admission_applications for insert
  to anon, authenticated
  with check (status = 'pending');

-- GRANTS: the admin panel reads/updates through the anon key as the
-- owner, so authenticated needs SELECT + UPDATE — without these
-- PostgREST returns 42501 and the list fails silently (same
-- missing-grant pattern as the admission and discount_codes fixes,
-- 2026-12-03). The public form inserts as anon/authenticated, so
-- both roles need INSERT. No DELETE grant: applications are never
-- deleted from the panel.
grant select, update on public.offline_admission_applications to authenticated;
grant insert on public.offline_admission_applications to anon, authenticated;
