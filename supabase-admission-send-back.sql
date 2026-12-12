-- ⚠️ DO NOT RE-RUN (security audit 2026-12-11): re-running overwrites lookup_offline_admission with the version that returns office fields (fixed in supabase-security-fixes-2026-12-11.sql section 4).
-- Kept as history only. Current fixes: supabase-security-fixes-2026-12-11.sql

-- Admission "Send Back" / সংশোধনের জন্য ফেরত (owner, voice call
-- 2026-12-11 ~17:53): students often make mistakes in their
-- admission application. The admin panel gets a "Send Back"
-- button beside Approve/Reject in BOTH the Online Admission and
-- Offline Admission panels, with an optional note saying what the
-- mistake is. A sent-back student edits their SAME application
-- and submits again — it returns to pending for re-review. No
-- duplicate row is ever created.
--
-- WHAT THIS FILE DOES
-- 1. New status value 'sent_back' on both application tables
--    (the old check constraint allowed only
--    pending/approved/rejected — it is replaced, keeping those
--    three and adding sent_back).
-- 2. correction_note column on both tables — the admin's optional
--    "what is wrong" note, shown to the student.
-- 3. Student-side SECURITY DEFINER functions (students are not
--    signed in):
--    - lookup_offline_admission (updated): now also returns the
--      correction note when the application was sent back.
--    - get_offline_application_for_edit(mobile, dob words):
--      returns ONLY the student-editable fields, ONLY when the
--      matching application is sent_back. Office/admin-only
--      fields (office serial, receiver signature, office date)
--      are never returned.
--    - resubmit_offline_application(mobile, dob words, fields):
--      updates that same row with the corrected fields, sets it
--      back to pending, clears the note. Only a sent_back row
--      matching the mobile + DOB can be changed this way.
--    - lookup_online_admission(mobile, email): status check for
--      online applicants (they cannot use recorded classes until
--      approved, so the edit path must work without login —
--      mobile + email are the identifiers they applied with).
--    - get_online_application_for_edit(mobile, email) and
--      resubmit_online_application(mobile, email, fields): same
--      pattern as offline. The email itself is NOT changed by
--      resubmit (it is the student's login identity).
--
-- A sent_back application does NOT count as approved anywhere:
-- student counts, recorded classes, student login setup and the
-- approved PDF download all check status = 'approved' exactly,
-- so sent_back is excluded by construction.
--
-- ONE-TIME SETUP — run this in the Supabase dashboard (SQL
-- Editor). DO NOT RUN without the owner's separate approval.
-- Safe to re-run: columns use if not exists, the constraint is
-- dropped by name-pattern and re-added, functions use create or
-- replace. The app code degrades gracefully before this runs:
-- Send Back shows a setup-needed message instead of crashing.
--
-- SECURITY: the student functions verify the same identifiers as
-- the existing status check (offline: mobile + DOB in words;
-- online: mobile + email), only ever touch a row whose status is
-- sent_back, and never return office/admin-only fields or any
-- other student's data. EXECUTE is granted to anon +
-- authenticated because the students are not signed in.

-- ---- 1. correction_note columns ----
alter table public.admission_applications
  add column if not exists correction_note text;

alter table public.offline_admission_applications
  add column if not exists correction_note text;

-- ---- 2. status check: add 'sent_back' ----
-- The original constraint was created inline (auto-named), so
-- drop every check constraint on these tables whose definition
-- mentions status, then add the new one with a fixed name.
do $$
declare
  r record;
begin
  for r in
    select con.conname, rel.relname
    from pg_constraint con
    join pg_class rel on rel.oid = con.conrelid
    join pg_namespace nsp on nsp.oid = rel.relnamespace
    where nsp.nspname = 'public'
      and rel.relname in ('admission_applications', 'offline_admission_applications')
      and con.contype = 'c'
      and pg_get_constraintdef(con.oid) like '%status%'
  loop
    execute format('alter table public.%I drop constraint %I', r.relname, r.conname);
  end loop;
end $$;

alter table public.admission_applications
  add constraint admission_applications_status_check
  check (status in ('pending', 'approved', 'rejected', 'sent_back'));

alter table public.offline_admission_applications
  add constraint offline_admission_applications_status_check
  check (status in ('pending', 'approved', 'rejected', 'sent_back'));

-- ---- 3. Offline: status lookup now carries the correction note ----
-- Same duplicate rule as supabase-offline-duplicate-lookup-fix.sql
-- (an approved row wins), then a sent_back row (the student must
-- be able to reach the edit form), then the newest.
create or replace function public.lookup_offline_admission(p_mobile text, p_dob_words text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_mobile text := public.normalize_bd_mobile(p_mobile);
  v_dob text := regexp_replace(btrim(coalesce(p_dob_words, '')), '[\s,।]+', '', 'g');
  v_row public.offline_admission_applications%rowtype;
begin
  select * into v_row
  from public.offline_admission_applications
  where public.normalize_bd_mobile(mobile) = v_mobile
    and regexp_replace(btrim(coalesce(dob_words, '')), '[\s,।]+', '', 'g') = v_dob
  order by case status when 'approved' then 0 when 'sent_back' then 1 else 2 end,
           submitted_at desc
  limit 1;
  if not found then
    return jsonb_build_object('found', false);
  end if;
  if v_row.status = 'approved' then
    return jsonb_build_object('found', true, 'status', 'approved', 'application', to_jsonb(v_row));
  end if;
  if v_row.status = 'sent_back' then
    return jsonb_build_object(
      'found', true,
      'status', 'sent_back',
      'correction_note', v_row.correction_note
    );
  end if;
  return jsonb_build_object('found', true, 'status', v_row.status);
end;
$$;

-- ---- 4. Offline: fetch the sent-back application for editing ----
-- ONLY the student-editable fields, ONLY for a sent_back row
-- matching mobile + DOB. Office fields never leave the database.
create or replace function public.get_offline_application_for_edit(p_mobile text, p_dob_words text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_mobile text := public.normalize_bd_mobile(p_mobile);
  v_dob text := regexp_replace(btrim(coalesce(p_dob_words, '')), '[\s,।]+', '', 'g');
  v_row public.offline_admission_applications%rowtype;
begin
  select * into v_row
  from public.offline_admission_applications
  where public.normalize_bd_mobile(mobile) = v_mobile
    and regexp_replace(btrim(coalesce(dob_words, '')), '[\s,।]+', '', 'g') = v_dob
    and status = 'sent_back'
  order by submitted_at desc
  limit 1;
  if not found then
    return jsonb_build_object('found', false);
  end if;
  return jsonb_build_object(
    'found', true,
    'correction_note', v_row.correction_note,
    'application', jsonb_build_object(
      'application_date', v_row.application_date,
      'name', v_row.name,
      'father_name', v_row.father_name,
      'mother_name', v_row.mother_name,
      'dob_words', v_row.dob_words,
      'address', v_row.address,
      'education', v_row.education,
      'mobile', v_row.mobile,
      'email', v_row.email,
      'photo_data', v_row.photo_data,
      'signature_data', v_row.signature_data,
      'guardian_signature_data', v_row.guardian_signature_data,
      'declaration', v_row.declaration,
      'payment_method', v_row.payment_method,
      'payment_mobile', v_row.payment_mobile,
      'payment_trxid', v_row.payment_trxid,
      'payment_amount', v_row.payment_amount,
      'session_from_month', v_row.session_from_month,
      'session_to_month', v_row.session_to_month,
      'session_year', v_row.session_year
    )
  );
end;
$$;

-- ---- 5. Offline: resubmit the corrected application ----
-- p_mobile / p_dob_words are the ORIGINAL identifiers from the
-- status check (the student may be correcting the mobile or DOB
-- itself — the new values travel inside p_fields). Updates the
-- SAME row, back to pending, note cleared. Office fields and
-- student_user_id are never touched.
create or replace function public.resubmit_offline_application(
  p_mobile text,
  p_dob_words text,
  p_fields jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_mobile text := public.normalize_bd_mobile(p_mobile);
  v_dob text := regexp_replace(btrim(coalesce(p_dob_words, '')), '[\s,।]+', '', 'g');
  v_id uuid;
begin
  -- Required fields must be present and non-empty.
  if coalesce(btrim(p_fields ->> 'name'), '') = ''
     or coalesce(btrim(p_fields ->> 'father_name'), '') = ''
     or coalesce(btrim(p_fields ->> 'mother_name'), '') = ''
     or coalesce(btrim(p_fields ->> 'dob_words'), '') = ''
     or coalesce(btrim(p_fields ->> 'address'), '') = ''
     or coalesce(btrim(p_fields ->> 'mobile'), '') = ''
     or coalesce(p_fields ->> 'photo_data', '') = ''
     or coalesce(p_fields ->> 'signature_data', '') = '' then
    return jsonb_build_object('ok', false, 'reason', 'incomplete');
  end if;

  select id into v_id
  from public.offline_admission_applications
  where public.normalize_bd_mobile(mobile) = v_mobile
    and regexp_replace(btrim(coalesce(dob_words, '')), '[\s,।]+', '', 'g') = v_dob
    and status = 'sent_back'
  order by submitted_at desc
  limit 1;
  if v_id is null then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;

  update public.offline_admission_applications
  set name = btrim(p_fields ->> 'name'),
      father_name = btrim(p_fields ->> 'father_name'),
      mother_name = btrim(p_fields ->> 'mother_name'),
      dob_words = btrim(p_fields ->> 'dob_words'),
      address = btrim(p_fields ->> 'address'),
      education = nullif(btrim(coalesce(p_fields ->> 'education', '')), ''),
      mobile = btrim(p_fields ->> 'mobile'),
      email = nullif(btrim(coalesce(p_fields ->> 'email', '')), ''),
      photo_data = p_fields ->> 'photo_data',
      signature_data = p_fields ->> 'signature_data',
      guardian_signature_data = nullif(p_fields ->> 'guardian_signature_data', ''),
      declaration = true,
      application_date = coalesce((p_fields ->> 'application_date')::date, application_date),
      payment_method = nullif(p_fields ->> 'payment_method', ''),
      payment_mobile = nullif(btrim(coalesce(p_fields ->> 'payment_mobile', '')), ''),
      payment_trxid = nullif(btrim(coalesce(p_fields ->> 'payment_trxid', '')), ''),
      payment_amount = nullif(p_fields ->> 'payment_amount', '')::integer,
      session_from_month = nullif(p_fields ->> 'session_from_month', ''),
      session_to_month = nullif(p_fields ->> 'session_to_month', ''),
      session_year = nullif(p_fields ->> 'session_year', '')::integer,
      status = 'pending',
      correction_note = null,
      reviewed_at = null,
      submitted_at = now()
  where id = v_id
    and status = 'sent_back';
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

-- ---- 6. Online: status check by mobile + email ----
-- Online applicants set a login in the form, but recorded
-- classes stay locked until approval — so checking/editing must
-- work without login, by the mobile + email they applied with.
-- Returns only the status (+ correction note when sent back).
create or replace function public.lookup_online_admission(p_mobile text, p_email text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_mobile text := public.normalize_bd_mobile(p_mobile);
  v_row public.admission_applications%rowtype;
begin
  select * into v_row
  from public.admission_applications
  where public.normalize_bd_mobile(mobile) = v_mobile
    and lower(trim(coalesce(email, ''))) = lower(trim(coalesce(p_email, '')))
    and trim(coalesce(p_email, '')) <> ''
  order by case status when 'approved' then 0 when 'sent_back' then 1 else 2 end,
           submitted_at desc
  limit 1;
  if not found then
    return jsonb_build_object('found', false);
  end if;
  if v_row.status = 'sent_back' then
    return jsonb_build_object(
      'found', true,
      'status', 'sent_back',
      'correction_note', v_row.correction_note
    );
  end if;
  return jsonb_build_object('found', true, 'status', v_row.status);
end;
$$;

-- ---- 7. Online: fetch the sent-back application for editing ----
create or replace function public.get_online_application_for_edit(p_mobile text, p_email text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_mobile text := public.normalize_bd_mobile(p_mobile);
  v_row public.admission_applications%rowtype;
begin
  select * into v_row
  from public.admission_applications
  where public.normalize_bd_mobile(mobile) = v_mobile
    and lower(trim(coalesce(email, ''))) = lower(trim(coalesce(p_email, '')))
    and trim(coalesce(p_email, '')) <> ''
    and status = 'sent_back'
  order by submitted_at desc
  limit 1;
  if not found then
    return jsonb_build_object('found', false);
  end if;
  return jsonb_build_object(
    'found', true,
    'correction_note', v_row.correction_note,
    'application', jsonb_build_object(
      'name', v_row.name,
      'mobile', v_row.mobile,
      'email', v_row.email,
      'district', v_row.district,
      'device', v_row.device,
      'sender_number', v_row.sender_number,
      'trx_id', v_row.trx_id,
      'confirmed', v_row.confirmed
    )
  );
end;
$$;

-- ---- 8. Online: resubmit the corrected application ----
-- Same row, back to pending, note cleared. The email is the
-- student's login identity and is deliberately NOT changed here;
-- student_user_id and google_response_id are never touched.
create or replace function public.resubmit_online_application(
  p_mobile text,
  p_email text,
  p_fields jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_mobile text := public.normalize_bd_mobile(p_mobile);
  v_id uuid;
begin
  if coalesce(btrim(p_fields ->> 'name'), '') = ''
     or coalesce(btrim(p_fields ->> 'mobile'), '') = ''
     or coalesce(btrim(p_fields ->> 'district'), '') = ''
     or coalesce(btrim(p_fields ->> 'device'), '') = ''
     or coalesce(btrim(p_fields ->> 'sender_number'), '') = ''
     or coalesce(btrim(p_fields ->> 'trx_id'), '') = '' then
    return jsonb_build_object('ok', false, 'reason', 'incomplete');
  end if;

  select id into v_id
  from public.admission_applications
  where public.normalize_bd_mobile(mobile) = v_mobile
    and lower(trim(coalesce(email, ''))) = lower(trim(coalesce(p_email, '')))
    and trim(coalesce(p_email, '')) <> ''
    and status = 'sent_back'
  order by submitted_at desc
  limit 1;
  if v_id is null then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;

  update public.admission_applications
  set name = btrim(p_fields ->> 'name'),
      mobile = btrim(p_fields ->> 'mobile'),
      district = btrim(p_fields ->> 'district'),
      device = btrim(p_fields ->> 'device'),
      sender_number = btrim(p_fields ->> 'sender_number'),
      trx_id = btrim(p_fields ->> 'trx_id'),
      confirmed = true,
      status = 'pending',
      correction_note = null,
      reviewed_at = null,
      submitted_at = now()
  where id = v_id
    and status = 'sent_back';
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

-- ---- 9. Grants (students are not signed in) ----
revoke all on function public.lookup_offline_admission(text, text) from public;
revoke all on function public.get_offline_application_for_edit(text, text) from public;
revoke all on function public.resubmit_offline_application(text, text, jsonb) from public;
revoke all on function public.lookup_online_admission(text, text) from public;
revoke all on function public.get_online_application_for_edit(text, text) from public;
revoke all on function public.resubmit_online_application(text, text, jsonb) from public;

grant execute on function public.lookup_offline_admission(text, text) to anon, authenticated;
grant execute on function public.get_offline_application_for_edit(text, text) to anon, authenticated;
grant execute on function public.resubmit_offline_application(text, text, jsonb) to anon, authenticated;
grant execute on function public.lookup_online_admission(text, text) to anon, authenticated;
grant execute on function public.get_online_application_for_edit(text, text) to anon, authenticated;
grant execute on function public.resubmit_online_application(text, text, jsonb) to anon, authenticated;

-- ---- Verify (run after the setup; expect the rows described) ----
-- correction_note on both tables (expect 2 rows):
select table_name, column_name, data_type
from information_schema.columns
where table_schema = 'public'
  and column_name = 'correction_note'
  and table_name in ('admission_applications', 'offline_admission_applications')
order by table_name;

-- status constraints allow sent_back (expect 2 rows, each
-- definition listing pending/approved/rejected/sent_back):
select rel.relname as table_name, con.conname, pg_get_constraintdef(con.oid) as definition
from pg_constraint con
join pg_class rel on rel.oid = con.conrelid
join pg_namespace nsp on nsp.oid = rel.relnamespace
where nsp.nspname = 'public'
  and rel.relname in ('admission_applications', 'offline_admission_applications')
  and con.contype = 'c'
  and pg_get_constraintdef(con.oid) like '%status%'
order by rel.relname;

-- the six functions exist (expect 6 rows):
select proname
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and proname in (
    'lookup_offline_admission',
    'get_offline_application_for_edit',
    'resubmit_offline_application',
    'lookup_online_admission',
    'get_online_application_for_edit',
    'resubmit_online_application'
  )
order by proname;
