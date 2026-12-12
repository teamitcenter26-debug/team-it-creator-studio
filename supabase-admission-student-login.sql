-- ⚠️ DO NOT RE-RUN (security audit 2026-12-11): re-running reverts setup_offline_student_login to the version without approved-preference and without the signed-in-email check.
-- Kept as history only. Current fixes: supabase-security-fixes-2026-12-11.sql

-- Online Admission — student login + recorded classes
-- (owner, voice call 2026-12-10 ~12:53–12:55)
--
-- 1. The application form at /admission/apply now REQUIRES the
--    student to set an email + password (below the computer/laptop
--    question). The form creates a Supabase Auth account first
--    (signUp — the password lives ONLY in Auth, never in our
--    tables), then stores the application linked by student_user_id.
--    After the owner approves the application, the student logs in
--    with that email + password to watch the recorded classes.
--    If the student forgets the password, the login page's Forgot
--    password sends a reset LINK to this email (Supabase Auth —
--    a link, not a numeric code).
--
-- 2. Recorded classes: the owner adds a YouTube Unlisted video link
--    + title in the admin panel ("রেকর্ড ক্লাস" tab). Approved
--    students click a title on /recorded-classes and YouTube opens.
--
-- GATE (enforced in the DATABASE, not just the page): a student can
-- read recorded_classes ONLY when they have an APPROVED application
-- linked to their own auth user id. Pending / rejected / no
-- application = zero rows. The owner reads everything.
--
-- ONE-TIME SETUP — run this in the Supabase dashboard (SQL Editor).
-- DO NOT RUN without the owner's separate approval.
-- Safe to re-run: column / table / policies use if not exists /
-- drop if exists first.

-- ---- 1. Link applications to login accounts ----
-- NOTE (fix 2026-12-10): the offline ALTER must run BEFORE the
-- recorded_classes policy below, because that policy references
-- o.student_user_id. The first run failed with
-- ERROR 42703: column o.student_user_id does not exist, and
-- rolled back entirely, so nothing from this file is in effect yet.
alter table public.admission_applications
  add column if not exists student_user_id uuid references auth.users(id);

alter table public.offline_admission_applications
  add column if not exists student_user_id uuid references auth.users(id);

-- Students may read ONLY their own application rows (so the
-- recorded-classes page can tell them pending / approved /
-- rejected). The owner keeps full read via the original policy.
drop policy if exists "Students can view their own admission application" on public.admission_applications;
create policy "Students can view their own admission application"
  on public.admission_applications for select
  to authenticated
  using (student_user_id = auth.uid());

-- ---- 2. Recorded classes table ----
create table if not exists public.recorded_classes (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  youtube_url text not null,
  created_at timestamptz not null default now()
);

alter table public.recorded_classes enable row level security;

-- Read: the owner, OR a signed-in student with an APPROVED
-- application linked to their own account. Everyone else gets
-- zero rows — the approval gate lives here, not just in the page.
drop policy if exists "Owner or approved students can view recorded classes" on public.recorded_classes;
create policy "Owner or approved students can view recorded classes"
  on public.recorded_classes for select
  to authenticated
  using (
    (auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com'
    or exists (
      select 1 from public.admission_applications a
      where a.student_user_id = auth.uid()
        and a.status = 'approved'
    )
    or exists (
      select 1 from public.offline_admission_applications o
      where o.student_user_id = auth.uid()
        and o.status = 'approved'
    )
  );

-- ---- 3. Offline admission — same student login (owner, voice call
-- 2026-12-10 ~12:59): offline students set up their password in the
-- "Check your admission status" area on /offline-admission, using
-- the email + mobile number from their application, so they can
-- watch the same YouTube recorded classes from home. Only APPROVED
-- offline students can set up a login (same rule as online).
alter table public.offline_admission_applications
  add column if not exists student_user_id uuid references auth.users(id);

-- Students may read ONLY their own offline application rows (so the
-- recorded-classes page can tell them pending / approved /
-- rejected). The owner keeps full read via the original policy.
drop policy if exists "Students can view their own offline admission application" on public.offline_admission_applications;
create policy "Students can view their own offline admission application"
  on public.offline_admission_applications for select
  to authenticated
  using (student_user_id = auth.uid());

-- Link an offline application to a login account.
-- SECURITY DEFINER: the student proves identity with the email +
-- mobile number from their own application (same trust level as the
-- existing lookup_offline_admission RPC). p_user_id null = check
-- only (no write); otherwise check + link. Returns jsonb:
-- {"ok": true, "name": "..."} or {"ok": false, "reason":
-- "not_found" | "not_approved" | "already_linked"}.
-- Passwords never come here — the Auth account is created by
-- signUp in the browser first.
create or replace function public.setup_offline_student_login(
  p_email text,
  p_mobile text,
  p_user_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.offline_admission_applications%rowtype;
begin
  select * into v_row
  from public.offline_admission_applications
  where lower(trim(email)) = lower(trim(p_email))
    and trim(mobile) = trim(p_mobile)
  order by submitted_at desc
  limit 1;
  if v_row.id is null then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;
  if v_row.status <> 'approved' then
    return jsonb_build_object('ok', false, 'reason', 'not_approved');
  end if;
  if v_row.student_user_id is not null then
    return jsonb_build_object('ok', false, 'reason', 'already_linked');
  end if;
  if p_user_id is null then
    return jsonb_build_object('ok', true, 'name', v_row.name);
  end if;
  update public.offline_admission_applications
  set student_user_id = p_user_id
  where id = v_row.id;
  return jsonb_build_object('ok', true, 'name', v_row.name);
end;
$$;

grant execute on function public.setup_offline_student_login(text, text, uuid) to anon, authenticated;

-- Write: owner only (admin panel).
drop policy if exists "Owner can manage recorded classes" on public.recorded_classes;
create policy "Owner can manage recorded classes"
  on public.recorded_classes for all
  to authenticated
  using ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com')
  with check ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com');

grant select, insert, update, delete on public.recorded_classes to authenticated;
