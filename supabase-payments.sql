-- ⚠️ DO NOT RE-RUN (security audit 2026-12-11): re-running restores table-level UPDATE on profiles (line ~57) — any signed-in user could set their own paid plan again (F4 hole).
-- Kept as history only. Current fixes: supabase-security-fixes-2026-12-11.sql

-- Team IT Creator Studio — payments table (Phase 3 step 2: manual bKash payment)
-- Run this once in the Supabase Dashboard: SQL Editor → New query → paste → Run.
-- Stores contributor bKash payment submissions. The owner reviews them on
-- /admin/payments and approves → the contributor's profile gets
-- plan_active = true and plan = the purchased plan.
-- NOTE: the last policy below lets ONLY the owner update other users'
-- profile rows (approval needs this). Contributors can still only
-- update their own profile row, as before.

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  email text,
  plan text not null,
  amount_bdt integer not null,
  sender_bkash_number text not null,
  trx_id text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now()
);

alter table public.payments enable row level security;

-- N1 FIX 2026-12-02 (owner-approved): a contributor could insert a payment
-- row with status='approved' and the INSERT trigger credited referral
-- commission instantly, before any owner review. Inserts are now forced
-- to 'pending' — commission credits only when the owner updates the row
-- to 'approved' (payments_credit_referral_commission UPDATE trigger).
-- The real client (/pay) already inserts status='pending', so nothing
-- legitimate changes.
drop policy if exists "Users can insert own payment" on public.payments;
create policy "Users can insert own payment"
  on public.payments for insert with check (auth.uid() = user_id and status = 'pending');

drop policy if exists "Users can view own payments" on public.payments;
create policy "Users can view own payments"
  on public.payments for select using (auth.uid() = user_id);

drop policy if exists "Owner can view all payments" on public.payments;
create policy "Owner can view all payments"
  on public.payments for select using ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com');

drop policy if exists "Owner can update payments" on public.payments;
create policy "Owner can update payments"
  on public.payments for update using ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com');

-- Owner can update any contributor profile (approval sets plan + plan_active).
drop policy if exists "Owner can update any profile" on public.profiles;
create policy "Owner can update any profile"
  on public.profiles for update using ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com');

-- GRANTS (required — without these, PostgREST returns "permission denied
-- for table profiles/payments" for every signed-in user, so login, the
-- dashboard plan gate, the admin page and the desktop app can never read
-- a profile even after the owner approves a payment. RLS policies alone
-- are not enough: the authenticated role also needs table privileges.)
grant select, insert, update on public.profiles to authenticated;
grant select, insert, update, delete on public.payments to authenticated;
