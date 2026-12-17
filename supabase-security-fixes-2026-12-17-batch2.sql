-- Team IT Creator Studio — Security fixes batch 2, 2026-12-17
-- Owner order 2026-12-17: "বাকিগুলো কিছু থাকবে না" — close the
-- remaining audit gaps. Run in Supabase SQL Editor top to bottom.
-- Section 0 is read-only diagnostics (run first, keep output).
--
-- Contents:
--   0. Diagnostics: duplicate TrxIDs, money-table shapes.
--   1. M2: plan_prices + payments amount derived in DB
--      (client amount ignored; discount only for a code this
--      user actually redeemed).
--   2. M2: class_payments amount = paid_classes.price_bdt.
--   3. M2: TrxID uniqueness per money table + cross-table
--      replay block.
--   4. M3: request_withdrawal RPC with DB balance check;
--      direct INSERT revoked (site calls the RPC).
--   5. M5+H1: resubmit RPCs get the insert-policy caps/format
--      checks; lookup guard+record wraps for get-for-edit,
--      resubmit and online lookup RPCs.

-- ============================================================
-- 0. DIAGNOSTICS (read-only)
-- ============================================================
select 'payments' as tbl, upper(trim(trx_id)) as trx, count(*) from public.payments group by 2 having count(*) > 1
union all
select 'class_payments', upper(trim(trx_id)), count(*) from public.class_payments group by 2 having count(*) > 1
union all
select 'admission_applications', upper(trim(trx_id)), count(*) from public.admission_applications where coalesce(trim(trx_id),'') <> '' group by 2 having count(*) > 1
union all
select 'offline_admission_applications', upper(trim(payment_trxid)), count(*) from public.offline_admission_applications where coalesce(trim(payment_trxid),'') <> '' group by 2 having count(*) > 1;

select column_name, data_type from information_schema.columns
where table_schema = 'public' and table_name = 'class_payments' order by ordinal_position;

-- ============================================================
-- 1. M2 — payments amount is derived in the database
-- ============================================================
create table if not exists public.plan_prices (
  plan_name text primary key,
  price_bdt integer not null check (price_bdt > 0)
);
alter table public.plan_prices enable row level security;
drop policy if exists "Anyone can view plan prices" on public.plan_prices;
create policy "Anyone can view plan prices" on public.plan_prices for select using (true);
grant select on public.plan_prices to anon, authenticated;

insert into public.plan_prices (plan_name, price_bdt) values
  ('1 Month', 199),
  ('6 Months', 999)
on conflict (plan_name) do update set price_bdt = excluded.price_bdt;

create or replace function public.enforce_payment_amount()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_price integer;
  v_percent integer := 0;
begin
  select price_bdt into v_price from public.plan_prices
  where lower(plan_name) = lower(trim(new.plan));
  if v_price is null then
    raise exception 'Unknown plan: %', new.plan;
  end if;
  if new.discount_code is not null and trim(new.discount_code) <> '' then
    select discount_percent into v_percent from public.discount_codes
    where upper(code) = upper(trim(new.discount_code))
      and used_by = new.user_id;
    if v_percent is null then
      raise exception 'Discount code was not redeemed by this user';
    end if;
  end if;
  new.amount_bdt := round(v_price * (100 - v_percent) / 100.0)::integer;
  if new.amount_bdt <= 0 then
    raise exception 'Invalid computed amount';
  end if;
  return new;
end;
$$;

drop trigger if exists payments_enforce_amount on public.payments;
create trigger payments_enforce_amount
  before insert or update of plan, amount_bdt, discount_code
  on public.payments
  for each row execute function public.enforce_payment_amount();

-- ============================================================
-- 2. M2 — class_payments amount = the class price
-- ============================================================
create or replace function public.enforce_class_payment_amount()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_price integer;
begin
  select price_bdt into v_price from public.paid_classes where id = new.class_id;
  if v_price is null then
    raise exception 'Unknown class';
  end if;
  new.amount_bdt := v_price;
  return new;
end;
$$;

drop trigger if exists class_payments_enforce_amount on public.class_payments;
create trigger class_payments_enforce_amount
  before insert or update of class_id, amount_bdt
  on public.class_payments
  for each row execute function public.enforce_class_payment_amount();

-- ============================================================
-- 3. M2 — TrxID uniqueness + cross-table replay block
-- ============================================================
-- Per-table partial unique indexes (skip a table if section 0
-- showed existing duplicates — resolve those rows first).
create unique index if not exists payments_trx_unique
  on public.payments (upper(trim(trx_id)))
  where coalesce(trim(trx_id), '') <> '';
create unique index if not exists class_payments_trx_unique
  on public.class_payments (upper(trim(trx_id)))
  where coalesce(trim(trx_id), '') <> '';
create unique index if not exists admission_applications_trx_unique
  on public.admission_applications (upper(trim(trx_id)))
  where coalesce(trim(trx_id), '') <> '';
create unique index if not exists offline_applications_trx_unique
  on public.offline_admission_applications (upper(trim(payment_trxid)))
  where coalesce(trim(payment_trxid), '') <> '';

create or replace function public.block_trxid_replay()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_trx text;
  v_self text := tg_table_name;
  v_found int := 0;
begin
  if v_self = 'offline_admission_applications' then
    v_trx := upper(trim(coalesce(new.payment_trxid, '')));
  else
    v_trx := upper(trim(coalesce(new.trx_id, '')));
  end if;
  if v_trx = '' then return new; end if;

  if v_self <> 'payments' then
    select count(*) into v_found from public.payments where upper(trim(trx_id)) = v_trx;
    if v_found > 0 then raise exception 'This transaction ID was already used'; end if;
  end if;
  if v_self <> 'class_payments' then
    select count(*) into v_found from public.class_payments where upper(trim(trx_id)) = v_trx;
    if v_found > 0 then raise exception 'This transaction ID was already used'; end if;
  end if;
  if v_self <> 'admission_applications' then
    select count(*) into v_found from public.admission_applications where upper(trim(coalesce(trx_id,''))) = v_trx;
    if v_found > 0 then raise exception 'This transaction ID was already used'; end if;
  end if;
  if v_self <> 'offline_admission_applications' then
    select count(*) into v_found from public.offline_admission_applications where upper(trim(coalesce(payment_trxid,''))) = v_trx;
    if v_found > 0 then raise exception 'This transaction ID was already used'; end if;
  end if;
  return new;
end;
$$;

drop trigger if exists payments_block_trx_replay on public.payments;
create trigger payments_block_trx_replay before insert or update of trx_id on public.payments
  for each row execute function public.block_trxid_replay();
drop trigger if exists class_payments_block_trx_replay on public.class_payments;
create trigger class_payments_block_trx_replay before insert or update of trx_id on public.class_payments
  for each row execute function public.block_trxid_replay();
drop trigger if exists admission_block_trx_replay on public.admission_applications;
create trigger admission_block_trx_replay before insert or update of trx_id on public.admission_applications
  for each row execute function public.block_trxid_replay();
drop trigger if exists offline_block_trx_replay on public.offline_admission_applications;
create trigger offline_block_trx_replay before insert or update of payment_trxid on public.offline_admission_applications
  for each row execute function public.block_trxid_replay();

-- ============================================================
-- 4. M3 — withdrawal requests go through a balance-checking RPC
-- ============================================================
create or replace function public.request_withdrawal(p_amount_bdt integer, p_bkash_number text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_available integer;
  v_locked integer;
  v_balance integer;
  v_id uuid;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'reason', 'not_signed_in');
  end if;
  if p_amount_bdt is null or p_amount_bdt < 500 then
    return jsonb_build_object('ok', false, 'reason', 'below_minimum');
  end if;
  if coalesce(btrim(p_bkash_number), '') !~ '^01[3-9][0-9]{8}$' then
    return jsonb_build_object('ok', false, 'reason', 'invalid_bkash');
  end if;

  perform pg_advisory_xact_lock(hashtext('withdrawal:' || v_uid::text));

  select coalesce(sum(amount_bdt), 0) into v_available
  from public.referral_commissions
  where referrer_id = v_uid and status = 'available';
  select coalesce(sum(amount_bdt), 0) into v_locked
  from public.withdrawal_requests
  where user_id = v_uid and status in ('pending', 'approved');
  v_balance := greatest(0, v_available - v_locked);

  if p_amount_bdt > v_balance then
    return jsonb_build_object('ok', false, 'reason', 'insufficient_balance', 'balance', v_balance);
  end if;

  insert into public.withdrawal_requests (user_id, amount_bdt, bkash_number, status)
  values (v_uid, p_amount_bdt, btrim(p_bkash_number), 'pending')
  returning id into v_id;

  return jsonb_build_object('ok', true, 'id', v_id, 'balance', v_balance - p_amount_bdt);
end;
$$;

revoke all on function public.request_withdrawal(integer, text) from public;
grant execute on function public.request_withdrawal(integer, text) to authenticated;

-- Direct inserts stop here; the RPC is the only way in.
drop policy if exists "Users can insert own withdrawal request" on public.withdrawal_requests;
revoke insert on public.withdrawal_requests from authenticated;

-- ============================================================
-- 5. M5 + H1 — resubmit caps and lookup guard wraps
-- ============================================================
-- get_offline_application_for_edit: guard + record (body as
-- 2026-12-11 send-back version).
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
  if not public.lookup_guard(p_mobile, 'get_offline_application_for_edit') then
    return jsonb_build_object('found', false, 'locked', true);
  end if;
  select * into v_row
  from public.offline_admission_applications
  where public.normalize_bd_mobile(mobile) = v_mobile
    and regexp_replace(btrim(coalesce(dob_words, '')), '[\s,।]+', '', 'g') = v_dob
    and status = 'sent_back'
  order by submitted_at desc
  limit 1;
  if not found then
    perform public.lookup_record(p_mobile, 'get_offline_application_for_edit', false);
    return jsonb_build_object('found', false);
  end if;
  perform public.lookup_record(p_mobile, 'get_offline_application_for_edit', true);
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

-- resubmit_offline_application: guard + insert-policy caps.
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
  if not public.lookup_guard(p_mobile, 'resubmit_offline_application') then
    return jsonb_build_object('ok', false, 'reason', 'locked');
  end if;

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

  -- M5 caps: mirror the INSERT policy exactly.
  if char_length(p_fields ->> 'name') > 200
     or char_length(p_fields ->> 'father_name') > 200
     or char_length(p_fields ->> 'mother_name') > 200
     or char_length(p_fields ->> 'mobile') > 30
     or char_length(coalesce(p_fields ->> 'email', '')) > 200
     or char_length(coalesce(p_fields ->> 'address', '')) > 1000
     or char_length(coalesce(p_fields ->> 'education', '')) > 500
     or char_length(coalesce(p_fields ->> 'dob_words', '')) > 200
     or char_length(p_fields ->> 'photo_data') > 3000000
     or (p_fields ->> 'photo_data') !~ '^data:image/(jpeg|png|webp);base64,'
     or char_length(p_fields ->> 'signature_data') > 1500000
     or (p_fields ->> 'signature_data') !~ '^data:image/(jpeg|png|webp);base64,'
     or char_length(coalesce(p_fields ->> 'guardian_signature_data', '')) > 1500000
     or (coalesce(p_fields ->> 'guardian_signature_data', '') <> ''
         and (p_fields ->> 'guardian_signature_data') !~ '^data:image/(jpeg|png|webp);base64,')
     or char_length(coalesce(p_fields ->> 'payment_trxid', '')) > 100
     or char_length(coalesce(p_fields ->> 'payment_mobile', '')) > 30 then
    return jsonb_build_object('ok', false, 'reason', 'invalid_fields');
  end if;

  select id into v_id
  from public.offline_admission_applications
  where public.normalize_bd_mobile(mobile) = v_mobile
    and regexp_replace(btrim(coalesce(dob_words, '')), '[\s,।]+', '', 'g') = v_dob
    and status = 'sent_back'
  order by submitted_at desc
  limit 1;
  if v_id is null then
    perform public.lookup_record(p_mobile, 'resubmit_offline_application', false);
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
    perform public.lookup_record(p_mobile, 'resubmit_offline_application', false);
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;
  perform public.lookup_record(p_mobile, 'resubmit_offline_application', true);
  return jsonb_build_object('ok', true);
end;
$$;

-- lookup_online_admission: guard + record.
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
  if not public.lookup_guard(p_mobile, 'lookup_online_admission') then
    return jsonb_build_object('found', false, 'locked', true);
  end if;
  select * into v_row
  from public.admission_applications
  where public.normalize_bd_mobile(mobile) = v_mobile
    and lower(trim(coalesce(email, ''))) = lower(trim(coalesce(p_email, '')))
    and trim(coalesce(p_email, '')) <> ''
  order by case status when 'approved' then 0 when 'sent_back' then 1 else 2 end,
           submitted_at desc
  limit 1;
  if not found then
    perform public.lookup_record(p_mobile, 'lookup_online_admission', false);
    return jsonb_build_object('found', false);
  end if;
  perform public.lookup_record(p_mobile, 'lookup_online_admission', true);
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

-- get_online_application_for_edit: guard + record.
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
  if not public.lookup_guard(p_mobile, 'get_online_application_for_edit') then
    return jsonb_build_object('found', false, 'locked', true);
  end if;
  select * into v_row
  from public.admission_applications
  where public.normalize_bd_mobile(mobile) = v_mobile
    and lower(trim(coalesce(email, ''))) = lower(trim(coalesce(p_email, '')))
    and trim(coalesce(p_email, '')) <> ''
    and status = 'sent_back'
  order by submitted_at desc
  limit 1;
  if not found then
    perform public.lookup_record(p_mobile, 'get_online_application_for_edit', false);
    return jsonb_build_object('found', false);
  end if;
  perform public.lookup_record(p_mobile, 'get_online_application_for_edit', true);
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

-- resubmit_online_application: guard + caps.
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
  if not public.lookup_guard(p_mobile, 'resubmit_online_application') then
    return jsonb_build_object('ok', false, 'reason', 'locked');
  end if;

  if coalesce(btrim(p_fields ->> 'name'), '') = ''
     or coalesce(btrim(p_fields ->> 'mobile'), '') = ''
     or coalesce(btrim(p_fields ->> 'district'), '') = ''
     or coalesce(btrim(p_fields ->> 'device'), '') = ''
     or coalesce(btrim(p_fields ->> 'sender_number'), '') = ''
     or coalesce(btrim(p_fields ->> 'trx_id'), '') = '' then
    return jsonb_build_object('ok', false, 'reason', 'incomplete');
  end if;

  if char_length(p_fields ->> 'name') > 200
     or char_length(p_fields ->> 'mobile') > 30
     or char_length(p_fields ->> 'district') > 200
     or char_length(p_fields ->> 'device') > 200
     or char_length(p_fields ->> 'sender_number') > 30
     or char_length(p_fields ->> 'trx_id') > 100 then
    return jsonb_build_object('ok', false, 'reason', 'invalid_fields');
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
    perform public.lookup_record(p_mobile, 'resubmit_online_application', false);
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
    perform public.lookup_record(p_mobile, 'resubmit_online_application', false);
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;
  perform public.lookup_record(p_mobile, 'resubmit_online_application', true);
  return jsonb_build_object('ok', true);
end;
$$;

-- Grants unchanged (students are not signed in).
revoke all on function public.get_offline_application_for_edit(text, text) from public;
revoke all on function public.resubmit_offline_application(text, text, jsonb) from public;
revoke all on function public.lookup_online_admission(text, text) from public;
revoke all on function public.get_online_application_for_edit(text, text) from public;
revoke all on function public.resubmit_online_application(text, text, jsonb) from public;
grant execute on function public.get_offline_application_for_edit(text, text) to anon, authenticated;
grant execute on function public.resubmit_offline_application(text, text, jsonb) to anon, authenticated;
grant execute on function public.lookup_online_admission(text, text) to anon, authenticated;
grant execute on function public.get_online_application_for_edit(text, text) to anon, authenticated;
grant execute on function public.resubmit_online_application(text, text, jsonb) to anon, authenticated;

-- ============================================================
-- Verification
-- ============================================================
select tgname, tgrelid::regclass as tbl from pg_trigger
where tgname like '%enforce_amount' or tgname like '%block_trx_replay'
order by tbl, tgname;
select proname, has_function_privilege('authenticated', oid, 'EXECUTE') as auth_can_execute
from pg_proc where pronamespace = 'public'::regnamespace and proname = 'request_withdrawal';
select has_table_privilege('authenticated', 'public.withdrawal_requests', 'INSERT') as direct_insert_allowed;
