-- ⚠️ DO NOT RE-RUN (security audit 2026-12-11): re-running overwrites lookup_offline_admission + setup_offline_student_login with pre-security-fix versions (office-field leak + login claiming return).
-- Kept as history only. Current fixes: supabase-security-fixes-2026-12-11.sql

-- Fix: offline lookups must find the APPROVED application when the same
-- student applied twice with the same details (one row approved, one
-- row rejected). Both functions used "order by submitted_at desc limit 1",
-- so they always picked the NEWEST row — if the newest duplicate was the
-- rejected one, the student saw "not approved" / "no approved application
-- found" even though their other identical application was approved.
--
-- Fix: prefer an approved row first, then newest. No other behaviour
-- changes: pending/rejected rows still return only their status, and the
-- full row still comes back only when approved.
--
-- Owner approval needed before running in the Supabase SQL Editor.
-- Safe to re-run (create or replace). Verify after running:
--   select public.lookup_offline_admission('<mobile>', '<dob words>');
--   (must return status approved + the application for the approved row)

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
  order by case when status = 'approved' then 0 else 1 end, submitted_at desc
  limit 1;
  if not found then
    return jsonb_build_object('found', false);
  end if;
  if v_row.status <> 'approved' then
    return jsonb_build_object('found', true, 'status', v_row.status);
  end if;
  return jsonb_build_object('found', true, 'status', 'approved', 'application', to_jsonb(v_row));
end;
$$;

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
  order by case when status = 'approved' then 0 else 1 end, submitted_at desc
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

grant execute on function public.lookup_offline_admission(text, text) to anon, authenticated;
grant execute on function public.setup_offline_student_login(text, text, uuid) to anon, authenticated;
