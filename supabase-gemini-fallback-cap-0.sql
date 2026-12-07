-- Team IT Creator Studio — Gemini fallback CAP 0 (disable, do not delete)
-- Gate 2, CH-56 (admin-key fallback removal, 5-step migration Step 1).
-- Prepared 2026-12-07. NOT RUN — this VM has no Supabase CLI and no
-- access token, so this file must be run in the Supabase dashboard
-- (SQL Editor, project team-it-creator-studio, ref
-- zytrenbezdmaexwvnnzp) by the owner or an agent with dashboard
-- access. Do NOT run it from any other route.
--
-- WHAT THIS DOES (Step 1 of the migration — disable, do not delete):
--   Sets app_config gemini_fallback_monthly_cap from '500' to '0'.
--   The gemini-fallback Edge Function's own fail-closed switch is
--   cap 0 = off: with the cap at 0 the deployed function cannot
--   spend anything even though it is still deployed (CH-58 deletes
--   it only later, under separate approval A8, after one release at
--   cap 0 proves clean). The client call was already removed in
--   CH-54, so nothing calls the function any more either.
--
-- ROLLBACK (if the owner changes his mind): run the same statement
-- with '500' instead of '0' — cap 0 → 500 restores the old behaviour.
--   insert into public.app_config (key, value)
--     values ('gemini_fallback_monthly_cap', '500')
--     on conflict (key) do update set value = excluded.value;
--
-- VERIFY AFTER RUNNING (queries at the bottom of this file):
--   1. The cap reads '0'.
--   2. The fallback usage count for the current month stays at its
--      pre-removal value (last known: 1, from the 2026-12-03 proof
--      test) — it must NOT grow after the release.
--   3. A contributor whose own key fails sees the new honest error
--      ("Your own key failed: … Add or fix your key in API Key
--      Settings — no other key is available."), never the admin key.
--
-- THIS FILE DOES NOT: delete the gemini_fallback_usage table, delete
-- the cap row, delete the Edge Function, or touch gemini_api_key.
-- Those need separate owner approval (CH-58 / A8).

-- Step 1: cap 0. UPSERT so the disable holds even if the seed row
-- was never created (missing row = no cap = the function must not
-- be assumed off).
insert into public.app_config (key, value)
  values ('gemini_fallback_monthly_cap', '0')
  on conflict (key) do update set value = excluded.value;

-- Verification 1: the cap must read '0'.
select key, value as cap_value
  from public.app_config
  where key = 'gemini_fallback_monthly_cap';

-- Verification 2: fallback usage this month — record the count now
-- (baseline) and confirm it does NOT grow after the release.
-- Last known baseline: 1 (2026-12-03 proof test).
select count(*) as fallback_calls_this_month
  from public.gemini_fallback_usage
  where created_at >= date_trunc('month', now());

-- Verification 3: the admin key row itself is untouched.
select key, (length(value) > 0) as key_still_saved
  from public.app_config
  where key = 'gemini_api_key';
