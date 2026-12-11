-- =====================================================================
-- Team IT Creator Studio — SECURITY FIXES (owner order, voice call
-- 2026-12-11 ~20:44: "research করে দেখো কোথাও কোন ফাঁক আছে নাকি,
-- gap থাকলে সংশোধন করে দাও"). Audit report:
-- workspace/your_files/security-audit-2026-12-11.md
--
-- DO NOT RUN without the owner's separate approval.
--
-- ORDER OF GO-LIVE (important for section 12 only):
--   1. Deploy the new Edge Function "certificate-download"
--      (supabase/functions/certificate-download/) and push the code
--      changes that call it (CertificateLookup tries the function
--      first and falls back to the old lookup+sign path).
--   2. THEN run this whole file. Sections 1-11 are safe to run at
--      any time (old code keeps working); section 12 drops the
--      "anyone can read" storage policies on the certificate /
--      ID-card / registration-card buckets, which is only safe once
--      the Edge Function path is live — before that, signed-out
--      downloads would break.
--
-- Safe to re-run: functions use create or replace, policies are
-- dropped if exists first, grants/revokes are idempotent, and the
-- constraint/index additions are wrapped so existing data can never
-- make the file fail halfway.
--
-- WHAT EACH SECTION FIXES:
--  1. CRITICAL: activate_plan / set_referral_suspended owner check
--     used <> — a caller with NO email claim (the public anon key)
--     slipped past it (NULL <> '...' is NULL, not true), so anyone
--     signed out could activate a free 12-month paid plan on any
--     account. Now IS DISTINCT FROM + EXECUTE revoked from
--     PUBLIC/anon. Afterwards check the verification query at the
--     end for paid plans with no approved payment (past abuse).
--  2. claim_free_plan could downgrade a paid user and reactivate an
--     owner-deactivated account. Now it only fills a plan-less
--     profile and never overwrites an existing plan state.
--  3. setup_offline_student_login: anyone knowing a student's
--     email+mobile could link their own account first. Now linking
--     requires being signed in AS that email (auth.uid() must equal
--     p_user_id and the JWT email must match), the update is atomic,
--     and check-only mode no longer returns the student's name.
--  4. lookup_offline_admission returned the WHOLE approved row
--     including admin-only office fields. Now office/link/review
--     fields are stripped (the student's PDF needs the rest).
--  5. Public admission INSERTs could preset admin/link fields and
--     insert unbounded photo/signature text. Policies now pin those
--     fields and cap lengths/formats. The real forms already send
--     exactly this shape.
--  6. Withdrawal insert could preset status='paid' / any amount /
--     admin fields. Now pending-only, minimum 500, admin fields
--     must be empty. Payments/class-payments get amount > 0 checks
--     and a TrxID uniqueness guard (skipped with a notice if
--     duplicates already exist — owner cleans those first).
--  7. app_config secret protection was a denylist (any FUTURE secret
--     key would be world-readable). Now an allowlist of the 31
--     intended-public keys verified live 2026-12-11; owner reads
--     everything. The Gemini key was NOT readable before this —
--     this stops the next secret from leaking by default.
--  8. Hidden student photos/names were still returned by the public
--     API (show/hide was UI-only). SELECT policy now hides
--     show_photo=false rows from everyone except the owner.
--     (show_name masking is done in the homepage code.)
--  9. Atomic budget reservation RPCs for gemini-fallback (monthly
--     cap + per-user sub-cap) and provider-proxy (per-minute cap) —
--     the old count-then-call-then-log could be burst past the cap.
--     Service-role only. The functions fall back to the old counting
--     until this file runs, so nothing breaks either way.
-- 10. Hardening batch: SET search_path on 8 definer functions (L3),
--     drop dormant user_total_usage write policies, visitor_stats
--     insert grant for signed-in visits, student_banner_photos
--     UPDATE grant, referral_clicks anon SELECT revoked, bucket
--     mime/size limits, empty-mobile check on card tables.
-- 11. (in 10) — see above.
-- 12. HIGH: certificates/id-cards/registration-cards buckets could
--     be LISTED and emptied by anyone signed out (SELECT policy on
--     the whole bucket = list + download, bypassing the
--     registration+mobile gate). Drops those three policies; the
--     certificate-download Edge Function (service role) verifies
--     registration+mobile and signs instead. RUN ONLY AFTER the
--     function + code are live (see order above).
--
-- NOT in this file (owner decisions, see report): L1 NULL-expiry
-- paid plans (count query at the end), Adsterra origin isolation,
-- CAPTCHA on public forms, lookup rate limiting.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. CRITICAL: owner-check NULL bypass in activate_plan /
--    set_referral_suspended (+ revoke PUBLIC/anon EXECUTE)
-- ---------------------------------------------------------------------
create or replace function public.activate_plan(p_user_id uuid, p_plan text)
returns timestamptz
language plpgsql
security definer
set search_path = public
as $$
declare
  v_months int;
  v_expires timestamptz;
  v_found boolean;
begin
  -- Owner only. IS DISTINCT FROM (not <>): a caller with no email
  -- claim (anon key) must be refused, not slip past a NULL check.
  if (auth.jwt() ->> 'email') is distinct from 'teamitcenter26@gmail.com' then
    raise exception 'not allowed: only the site owner can activate a paid plan';
  end if;
  v_months := case p_plan
    when '1 Month' then 1
    when '3 Months' then 3
    when '6 Months' then 6
    when '12 Months' then 12
    else null
  end;
  if v_months is null then
    raise exception 'unknown plan: %', p_plan;
  end if;
  v_expires := (
    (
      (now() at time zone 'Asia/Dhaka')::date
      + (v_months || ' months')::interval
    )::timestamp + time '23:59:59'
  ) at time zone 'Asia/Dhaka';
  update public.profiles
  set plan = p_plan, plan_active = true, plan_expires_at = v_expires
  where id = p_user_id;
  v_found := found;
  if not v_found then
    return null;
  end if;
  return v_expires;
end;
$$;

create or replace function public.set_referral_suspended(p_user_id uuid, p_suspended boolean)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  if (auth.jwt() ->> 'email') is distinct from 'teamitcenter26@gmail.com' then
    raise exception 'not allowed: only the site owner can suspend referrals';
  end if;
  update public.profiles
  set referral_suspended = p_suspended
  where id = p_user_id;
  return found;
end;
$$;

revoke all on function public.activate_plan(uuid, text) from public, anon;
revoke all on function public.set_referral_suspended(uuid, boolean) from public, anon;
revoke all on function public.claim_free_plan() from public, anon;
grant execute on function public.activate_plan(uuid, text) to authenticated;
grant execute on function public.set_referral_suspended(uuid, boolean) to authenticated;
grant execute on function public.claim_free_plan() to authenticated;

-- ---------------------------------------------------------------------
-- 2. claim_free_plan: never overwrite an existing plan state
--    (paid downgrade + owner-deactivation reactivation, L2)
-- ---------------------------------------------------------------------
create or replace function public.claim_free_plan()
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    return false;
  end if;
  insert into public.profiles (id, plan, plan_active, plan_expires_at)
  values (v_user_id, 'Free', true, null)
  on conflict (id) do update
    set plan = 'Free', plan_active = true, plan_expires_at = null
    -- Only fill a profile that has no plan yet. A paid plan, and an
    -- account the owner deactivated, are never touched.
    where public.profiles.plan is null;
  return true;
end;
$$;

-- ---------------------------------------------------------------------
-- 3. setup_offline_student_login: linking requires being signed in
--    as the application's own email; atomic update; no name oracle
-- ---------------------------------------------------------------------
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
    -- Check-only: no name returned (was an enumeration oracle).
    return jsonb_build_object('ok', true);
  end if;
  -- Linking: the caller must be signed in as this very account and
  -- this very email. Knowing the email+mobile is no longer enough —
  -- the password for that email account is the proof.
  if auth.uid() is null
     or p_user_id is distinct from auth.uid()
     or lower(coalesce(auth.jwt() ->> 'email', '')) <> lower(trim(p_email)) then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;
  update public.offline_admission_applications
  set student_user_id = p_user_id
  where id = v_row.id and status = 'approved' and student_user_id is null;
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'already_linked');
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.setup_offline_student_login(text, text, uuid) from public;
grant execute on function public.setup_offline_student_login(text, text, uuid) to anon, authenticated;

-- ---------------------------------------------------------------------
-- 4. lookup_offline_admission: strip office/link/review fields from
--    the approved row (send-back behaviour preserved exactly)
-- ---------------------------------------------------------------------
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
    return jsonb_build_object('found', true, 'status', 'approved', 'application',
      to_jsonb(v_row)
        - 'office_serial_no' - 'office_receiver_signature' - 'office_date'
        - 'student_user_id' - 'correction_note' - 'reviewed_at');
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

revoke all on function public.lookup_offline_admission(text, text) from public;
grant execute on function public.lookup_offline_admission(text, text) to anon, authenticated;

-- ---------------------------------------------------------------------
-- 5. Public admission INSERTs: pin admin/link fields, cap sizes
-- ---------------------------------------------------------------------
drop policy if exists "Anyone can submit an admission application"
  on public.admission_applications;
create policy "Anyone can submit an admission application"
  on public.admission_applications for insert
  to anon, authenticated
  with check (
    status = 'pending'
    -- Online students link their own just-created login account;
    -- nobody may link an application to somebody else's account.
    and (student_user_id is null or student_user_id = auth.uid())
    and correction_note is null
    and reviewed_at is null
    and char_length(name) <= 200
    and char_length(mobile) <= 30
    and char_length(coalesce(email, '')) <= 200
    and char_length(coalesce(trx_id, '')) <= 100
    and char_length(coalesce(sender_number, '')) <= 30
  );

drop policy if exists "Anyone can submit an offline admission application"
  on public.offline_admission_applications;
create policy "Anyone can submit an offline admission application"
  on public.offline_admission_applications for insert
  to anon, authenticated
  with check (
    status = 'pending'
    and student_user_id is null
    and office_serial_no is null
    and office_receiver_signature is null
    and office_date is null
    and correction_note is null
    and reviewed_at is null
    and char_length(name) <= 200
    and char_length(mobile) <= 30
    and char_length(coalesce(email, '')) <= 200
    -- Photo max 2 MB in the form (~2.8M base64 chars); signatures
    -- are small pads/uploads. Caps stop multi-MB spam rows.
    and char_length(coalesce(photo_data, '')) <= 3000000
    and (photo_data is null or photo_data like 'data:image/%')
    and char_length(coalesce(signature_data, '')) <= 1500000
    and (signature_data is null or signature_data like 'data:image/%')
    and char_length(coalesce(guardian_signature_data, '')) <= 1500000
    and (guardian_signature_data is null or guardian_signature_data like 'data:image/%')
  );

-- ---------------------------------------------------------------------
-- 6. Money-table integrity: withdrawal insert pinned; amount checks;
--    TrxID uniqueness guard (best-effort, never fails the file)
-- ---------------------------------------------------------------------
drop policy if exists "Users can insert own withdrawal request"
  on public.withdrawal_requests;
create policy "Users can insert own withdrawal request"
  on public.withdrawal_requests for insert
  with check (
    auth.uid() = user_id
    and status = 'pending'
    and amount_bdt >= 500
    and admin_trx_id is null
    and decided_at is null
    and paid_at is null
    and admin_note is null
  );

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'payments_amount_positive') then
    alter table public.payments
      add constraint payments_amount_positive check (amount_bdt > 0) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'class_payments_amount_positive') then
    alter table public.class_payments
      add constraint class_payments_amount_positive check (amount_bdt > 0) not valid;
  end if;
exception when others then
  raise notice 'amount check constraints skipped: %', sqlerrm;
end $$;

-- One bKash TrxID must not pay for many accounts. Partial unique
-- index over live (non-rejected) payments; if duplicates already
-- exist the index is skipped with a notice for the owner to clean.
do $$
begin
  create unique index if not exists payments_trx_id_live_unique
    on public.payments (trx_id)
    where trx_id is not null and trx_id <> '' and status <> 'rejected';
exception when others then
  raise notice 'payments TrxID unique index skipped (duplicates exist?): %', sqlerrm;
end $$;

-- ---------------------------------------------------------------------
-- 7. app_config: denylist -> allowlist (31 public keys verified live
--    2026-12-11; owner reads everything incl. secret keys)
-- ---------------------------------------------------------------------
drop policy if exists "Anyone can view public app config" on public.app_config;
create policy "Anyone can view public app config"
  on public.app_config for select
  using (key in (
    'commission_rate_percent', 'min_withdrawal_bdt',
    'free_upscale_limit', 'free_monthly_video_limit',
    'free_daily_event_calendar_limit', 'free_daily_metadata_limit',
    'free_daily_prompt_limit', 'free_daily_image_to_prompt_limit',
    'free_daily_upscale_limit',
    'remove_background_coming_soon', 'tracker_coming_soon',
    'admission_dates', 'admission_class_start',
    'gemini_fallback_monthly_cap',
    'stock_market_links', 'csvgen_name', 'csvgen_link',
    'payoneer_name', 'payoneer_link',
    'student_photos_banner',
    'offline_bkash_number', 'offline_payment_amount',
    'social_facebook', 'social_youtube', 'social_instagram',
    'social_tiktok', 'social_whatsapp', 'social_telegram',
    'social_linkedin', 'social_x',
    'homepage_video_path'
  ));

drop policy if exists "Owner can view tracker keys" on public.app_config;
drop policy if exists "Owner can view all app config" on public.app_config;
create policy "Owner can view all app config"
  on public.app_config for select
  using ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com');

-- ---------------------------------------------------------------------
-- 8. Student photos: hidden rows leave the public API too
-- ---------------------------------------------------------------------
drop policy if exists "Anyone can view student photos" on public.student_photos;
create policy "Anyone can view student photos"
  on public.student_photos for select
  using (
    show_photo is distinct from false
    or (auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com'
  );

-- ---------------------------------------------------------------------
-- 9. Atomic budget reservation for the two Edge Functions
--    (service-role only; functions fall back until this runs)
-- ---------------------------------------------------------------------
create or replace function public.reserve_gemini_fallback(
  p_user_id uuid,
  p_model text,
  p_cap int,
  p_user_cap int
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_month_start timestamptz := date_trunc('month', now() at time zone 'utc') at time zone 'utc';
  v_total int;
  v_user_total int;
  v_id uuid;
begin
  -- Serialise reservations so parallel calls cannot all pass.
  perform pg_advisory_xact_lock(hashtext('gemini_fallback_budget'));
  select count(*) into v_total
  from public.gemini_fallback_usage where created_at >= v_month_start;
  if v_total >= p_cap then
    return null;
  end if;
  select count(*) into v_user_total
  from public.gemini_fallback_usage
  where created_at >= v_month_start and user_id = p_user_id;
  if v_user_total >= p_user_cap then
    return null;
  end if;
  insert into public.gemini_fallback_usage (user_id, model, success, error_code)
  values (p_user_id, p_model, false, 'reserved')
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.reserve_provider_proxy_call(
  p_user_id uuid,
  p_provider text,
  p_limit int
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count int;
  v_id uuid;
begin
  perform pg_advisory_xact_lock(hashtext('provider_proxy_' || p_user_id::text));
  select count(*) into v_count
  from public.provider_proxy_usage
  where user_id = p_user_id and created_at >= now() - interval '1 minute';
  if v_count >= p_limit then
    return null;
  end if;
  insert into public.provider_proxy_usage (user_id, provider, status, error_code)
  values (p_user_id, p_provider, 'error', 'reserved')
  returning id into v_id;
  return v_id;
end;
$$;

revoke all on function public.reserve_gemini_fallback(uuid, text, int, int)
  from public, anon, authenticated;
revoke all on function public.reserve_provider_proxy_call(uuid, text, int)
  from public, anon, authenticated;
grant execute on function public.reserve_gemini_fallback(uuid, text, int, int) to service_role;
grant execute on function public.reserve_provider_proxy_call(uuid, text, int) to service_role;

-- ---------------------------------------------------------------------
-- 10. Hardening batch (L3 search_path, dormant policies, grants,
--     bucket limits, empty-mobile guard)
-- ---------------------------------------------------------------------
do $$
declare
  fn text;
begin
  foreach fn in array array[
    'public.handle_new_user()',
    'public.lookup_certificate(text, text)',
    'public.lookup_id_card(text, text)',
    'public.lookup_registration_card(text, text)',
    'public.refresh_paid_class_video_count()',
    'public.assign_referral_code()',
    'public.generate_referral_code()'
  ] loop
    begin
      execute format('alter function %s set search_path = public', fn);
    exception when others then
      raise notice 'search_path alter skipped for %: %', fn, sqlerrm;
    end;
  end loop;
end $$;

-- Dormant write policies on the lifetime counter: if a grant is ever
-- added by mistake, users could reset their own counter. Remove.
drop policy if exists "Users can insert own total usage" on public.user_total_usage;
drop policy if exists "Users can update own total usage" on public.user_total_usage;

-- Signed-in visits were failing to record (insert grant was anon-only).
grant insert on public.visitor_stats to authenticated;

-- Owner edit of banner photos would 42501 (policy without grant).
grant update on public.student_banner_photos to authenticated;

-- Referral clicks: anon could SELECT (0 rows today). Own/owner only.
revoke select on public.referral_clicks from anon;

-- Bucket mime/size limits (writes are already owner-only; this is
-- defence in depth so "PDF only" is enforced by storage itself).
update storage.buckets
set file_size_limit = 20971520, allowed_mime_types = array['application/pdf']
where id in ('certificates', 'id-cards', 'registration-cards',
             'niche-pdfs', 'master-prompt-pdfs');
update storage.buckets
set file_size_limit = 104857600,
    allowed_mime_types = array['video/mp4', 'video/webm', 'video/quicktime']
where id = 'paid-class-videos';

-- An empty saved mobile must never match an empty entered mobile.
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'certificates_mobile_nonempty') then
    alter table public.certificates
      add constraint certificates_mobile_nonempty
      check (btrim(mobile_number) <> '') not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'id_cards_mobile_nonempty') then
    alter table public.id_cards
      add constraint id_cards_mobile_nonempty
      check (btrim(mobile_number) <> '') not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'registration_cards_mobile_nonempty') then
    alter table public.registration_cards
      add constraint registration_cards_mobile_nonempty
      check (btrim(mobile_number) <> '') not valid;
  end if;
exception when others then
  raise notice 'mobile-nonempty constraints skipped: %', sqlerrm;
end $$;

-- ---------------------------------------------------------------------
-- 12. HIGH: private card buckets listable by anyone signed out.
--     ⚠️ RUN ONLY AFTER the certificate-download Edge Function is
--     deployed AND the code calling it is live (see header). The
--     function verifies registration + mobile with the service
--     role and returns a short-lived signed URL; after this section
--     nobody can list or sign these buckets directly.
-- ---------------------------------------------------------------------
drop policy if exists "Anyone can read certificate files in storage" on storage.objects;
drop policy if exists "Anyone can read id card files in storage" on storage.objects;
drop policy if exists "Anyone can read registration card files in storage" on storage.objects;

-- ---------------------------------------------------------------------
-- Verify
-- ---------------------------------------------------------------------
-- Owner-check functions fixed + no PUBLIC/anon EXECUTE (expect the
-- two functions, prosecdef true; grantees authenticated/postgres):
select p.proname, p.prosecdef,
       coalesce(array_agg(distinct g.grantee), '{}') as execute_grantees
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
left join information_schema.routine_privileges g
  on g.routine_name = p.proname and g.privilege_type = 'EXECUTE'
where n.nspname = 'public'
  and p.proname in ('activate_plan', 'set_referral_suspended', 'claim_free_plan')
group by p.proname, p.prosecdef
order by p.proname;

-- app_config policies (expect allowlist public + owner-all):
select policyname, cmd, qual from pg_policies
where schemaname = 'public' and tablename = 'app_config'
order by policyname;

-- Card-bucket storage policies (expect ONLY the owner-manage ones):
select policyname, cmd from pg_policies
where schemaname = 'storage' and tablename = 'objects'
  and (policyname ilike '%certificate%' or policyname ilike '%id card%'
       or policyname ilike '%registration card%')
order by policyname;

-- PAST-ABUSE CHECK for the owner: paid plans with no approved
-- payment (C1 may have been used; also covers L1 NULL expiry).
-- Review each row — legitimate legacy/owner-set plans will appear.
select p.email, p.plan, p.plan_active, p.plan_expires_at
from public.profiles p
where p.plan is not null and p.plan <> 'Free' and p.plan_active
  and not exists (
    select 1 from public.payments pay
    where pay.user_id = p.id and pay.status = 'approved'
  )
order by p.email;

-- L1 count: paid + active + NULL expiry (never expires).
select count(*) as paid_null_expiry
from public.profiles
where plan is not null and plan <> 'Free' and plan_active
  and plan_expires_at is null;
