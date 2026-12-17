-- Team IT Creator Studio — Security fixes batch 2026-12-17
-- Owner-ordered deep audit (2026-12-17). PREPARED ONLY — run only
-- with the owner's explicit SQL approval, in the Supabase SQL
-- Editor, top to bottom. Each section is independent; section 0
-- is read-only diagnostics (run first, save the output).
--
-- Contents:
--   0. Diagnostics (read-only): blog_posts policies/grants,
--      pricing-off policy branches, RPC grants.
--   1. H2: setup_offline_student_login requires a CONFIRMED email.
--   2. H1 interim: attempt log + lockout inside the admission
--      lookup RPCs (full fix = Edge Function throttling, later).
--   3. M4: revoke anon EXECUTE on card/certificate lookup RPCs
--      (the site now uses the certificate-download Edge Function
--      only; client RPC fallback removed 2026-12-17).
--   4. M1: pricing-OFF policy branches must require the config
--      row to EXIST with an explicit OFF value (a missing row
--      must fail CLOSED, not open paid content).
--   5. M6: notifications UPDATE limited to the read flag columns.
--   6. L7: student_photos public view (name hidden when
--      show_name=false; only show_photo rows public).
--   7. H3: blog_posts write policies owner-only + public view
--      excluding hidden/override_hidden rows.
--
-- Dashboard steps that go with this file (not SQL):
--   * Supabase Auth → enable "Confirm email".
--   * Supabase Auth → URL Configuration: add
--     https://teamitcenter.com/reset-password to redirect URLs
--     (the site now sends same-origin reset links).

-- ============================================================
-- 0. DIAGNOSTICS (read-only — run first, keep the output)
-- ============================================================
select polname, polcmd, pg_get_expr(polqual, polrelid) as using_expr,
       pg_get_expr(polwithcheck, polrelid) as check_expr
from pg_policy
where polrelid = 'public.blog_posts'::regclass;

select grantee, privilege_type
from information_schema.table_privileges
where table_schema = 'public' and table_name = 'blog_posts';

select proname, pg_get_function_identity_arguments(oid) as args,
       has_function_privilege('anon', oid, 'EXECUTE') as anon_can_execute
from pg_proc
where pronamespace = 'public'::regnamespace
  and proname like 'lookup_%';

-- ============================================================
-- 1. H2 — student login linking requires a confirmed email
-- ============================================================
-- Replaces the 2026-12-11 version: identical checks PLUS the
-- caller's auth.users.email_confirmed_at must be set, so an
-- account registered with someone else's email (confirmation
-- OFF) can never claim that student's application.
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
  v_confirmed timestamptz;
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
  -- this very email (2026-12-11), AND the email must be confirmed
  -- (2026-12-17, H2): with confirmation OFF an attacker could
  -- register the victim's email and pass the JWT-email check
  -- without ever proving mailbox ownership.
  if auth.uid() is null
     or p_user_id is distinct from auth.uid()
     or lower(coalesce(auth.jwt() ->> 'email', '')) <> lower(trim(p_email)) then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;
  select email_confirmed_at into v_confirmed from auth.users where id = p_user_id;
  if v_confirmed is null then
    return jsonb_build_object('ok', false, 'reason', 'email_not_confirmed');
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

-- Audit existing links made by never-confirmed accounts:
-- (read-only; review output with the owner before unlinking)
select a.id, a.name, a.email, u.email_confirmed_at
from public.offline_admission_applications a
join auth.users u on u.id = a.student_user_id
where u.email_confirmed_at is null;

-- ============================================================
-- 2. H1 interim — attempt log + lockout for lookup RPCs
-- ============================================================
-- Global per-mobile failure counter: after 10 failed lookups for
-- the same mobile within 1 hour, lookups for that mobile return
-- 'locked' for 1 hour. Successful lookups clear the counter.
-- (The durable fix remains moving these behind an Edge Function
-- with IP+mobile limits and Turnstile; this closes the
-- unthrottled brute-force today.)
create table if not exists public.lookup_attempts (
  id bigint generated always as identity primary key,
  mobile_digits text not null,
  rpc_name text not null,
  success boolean not null,
  attempted_at timestamptz not null default now()
);
create index if not exists lookup_attempts_mobile_idx
  on public.lookup_attempts (mobile_digits, attempted_at desc);
alter table public.lookup_attempts enable row level security;
-- No policies: only SECURITY DEFINER functions touch this table.

create or replace function public.lookup_guard(p_mobile text, p_rpc text)
returns boolean  -- true = allowed to proceed
language plpgsql
security definer
set search_path = public
as $$
declare
  v_digits text := regexp_replace(coalesce(p_mobile, ''), '\D', '', 'g');
  v_fails int;
begin
  select count(*) into v_fails
  from public.lookup_attempts
  where mobile_digits = v_digits
    and success = false
    and attempted_at > now() - interval '1 hour';
  return v_fails < 10;
end;
$$;

create or replace function public.lookup_record(p_mobile text, p_rpc text, p_success boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_digits text := regexp_replace(coalesce(p_mobile, ''), '\D', '', 'g');
begin
  insert into public.lookup_attempts (mobile_digits, rpc_name, success)
  values (v_digits, p_rpc, p_success);
  if p_success then
    delete from public.lookup_attempts
    where mobile_digits = v_digits and success = false;
  end if;
  -- housekeeping: drop rows older than 7 days
  delete from public.lookup_attempts where attempted_at < now() - interval '7 days';
end;
$$;

revoke all on function public.lookup_guard(text, text) from public, anon, authenticated;
revoke all on function public.lookup_record(text, text, boolean) from public, anon, authenticated;

-- Wrap lookup_offline_admission with the guard. Body mirrors the
-- 2026-12-11 fixed version exactly, plus guard + recording.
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
  if not public.lookup_guard(p_mobile, 'lookup_offline_admission') then
    return jsonb_build_object('found', false, 'locked', true);
  end if;
  select * into v_row
  from public.offline_admission_applications
  where public.normalize_bd_mobile(mobile) = v_mobile
    and regexp_replace(btrim(coalesce(dob_words, '')), '[\s,।]+', '', 'g') = v_dob
  order by case status when 'approved' then 0 when 'sent_back' then 1 else 2 end,
           submitted_at desc
  limit 1;
  if not found then
    perform public.lookup_record(p_mobile, 'lookup_offline_admission', false);
    return jsonb_build_object('found', false);
  end if;
  perform public.lookup_record(p_mobile, 'lookup_offline_admission', true);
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

-- NOTE: apply the same guard/record wrap to
-- get_offline_application_for_edit, resubmit_offline_application,
-- and the online-admission lookup pair in their defining files
-- (supabase-admission-send-back.sql / supabase-offline-*.sql)
-- before running this section — their bodies differ; do not
-- replace them blindly. This file guards the main lookup today.

-- ============================================================
-- 3. M4 — card/certificate lookup RPCs: Edge Function only
-- ============================================================
-- The website no longer calls these from the browser (client
-- fallback removed 2026-12-17). The certificate-download Edge
-- Function uses the service role, which bypasses grants.
revoke execute on function public.lookup_certificate(text, text) from public, anon, authenticated;
revoke execute on function public.lookup_id_card(text, text) from public, anon, authenticated;
revoke execute on function public.lookup_registration_card(text, text) from public, anon, authenticated;

-- ============================================================
-- 4. M1 — pricing-OFF branches fail closed on a missing row
-- ============================================================
-- Rebuild the three pricing-off SELECT policies so "OFF" means:
-- the pricing_system_enabled row EXISTS and its value is not an
-- ON value. A missing/unreadable row now closes paid content.
do $$
declare
  v_off text := $off$exists (
      select 1 from public.app_config
      where key = 'pricing_system_enabled'
        and lower(trim(value)) not in ('true', '1', 'on', 'yes')
    )$off$;
begin
  if to_regclass('public.scripts') is not null then
    execute 'drop policy if exists "Paid plan can view scripts" on public.scripts';
    execute format($p$
      create policy "Paid plan can view scripts"
        on public.scripts for select using (
          %s
          or (is_free and exists (select 1 from public.profiles where id = auth.uid() and plan_active))
          or (auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com'
          or exists (
            select 1 from public.profiles
            where id = auth.uid()
              and plan is not null and plan <> 'Free' and plan_active
              and (plan_expires_at is null or plan_expires_at > now())
          )
        )$p$, v_off);
  end if;

  if to_regclass('public.master_prompt_pdfs') is not null then
    execute 'drop policy if exists "Owner and active plan users can view master prompt PDFs" on public.master_prompt_pdfs';
    execute format($p$
      create policy "Owner and active plan users can view master prompt PDFs"
        on public.master_prompt_pdfs for select using (
          %s
          or (auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com'
          or exists (
            select 1 from public.profiles
            where id = auth.uid() and plan_active
          )
        )$p$, v_off);
  end if;

  if to_regclass('public.niche_pdfs') is not null then
    execute 'drop policy if exists "Owner and active plan users can view niche PDFs" on public.niche_pdfs';
    execute format($p$
      create policy "Owner and active plan users can view niche PDFs"
        on public.niche_pdfs for select using (
          %s
          or (auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com'
          or exists (
            select 1 from public.profiles
            where id = auth.uid() and plan_active
          )
        )$p$, v_off);
  end if;
end
$$;

-- ============================================================
-- 5. M6 — notifications: users may only flip read flags
-- ============================================================
-- Column-level UPDATE: authenticated users can update ONLY
-- is_read / read_at on their own rows (policy still scopes rows).
-- Adjust column names if the live table differs (see section 0
-- style check: \d public.notifications).
revoke update on public.notifications from authenticated;
grant update (is_read, read_at) on public.notifications to authenticated;

-- Notification links must stay same-site or https (no javascript:).
alter table public.notifications
  drop constraint if exists notifications_link_scheme_check;
alter table public.notifications
  add constraint notifications_link_scheme_check
  check (link is null or link like '/%' or link like 'https://%');

-- ============================================================
-- 6. L7 — student_photos public view
-- ============================================================
create or replace view public.student_photos_public as
select
  id,
  image_data,
  image_path,
  case when show_name then name else null end as name,
  batch,
  created_at
from public.student_photos
where show_photo = true;

grant select on public.student_photos_public to anon, authenticated;

-- Base table: public reads stop; owner keeps full access via the
-- existing owner policy. (Site code must read the view — shipped
-- with the matching code change; run SQL + code together.)
drop policy if exists "Anyone can view student photos" on public.student_photos;
revoke select on public.student_photos from anon;

-- ============================================================
-- 7. H3 — blog_posts: owner-only writes + public view
-- ============================================================
-- Run section 0 first and compare. The statements below set the
-- intended end state regardless of current drift.
alter table public.blog_posts enable row level security;

drop policy if exists "Anyone can view blog posts" on public.blog_posts;
drop policy if exists "Anyone can view visible blog posts" on public.blog_posts;
drop policy if exists "Public can view published blog posts" on public.blog_posts;
create policy "Public can view published blog posts"
  on public.blog_posts for select
  using (hidden = false and coalesce(override_hidden, false) = false);

drop policy if exists "Owner can insert blog posts" on public.blog_posts;
create policy "Owner can insert blog posts"
  on public.blog_posts for insert
  with check ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com');

drop policy if exists "Owner can update blog posts" on public.blog_posts;
create policy "Owner can update blog posts"
  on public.blog_posts for update
  using ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com')
  with check ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com');

drop policy if exists "Owner can delete blog posts" on public.blog_posts;
create policy "Owner can delete blog posts"
  on public.blog_posts for delete
  using ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com');

-- Owner also needs SELECT of hidden rows in Admin (the public
-- policy above hides them from everyone, owner included, unless
-- this owner SELECT policy exists — policies are OR-ed).
drop policy if exists "Owner can view all blog posts" on public.blog_posts;
create policy "Owner can view all blog posts"
  on public.blog_posts for select
  using ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com');

grant select on public.blog_posts to anon, authenticated;
grant insert, update, delete on public.blog_posts to authenticated;
revoke truncate, references, trigger on public.blog_posts from anon, authenticated;
