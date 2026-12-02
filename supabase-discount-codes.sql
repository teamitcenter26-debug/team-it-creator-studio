-- Team IT Creator Studio — 50% student discount codes
-- Owner request, 2026-11-30 (voice call ~16:40): SEPARATE code per
-- Team IT Centre student (not one shared code). The owner creates the
-- codes in the admin panel; each code = 50% off ONE paid-plan
-- purchase, single use — once used, it cannot be used again.
--
-- Run this in the Supabase SQL Editor for project
-- team-it-creator-studio (ref zytrenbezdmaexwvnnzp). It only ADDS a
-- table, a column and two functions; it changes no existing data.
--
-- How it is used:
--   * /admin (owner only): create a code (typed or generated), list
--     codes with status (unused / used + used-by), deactivate a code.
--   * /pricing: a visitor enters a code; it is checked with the
--     validate_discount_code RPC and, when valid, paid-plan prices
--     are shown halved and Buy links carry ?code=.
--   * /pay: reads ?code=, validates with the same RPC, shows the
--     halved bKash amount, claims the code with redeem_discount_code
--     (atomic — a second claim of the same code fails), then records
--     the payment with discount_code + the halved amount_bdt.
--   * /admin/payments shows the code used on each payment.
--
-- SECURITY: codes must never leak to the client. There is NO
-- readable policy on discount_codes for anon/authenticated users —
-- only the owner (email teamitcenter26@gmail.com) can read, insert,
-- update or delete rows. Everyone else validates a code ONLY through
-- the SECURITY DEFINER RPCs below, which return nothing but
-- valid + discount_percent (validate) and true/false (redeem).
-- The RPCs never reveal why a code is invalid (used, inactive or
-- nonexistent all look the same), so codes cannot be enumerated.

-- =====================================================================
-- discount_codes — one row per student code
-- =====================================================================
create table if not exists public.discount_codes (
  id uuid not null default gen_random_uuid() primary key,
  code text not null,
  discount_percent integer not null default 50 check (discount_percent > 0 and discount_percent < 100),
  active boolean not null default true,
  used_by uuid references public.profiles (id) on delete set null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

-- Codes are unique ignoring case (the admin panel uppercases codes
-- on entry, and the RPCs compare with upper()).
create unique index if not exists discount_codes_code_upper_key
  on public.discount_codes (upper(code));

alter table public.discount_codes enable row level security;

drop policy if exists "Owner can view discount codes" on public.discount_codes;
create policy "Owner can view discount codes"
  on public.discount_codes for select
  using ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com');

drop policy if exists "Owner can create discount codes" on public.discount_codes;
create policy "Owner can create discount codes"
  on public.discount_codes for insert
  with check ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com');

drop policy if exists "Owner can update discount codes" on public.discount_codes;
create policy "Owner can update discount codes"
  on public.discount_codes for update
  using ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com');

drop policy if exists "Owner can delete discount codes" on public.discount_codes;
create policy "Owner can delete discount codes"
  on public.discount_codes for delete
  using ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com');

-- =====================================================================
-- payments.discount_code — the code used on a payment (nullable)
-- =====================================================================
alter table public.payments
  add column if not exists discount_code text;

-- =====================================================================
-- validate_discount_code — is this code usable right now?
-- Returns exactly one row: valid + discount_percent (0 when invalid).
-- SECURITY DEFINER: runs as postgres, bypasses RLS, and reveals
-- nothing about the code list — an invalid code never says why.
-- =====================================================================
create or replace function public.validate_discount_code(p_code text)
returns table(valid boolean, discount_percent integer)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_percent integer;
begin
  select dc.discount_percent into v_percent
  from public.discount_codes dc
  where upper(dc.code) = upper(trim(p_code))
    and dc.active = true
    and dc.used_by is null;
  if v_percent is null then
    return query select false, 0;
  else
    return query select true, v_percent;
  end if;
end;
$$;

-- =====================================================================
-- redeem_discount_code — atomically claim a code for one user.
-- Returns true only when THIS call claimed the code (it was active
-- and unused); false when it was already used, inactive or missing.
-- The single UPDATE ... WHERE used_by IS NULL is the whole claim —
-- two simultaneous claims cannot both succeed.
--
-- OPTION B FIX (live 2026-12-02; written back into this file
-- 2026-12-02 so re-running this file can never reopen the hole —
-- N4): only the signed-in student themself can redeem a code, and
-- only for their own account. An anonymous caller cannot burn a
-- code, and a signed-in user cannot burn a code for somebody
-- else's id. The anon EXECUTE grant below is revoked for the same
-- reason; authenticated keeps it (the /pay page calls this as the
-- signed-in buyer).
-- =====================================================================
create or replace function public.redeem_discount_code(p_code text, p_user_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_claimed boolean := false;
begin
  if auth.uid() is null then
    return false;
  end if;
  if auth.uid() <> p_user_id then
    return false;
  end if;
  update public.discount_codes
  set used_by = p_user_id, used_at = now()
  where upper(code) = upper(trim(p_code))
    and active = true
    and used_by is null
  returning true into v_claimed;
  return coalesce(v_claimed, false);
end;
$$;

grant execute on function public.validate_discount_code(text) to anon, authenticated;
-- Option B (N4): redeem is authenticated-only — anon cannot burn codes.
revoke execute on function public.redeem_discount_code(text, uuid) from anon;
grant execute on function public.redeem_discount_code(text, uuid) to authenticated;
