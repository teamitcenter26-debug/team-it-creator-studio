-- ⚠️ DO NOT RE-RUN (security audit 2026-12-11): re-running overwrites lookup_offline_admission with the pre-send-back version (students lose the correction/edit path; office fields leak again).
-- Kept as history only. Current fixes: supabase-security-fixes-2026-12-11.sql

-- Student download of the approved 3-page offline admission form
-- (owner, voice call 2026-12-09 ~19:10): after the admin approves
-- an offline application, the student can download their filled
-- 3-page form from the /offline-admission page.
--
-- Offline applicants have no account, so the lookup is by the
-- mobile number + date of birth in words they gave on the form.
-- An anonymous visitor cannot SELECT this table (RLS: only the
-- owner/authenticated can view), so the lookup is a SECURITY
-- DEFINER function: it returns only the status for pending /
-- rejected rows, and the full row only when the application is
-- approved — a stranger cannot pull anyone's photo, signature or
-- address out of it.
--
-- Mobile numbers are compared digits-only, with a leading 880
-- country code folded back to 0 (01618... = +8801618...). Date of
-- birth in words is compared with all spaces and punctuation
-- stripped, so "পাঁচই জানুয়ারি, দুই হাজার তিন" matches the same
-- words typed without the comma.
--
-- Safe to re-run. Run in the Supabase SQL Editor, then verify:
--   select public.lookup_offline_admission('01618422240', 'x');
-- (returns {"found": false} until a real approved row matches.)

create or replace function public.normalize_bd_mobile(p text)
returns text
language sql
immutable
as $$
  select case
    when left(v, 3) = '880' then '0' || substr(v, 4)
    else v
  end
  from (select regexp_replace(coalesce(p, ''), '[^0-9]', '', 'g') as v) s;
$$;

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
  order by submitted_at desc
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

grant execute on function public.normalize_bd_mobile(text) to anon, authenticated;
grant execute on function public.lookup_offline_admission(text, text) to anon, authenticated;
