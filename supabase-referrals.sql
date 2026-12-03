-- Team IT Creator Studio — referrals / commissions / withdrawals (Phase 4 step 1: DB foundation)
-- Run this once in the Supabase Dashboard: SQL Editor → New query → paste → Run.
-- Creates the Free-Plan referral system: referral codes + attributions,
-- 20% commission on the referee's FIRST approved bKash payment only,
-- a commission ledger, withdrawal requests, daily metadata usage,
-- referral clicks, app config and audit logs.
--
-- HOW COMMISSION IS CREDITED (no client code involved):
-- A SECURITY DEFINER trigger on public.payments fires when a payment's
-- status changes to 'approved' (first time only). It reads the rate from
-- app_config, inserts ONE referral_commissions row (status 'available')
-- plus a commission_ledger credit row. It is idempotent: a second
-- approval / duplicate trigger firing creates nothing extra, and it
-- never fires for pending / rejected payments. The manual bKash flow
-- (/pay -> /admin/payments Approve) is unchanged; the trigger only
-- ADDS the commission rows beside the existing two client updates.
--
-- REFERRAL CODE SCHEME: 'CON' + a zero-padded sequence number
-- (CON100001, CON100002, ...). nextval() is atomic, so two concurrent
-- signups can never receive the same number; the UNIQUE index on
-- profiles.referral_code is the final guard. Codes are assigned by a
-- BEFORE INSERT trigger when referral_code is NULL, and existing
-- profiles are backfilled by the UPDATE at the bottom of section 1.
--
-- SELF-REFERRAL IS BLOCKED AT THE DB LEVEL: profiles has
-- CHECK (referred_by IS NULL OR referred_by <> id), attributions has
-- CHECK (referrer_id <> referee_id), and apply_referral_code() rejects
-- a referee using their own code.
--
-- WRITES THAT USERS MUST NOT DO THEMSELVES: referral_attributions,
-- referral_commissions and commission_ledger have NO INSERT policy for
-- the authenticated role — rows are written only by SECURITY DEFINER
-- functions / triggers (which run as the table owner and bypass RLS).
-- The anon/authenticated roles are granted only the privileges the
-- policies allow. RLS policies alone are not enough: without the
-- GRANTs at the bottom, PostgREST returns "permission denied".
--
-- NOTE: this file only creates DB objects. It must be run in the
-- Supabase SQL Editor (no API route / service-role key exists in the
-- repo yet). Login / dashboard / ToolGate / referral UI changes are
-- later phases and are NOT part of this file.
--
-- PHASE 6 ADDITION: profiles.referral_suspended (section 1) + the
-- suspended-referrer guard in credit_referral_commission() (section
-- 9). Re-run the WHOLE file in the SQL Editor to pick it up: the
-- Phase 6 admin pages degrade gracefully until then, but suspend
-- cannot work and the trigger cannot skip suspended referrers.

-- =====================================================================
-- 0. Owner helper (same address used by supabase-payments.sql /
--    supabase-admin.sql). Used inside RLS policies via auth.jwt().
-- =====================================================================
-- Owner email: teamitcenter26@gmail.com

-- =====================================================================
-- 1. profiles additions: referral_code, referred_by, bkash_number, email
-- =====================================================================
alter table public.profiles
  add column if not exists referral_code text;

alter table public.profiles
  add column if not exists referred_by uuid references public.profiles (id) on delete set null;

alter table public.profiles
  add column if not exists bkash_number text;

alter table public.profiles
  add column if not exists email text;

-- Phase 6 (admin referral management): the owner can suspend a
-- user's referral benefits. Suspended referrers earn no new
-- commission (the trigger in section 9 skips them) and their
-- referral link is hidden on their dashboard. The column defaults
-- to false; existing users are unaffected.
alter table public.profiles
  add column if not exists referral_suspended boolean not null default false;

-- One code per user, enforced even for codes set manually later.
create unique index if not exists profiles_referral_code_unique
  on public.profiles (referral_code) where referral_code is not null;

-- Self-referral can never be stored, whatever the client sends.
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'profiles_no_self_referral'
  ) then
    alter table public.profiles
      add constraint profiles_no_self_referral
      check (referred_by is null or referred_by <> id);
  end if;
end $$;

-- Referral-code generator: 'CON' + zero-padded sequence (CON100001, ...).
create sequence if not exists public.referral_code_seq start with 100001;

create or replace function public.generate_referral_code()
returns text
language sql
stable
as $$
  select 'CON' || lpad(nextval('public.referral_code_seq')::text, 6, '0');
$$;

-- Auto-assign a code on profile insert when none was supplied.
-- (Runs for signups too: handle_new_user() inserts the profile row,
-- so every new contributor gets a code automatically.)
create or replace function public.assign_referral_code()
returns trigger
language plpgsql
as $$
begin
  if new.referral_code is null then
    new.referral_code := public.generate_referral_code();
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_assign_referral_code on public.profiles;
create trigger profiles_assign_referral_code
  before insert on public.profiles
  for each row execute function public.assign_referral_code();

-- Backfill codes for profiles created before this migration.
update public.profiles
  set referral_code = public.generate_referral_code()
  where referral_code is null;

-- =====================================================================
-- 2. referral_attributions — who referred whom (one referrer per customer)
-- =====================================================================
create table if not exists public.referral_attributions (
  id uuid primary key default gen_random_uuid(),
  referrer_id uuid not null references public.profiles (id) on delete cascade,
  referee_id uuid not null references public.profiles (id) on delete cascade,
  referral_code text,
  clicked_at timestamptz,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '30 days'),
  status text not null default 'active'
    check (status in ('active', 'used', 'expired', 'revoked')),
  constraint referral_attributions_no_self_referral check (referrer_id <> referee_id)
);

-- One referrer per customer, enforced at the DB level.
create unique index if not exists referral_attributions_referee_unique
  on public.referral_attributions (referee_id);

create index if not exists referral_attributions_referrer_idx
  on public.referral_attributions (referrer_id);

alter table public.referral_attributions enable row level security;

drop policy if exists "Users can view own attributions" on public.referral_attributions;
create policy "Users can view own attributions"
  on public.referral_attributions for select
  using (auth.uid() = referrer_id or auth.uid() = referee_id);

drop policy if exists "Owner can view all attributions" on public.referral_attributions;
create policy "Owner can view all attributions"
  on public.referral_attributions for select
  using ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com');

-- NOTE: no INSERT / UPDATE / DELETE policy for authenticated users.
-- Attribution rows are written only by the SECURITY DEFINER function
-- apply_referral_code() below (signup time) and by the commission
-- trigger (status -> 'used'). A contributor can never insert an
-- attribution naming themselves as referrer.

-- =====================================================================
-- 3. referral_commissions — one commission per approved payment
-- =====================================================================
create table if not exists public.referral_commissions (
  id uuid primary key default gen_random_uuid(),
  referrer_id uuid not null references public.profiles (id) on delete cascade,
  referee_id uuid not null references public.profiles (id) on delete cascade,
  payment_id uuid not null unique references public.payments (id) on delete cascade,
  amount_bdt integer not null check (amount_bdt > 0),
  rate_percent integer not null default 20 check (rate_percent >= 0 and rate_percent <= 100),
  status text not null default 'available'
    check (status in ('pending', 'payable', 'available', 'paid', 'reversed')),
  created_at timestamptz not null default now()
);

-- One commission row per payment (unique payment_id above) AND one
-- live commission per referee: a second approved payment from the same
-- referee can never create a second live commission row.
create unique index if not exists referral_commissions_one_live_per_referee
  on public.referral_commissions (referee_id) where status <> 'reversed';

create index if not exists referral_commissions_referrer_idx
  on public.referral_commissions (referrer_id);

alter table public.referral_commissions enable row level security;

drop policy if exists "Referrers can view own commissions" on public.referral_commissions;
create policy "Referrers can view own commissions"
  on public.referral_commissions for select using (auth.uid() = referrer_id);

drop policy if exists "Owner can view all commissions" on public.referral_commissions;
create policy "Owner can view all commissions"
  on public.referral_commissions for select
  using ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com');

drop policy if exists "Owner can update commissions" on public.referral_commissions;
create policy "Owner can update commissions"
  on public.referral_commissions for update
  using ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com');

-- NOTE: no INSERT policy for authenticated users. Commission rows are
-- written only by the SECURITY DEFINER trigger on payments (section 9).

-- =====================================================================
-- 4. commission_ledger — running balance per referrer
-- =====================================================================
create table if not exists public.commission_ledger (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  commission_id uuid references public.referral_commissions (id) on delete set null,
  type text not null check (type in ('credit', 'debit', 'reversal')),
  amount_bdt integer not null,
  balance_after_bdt integer not null,
  note text,
  created_at timestamptz not null default now()
);

create index if not exists commission_ledger_user_idx
  on public.commission_ledger (user_id, created_at desc);

alter table public.commission_ledger enable row level security;

drop policy if exists "Users can view own ledger" on public.commission_ledger;
create policy "Users can view own ledger"
  on public.commission_ledger for select using (auth.uid() = user_id);

drop policy if exists "Owner can view all ledger rows" on public.commission_ledger;
create policy "Owner can view all ledger rows"
  on public.commission_ledger for select
  using ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com');

-- NOTE: no INSERT / UPDATE / DELETE policy for authenticated users.
-- Ledger rows are written only by the SECURITY DEFINER commission
-- trigger and the SECURITY DEFINER reverse function (section 9).

-- =====================================================================
-- 5. withdrawal_requests — bKash payout requests (manual, like payments)
-- =====================================================================
create table if not exists public.withdrawal_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  amount_bdt integer not null check (amount_bdt > 0),
  bkash_number text not null,
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected', 'paid')),
  admin_trx_id text,
  requested_at timestamptz not null default now(),
  decided_at timestamptz,
  paid_at timestamptz,
  admin_note text
);

create index if not exists withdrawal_requests_user_idx
  on public.withdrawal_requests (user_id, requested_at desc);

create index if not exists withdrawal_requests_status_idx
  on public.withdrawal_requests (status, requested_at desc);

alter table public.withdrawal_requests enable row level security;

drop policy if exists "Users can insert own withdrawal request" on public.withdrawal_requests;
create policy "Users can insert own withdrawal request"
  on public.withdrawal_requests for insert with check (auth.uid() = user_id);

drop policy if exists "Users can view own withdrawal requests" on public.withdrawal_requests;
create policy "Users can view own withdrawal requests"
  on public.withdrawal_requests for select using (auth.uid() = user_id);

drop policy if exists "Owner can view all withdrawal requests" on public.withdrawal_requests;
create policy "Owner can view all withdrawal requests"
  on public.withdrawal_requests for select
  using ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com');

drop policy if exists "Owner can update withdrawal requests" on public.withdrawal_requests;
create policy "Owner can update withdrawal requests"
  on public.withdrawal_requests for update
  using ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com');

-- NOTE: users cannot update or delete their own requests (no policy),
-- so a pending request cannot be edited into a paid one by its owner.

-- =====================================================================
-- 6. user_daily_usage — Free-plan daily metadata-generation counter
--    (Phase 5 will pre-check / increment this from the client; the
--    (user_id, day) primary key makes a double increment for one day
--    impossible to store as two rows.)
-- =====================================================================
create table if not exists public.user_daily_usage (
  user_id uuid not null references public.profiles (id) on delete cascade,
  day date not null default current_date,
  generations integer not null default 0 check (generations >= 0),
  primary key (user_id, day)
);

alter table public.user_daily_usage enable row level security;

drop policy if exists "Users can view own daily usage" on public.user_daily_usage;
create policy "Users can view own daily usage"
  on public.user_daily_usage for select using (auth.uid() = user_id);

-- N3 fix (2026-12-02, supabase-quota-enforcement.sql): the direct
-- INSERT / UPDATE policies are GONE on purpose. The counter is written
-- only by the SECURITY DEFINER RPCs check_quota / record_quota_use
-- (atomic +1, refused at the limit, never resettable by the user).
-- Do NOT re-add an insert/update policy here.
drop policy if exists "Users can insert own daily usage" on public.user_daily_usage;
drop policy if exists "Users can update own daily usage" on public.user_daily_usage;

drop policy if exists "Owner can view all daily usage" on public.user_daily_usage;
create policy "Owner can view all daily usage"
  on public.user_daily_usage for select
  using ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com');

-- =====================================================================
-- 7. referral_clicks — "Total Referral Clicks" counter
--    Stores a SHA-256-style hash of the visitor IP, NEVER the raw IP.
--    (The caller must hash the IP before inserting; the column holds
--    text so any hex digest fits. No raw IPs are stored anywhere.)
-- =====================================================================
create table if not exists public.referral_clicks (
  id uuid primary key default gen_random_uuid(),
  referral_code text not null,
  referrer_id uuid references public.profiles (id) on delete set null,
  ip_hash text,
  user_agent text,
  clicked_at timestamptz not null default now()
);

create index if not exists referral_clicks_referrer_idx
  on public.referral_clicks (referrer_id, clicked_at desc);

create index if not exists referral_clicks_code_idx
  on public.referral_clicks (referral_code, clicked_at desc);

alter table public.referral_clicks enable row level security;

-- Referrers see clicks on their own code; the owner sees all.
drop policy if exists "Referrers can view own clicks" on public.referral_clicks;
create policy "Referrers can view own clicks"
  on public.referral_clicks for select using (auth.uid() = referrer_id);

drop policy if exists "Owner can view all clicks" on public.referral_clicks;
create policy "Owner can view all clicks"
  on public.referral_clicks for select
  using ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com');

-- Clicks come from anonymous visitors on a public referral link, so
-- anyone (anon or signed in) may record one. Only the hashed IP and
-- user agent are stored — no account, no raw IP. A later phase may
-- move this behind an edge function with rate limiting if abused.
drop policy if exists "Anyone can record a referral click" on public.referral_clicks;
create policy "Anyone can record a referral click"
  on public.referral_clicks for insert with check (true);

-- =====================================================================
-- 8. app_config + audit_logs
-- =====================================================================
create table if not exists public.app_config (
  key text primary key,
  value text not null,
  updated_at timestamptz not null default now()
);

alter table public.app_config enable row level security;

-- Public config reads (e.g. the Free daily limit) must work for
-- signed-out visitors too, so anon can SELECT — EXCEPT the secret
-- keys (N2 fix, 2026-12-02, supabase-tracker-keys-lockdown.sql; admin
-- Gemini key added 2026-12-03, supabase-admin-gemini-key.sql):
-- adobe_api_key / shutterstock_api_token / gemini_api_key are
-- readable ONLY by the owner; everyone else reads every other key.
-- The tracker searches run through the tracker-search Edge Function,
-- which reads the keys with the service-role key and never sends them
-- to a browser.
drop policy if exists "Anyone can view app config" on public.app_config;
create policy "Anyone can view public app config"
  on public.app_config for select
  using (key not in ('adobe_api_key', 'shutterstock_api_token', 'gemini_api_key'));

drop policy if exists "Owner can view tracker keys" on public.app_config;
create policy "Owner can view tracker keys"
  on public.app_config for select
  using (
    key in ('adobe_api_key', 'shutterstock_api_token', 'gemini_api_key')
    and (auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com'
  );

drop policy if exists "Owner can update app config" on public.app_config;
create policy "Owner can update app config"
  on public.app_config for update
  using ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com');

-- NOTE: no INSERT / DELETE policy for authenticated users; only the
-- owner (via SQL Editor / a later admin UI) manages config rows.

insert into public.app_config (key, value) values
  ('commission_rate_percent', '20'),
  ('min_withdrawal_bdt', '500'),
  ('free_daily_metadata_limit', '10')
on conflict (key) do nothing;

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users (id) on delete set null,
  actor_email text,
  action text not null,
  entity_type text,
  entity_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists audit_logs_created_idx
  on public.audit_logs (created_at desc);

create index if not exists audit_logs_actor_idx
  on public.audit_logs (actor_id, created_at desc);

alter table public.audit_logs enable row level security;

drop policy if exists "Owner can view all audit logs" on public.audit_logs;
create policy "Owner can view all audit logs"
  on public.audit_logs for select
  using ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com');

-- Anyone signed in may write a log row about their OWN action only
-- (actor_id must be their own id). The owner is the only reader, so a
-- forged row can only pollute the owner's own view, never leak data.
-- A later phase should move audit writes server-side.
drop policy if exists "Users can insert own audit log" on public.audit_logs;
create policy "Users can insert own audit log"
  on public.audit_logs for insert with check (auth.uid() = actor_id);

-- =====================================================================
-- 9. Referral application + commission trigger (SECURITY DEFINER)
-- =====================================================================

-- Apply a referral code at signup time. This is the ONLY write path
-- for referral_attributions: the client calls
--   select public.apply_referral_code('<new user id>', '<code>')
-- (e.g. right after signUp) and never inserts into the table itself.
-- Returns 'ok' | 'invalid_code' | 'self_referral' | 'already_referred'.
create or replace function public.apply_referral_code(
  p_referee_id uuid,
  p_referral_code text
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_referrer_id uuid;
  v_code text := upper(btrim(coalesce(p_referral_code, '')));
begin
  if v_code = '' then
    return 'invalid_code';
  end if;

  -- SECURITY (Phase 7 fix): only the referee themselves may apply a
  -- code to their own account. Without this check any signed-in user
  -- could call this SECURITY DEFINER function with ANOTHER user's id
  -- as p_referee_id and attach themselves as that user's referrer,
  -- diverting that user's future commission to themselves. The signup
  -- flow always calls it with the new user's own session, so
  -- auth.uid() = p_referee_id there. A call with no session cannot
  -- reach this function at all (EXECUTE is granted to authenticated
  -- only), so this check breaks no legitimate call.
  if auth.uid() is distinct from p_referee_id then
    return 'invalid_code';
  end if;

  select id into v_referrer_id
    from public.profiles
    where referral_code = v_code;

  if v_referrer_id is null then
    return 'invalid_code';
  end if;

  if v_referrer_id = p_referee_id then
    return 'self_referral';
  end if;

  if exists (select 1 from public.referral_attributions where referee_id = p_referee_id) then
    return 'already_referred';
  end if;

  if exists (select 1 from public.profiles where id = p_referee_id and referred_by is not null) then
    return 'already_referred';
  end if;

  insert into public.referral_attributions
    (referrer_id, referee_id, referral_code, clicked_at, expires_at, status)
  values
    (v_referrer_id, p_referee_id, v_code, now(), now() + interval '30 days', 'active');

  update public.profiles
    set referred_by = v_referrer_id
    where id = p_referee_id;

  return 'ok';
end;
$$;

-- Credit the referral commission when a payment is approved.
-- Fires on payments INSERT ... status='approved' and on UPDATE OF
-- status -> 'approved'. Idempotent: if a commission row already
-- exists for the payment, or the attribution is not active / has
-- expired, nothing is written. Never fires for pending / rejected.
-- Amount = floor(amount_bdt * rate / 100); rate comes from
-- app_config.commission_rate_percent (default 20). The referrer's
-- ledger balance is updated under an advisory lock so concurrent
-- approvals for the same referrer cannot compute the same balance.
create or replace function public.credit_referral_commission()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_referrer_id uuid;
  v_rate integer := 20;
  v_cfg text;
  v_amount integer;
  v_balance integer;
  v_commission_id uuid;
begin
  if tg_op = 'UPDATE' then
    if new.status <> 'approved' or old.status is not distinct from 'approved' then
      return new;
    end if;
  elsif tg_op = 'INSERT' then
    if new.status <> 'approved' then
      return new;
    end if;
  end if;

  -- Idempotency guard 1: one commission per payment, ever.
  if exists (select 1 from public.referral_commissions where payment_id = new.id) then
    return new;
  end if;

  -- Only an active, unexpired attribution earns a commission.
  select referrer_id into v_referrer_id
    from public.referral_attributions
    where referee_id = new.user_id
      and status = 'active'
      and (expires_at is null or expires_at > now())
    order by created_at desc
    limit 1;

  if v_referrer_id is null then
    return new;
  end if;

  -- Phase 6: a suspended referrer earns no new commission. (The
  -- column only exists once this file — with the Phase 6 addition —
  -- has been run; until then the trigger below cannot reference it,
  -- so re-run the whole file in the SQL Editor.)
  if exists (select 1 from public.profiles where id = v_referrer_id and referral_suspended) then
    return new;
  end if;

  select value into v_cfg from public.app_config where key = 'commission_rate_percent';
  if v_cfg is not null and v_cfg ~ '^[0-9]+$' then
    v_rate := v_cfg::integer;
  end if;
  if v_rate < 0 then v_rate := 0; end if;
  if v_rate > 100 then v_rate := 100; end if;

  v_amount := (new.amount_bdt * v_rate) / 100;
  if v_amount <= 0 then
    return new;
  end if;

  -- Serialize per referrer so the running balance cannot race.
  perform pg_advisory_xact_lock(hashtext(v_referrer_id::text));

  -- Idempotency guard 2 (re-checked under the lock).
  if exists (select 1 from public.referral_commissions where payment_id = new.id) then
    return new;
  end if;

  insert into public.referral_commissions
    (referrer_id, referee_id, payment_id, amount_bdt, rate_percent, status)
  values
    (v_referrer_id, new.user_id, new.id, v_amount, v_rate, 'available')
  returning id into v_commission_id;

  select balance_after_bdt into v_balance
    from public.commission_ledger
    where user_id = v_referrer_id
    order by created_at desc, id desc
    limit 1;
  v_balance := coalesce(v_balance, 0) + v_amount;

  insert into public.commission_ledger
    (user_id, commission_id, type, amount_bdt, balance_after_bdt, note)
  values
    (v_referrer_id, v_commission_id, 'credit', v_amount, v_balance,
     'Referral commission for payment ' || new.id::text);

  -- The attribution is spent: this referee can never earn a second
  -- commission (the partial unique index in section 3 is the backstop).
  update public.referral_attributions
    set status = 'used'
    where referee_id = new.user_id
      and referrer_id = v_referrer_id
      and status = 'active';

  return new;
end;
$$;

drop trigger if exists payments_credit_referral_commission on public.payments;
create trigger payments_credit_referral_commission
  after update of status on public.payments
  for each row
  when (new.status = 'approved' and old.status is distinct from 'approved')
  execute function public.credit_referral_commission();

drop trigger if exists payments_insert_credit_referral_commission on public.payments;
create trigger payments_insert_credit_referral_commission
  after insert on public.payments
  for each row
  when (new.status = 'approved')
  execute function public.credit_referral_commission();

-- Reverse a commission (owner only, e.g. on refund). Callable as
--   select public.reverse_referral_commission('<payment id>', 'refund');
-- Sets the commission to 'reversed' and writes a ledger debit so the
-- referrer's balance drops by the same amount. Returns false when
-- there is no live commission for that payment.
create or replace function public.reverse_referral_commission(
  p_payment_id uuid,
  p_reason text default null
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_comm record;
  v_balance integer;
begin
  if (auth.jwt() ->> 'email') is distinct from 'teamitcenter26@gmail.com' then
    raise exception 'only the owner can reverse a commission';
  end if;

  select * into v_comm
    from public.referral_commissions
    where payment_id = p_payment_id
      and status <> 'reversed';

  if not found then
    return false;
  end if;

  perform pg_advisory_xact_lock(hashtext(v_comm.referrer_id::text));

  update public.referral_commissions
    set status = 'reversed'
    where id = v_comm.id;

  select balance_after_bdt into v_balance
    from public.commission_ledger
    where user_id = v_comm.referrer_id
    order by created_at desc, id desc
    limit 1;
  v_balance := coalesce(v_balance, 0) - v_comm.amount_bdt;

  insert into public.commission_ledger
    (user_id, commission_id, type, amount_bdt, balance_after_bdt, note)
  values
    (v_comm.referrer_id, v_comm.id, 'reversal', -v_comm.amount_bdt, v_balance,
     coalesce(p_reason, 'Commission reversed for payment ' || p_payment_id::text));

  return true;
end;
$$;

-- =====================================================================
-- 10. GRANTS (required — RLS policies alone are not enough; without
--     these PostgREST returns "permission denied" for the tables.)
-- =====================================================================
-- profiles columns need no new grant (existing grants cover the table).
grant select on public.referral_attributions to authenticated;
grant select on public.referral_commissions to authenticated;
-- SECURITY (Phase 7 fix): the owner-only UPDATE grant on
-- referral_commissions was missing, so the Mark Paid commission flip
-- (admin/withdrawals flipCommissionsToPaid) failed with "permission
-- denied" even for the owner — the withdrawal was marked paid while
-- its commissions stayed 'available', so the paid amount popped back
-- into the user's available balance and could be withdrawn a second
-- time. The RLS policy "Owner can update commissions" still gates
-- this grant: only the owner email can actually update a row.
grant update on public.referral_commissions to authenticated;
grant select on public.commission_ledger to authenticated;
grant select, insert on public.withdrawal_requests to authenticated;
grant update on public.withdrawal_requests to authenticated;
grant select on public.user_daily_usage to authenticated;
grant select, insert on public.referral_clicks to anon, authenticated;
grant select on public.app_config to anon, authenticated;
grant update on public.app_config to authenticated;
grant select, insert on public.audit_logs to authenticated;

-- RPC entry points (the trigger itself needs no grant; it fires as owner).
grant execute on function public.apply_referral_code(uuid, text) to authenticated;
grant execute on function public.reverse_referral_commission(uuid, text) to authenticated;
grant execute on function public.generate_referral_code() to authenticated;

comment on table public.referral_attributions is 'Referral links: one referrer per referee; expires 30 days after signup.';
comment on table public.referral_commissions is 'One 20% commission per referee, credited by trigger when their first payment is approved.';
comment on table public.commission_ledger is 'Running commission balance per referrer (credit on approval, reversal on refund).';
comment on table public.withdrawal_requests is 'Manual bKash commission payout requests, decided by the owner.';
comment on table public.user_daily_usage is 'Free-plan daily metadata-generation counter, keyed by (user_id, day).';
comment on table public.referral_clicks is 'Referral-link clicks. Stores only a hash of the visitor IP, never the raw IP.';
comment on table public.app_config is 'Public config: commission_rate_percent, min_withdrawal_bdt, free_daily_metadata_limit.';
comment on table public.audit_logs is 'Owner-visible audit trail of admin/user actions.';
