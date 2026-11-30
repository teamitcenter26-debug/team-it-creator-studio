# Deploy the Referral System — Team IT Creator Studio

Phase 7 (security review, 2026-11-30). The referral / Free Plan / commission /
withdrawal code is built and `npm run build` passes (32/32 static pages), but
**the database part has never been run** — until the SQL below is executed, the
live site shows honest empty states and no referral feature works end to end.

## 0. What changed in Phase 7 (security fixes — in this file set)

`supabase-referrals.sql` only; no feature behaviour changed.

1. **`apply_referral_code()` now checks `auth.uid() = p_referee_id`.**
   Before, any signed-in user could call the SECURITY DEFINER function with
   *another* user's id and attach themselves as that user's referrer,
   diverting that user's future commission. The signup flow calls it with
   the new user's own session, so legitimate signups are unaffected.
2. **Added `grant update on public.referral_commissions to authenticated`.**
   The grant was missing, so the admin Mark Paid commission flip failed with
   "permission denied" even for the owner: the withdrawal was marked paid
   while its commissions stayed `available`, so the paid amount popped back
   into the available balance and could be withdrawn a second time. RLS
   ("Owner can update commissions") still gates the grant to the owner only.

Do not run an older copy of `supabase-referrals.sql` — run the file as it is
in the repo now, with the two fixes above.

## 1. Push the code first (if not already live)

- The referral code must be deployed to Vercel (the live site already serves
  the pages; confirm the deployed commit includes Phases 1–6 plus the Phase 7
  SQL fixes). No new environment variable is needed (see §3).
- Note: the working copy this review ran on had the Phase 1–6 files as
  uncommitted changes and no git remote configured — verify the remote repo
  (`teamitcenter26-debug/team-it-creator-studio`) actually contains them
  before relying on the live deploy.

## 2. Run the SQL (Supabase Dashboard — needs a browser task)

1. Open the Supabase Dashboard for project `zytrenbezdmaexwvnnzp`.
2. Left menu → **SQL Editor** → **New query**.
3. Paste the **whole** `supabase-referrals.sql` file (693 lines, project root).
4. Click **Run**. Expect success, no errors.
5. **Re-running is safe / idempotent**: every object uses
   `if not exists` / `create or replace` / `drop policy if exists`, the
   backfill only touches profiles with `referral_code is null`, and the
   `app_config` seed uses `on conflict do nothing`. Re-run the whole file
   after any future edit — do not run fragments.
6. If the SQL Editor reports an error, stop: do not run the rest by hand.
   Copy the exact error message and fix the file first.

## 3. Vercel env vars — none new

Already set (required, unchanged by this build):

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`

No new env var is needed for the referral system. No service-role key is
used anywhere in the repo and none must be added. Verify in Vercel →
Project → Settings → Environment Variables that both vars exist for
Production; if either is missing, add it and redeploy.

## 4. Verify after the SQL run (Supabase Dashboard → Table Editor / SQL Editor)

Run these checks in the SQL Editor (as the project owner):

```sql
-- Tables exist
select table_name from information_schema.tables
where table_schema = 'public'
and table_name in ('referral_attributions','referral_commissions',
  'commission_ledger','withdrawal_requests','user_daily_usage',
  'referral_clicks','app_config','audit_logs');
-- expect 8 rows

-- Every existing profile got a code; codes are unique, CON100001…
select count(*) as profiles, count(referral_code) as with_code,
       count(distinct referral_code) as distinct_codes
from public.profiles;
-- expect with_code = profiles and distinct_codes = with_code

-- Triggers present on payments (commission crediting)
select trigger_name from information_schema.triggers
where event_object_table = 'payments';
-- expect payments_credit_referral_commission
--     and payments_insert_credit_referral_commission
--     (plus profiles_assign_referral_code on profiles)

-- Config seeded
select key, value from public.app_config
order by key;
-- expect commission_rate_percent=20, free_daily_metadata_limit=10,
--     min_withdrawal_bdt=500

-- The Phase 7 grant is present (owner flip must not get "permission denied")
select grantee, privilege_type from information_schema.role_table_grants
where table_name = 'referral_commissions' and grantee = 'authenticated';
-- expect SELECT and UPDATE
```

Then in the app, as the owner (`teamitcenter26@gmail.com`): open
`/admin`, `/admin/referrals`, `/admin/withdrawals` — the yellow
"tables are not set up yet" notes must be gone. As a test contributor:
open `/dashboard` — "My Referral Link" must show a `CON…` code, not the
"database update" note.

## 5. End-to-end browser test script (owner runs this, in a browser)

Use two test accounts (A = referrer, B = referee) plus the owner account.
Do not use real money beyond a small test payment you are willing to refund.

1. **Links are unique**: sign up A and 9 other test contributors; each
   `/dashboard` must show a different `CON…` code and link. Copy button
   must copy the full `https://team-it-creator-studio.vercel.app/?ref=CON…`
   link (paste it somewhere to check).
2. **Referral signup**: open A's link in a fresh browser/profile, sign up B.
   B's dashboard → referral code field is not B's own code. In Supabase,
   `referral_attributions` must have one row (referrer A, referee B,
   status `active`) and B's profile `referred_by` = A.
3. **Self-referral blocked**: try signing up with your own code (or call the
   flow with your own link) — the account is still created, but no
   attribution row is created and the note says you cannot use your own code.
4. **First payment → ৳200**: B submits a ৳1,000 paid-plan payment (`/pay`),
   owner approves it in `/admin/payments`. A commission row must appear:
   referrer A, `amount_bdt` 200, `rate_percent` 20, status `available`;
   a `commission_ledger` credit row must exist; the attribution flips to
   `used`. A's dashboard Available Balance must show ৳200.
5. **Second purchase / renewal → ৳0**: B pays again (any plan/amount),
   owner approves. No new commission row for B may appear (one live
   commission per referee). No other contributor's balance may change.
6. **Duplicate approval → no duplicate**: approve the same payment again
   (if the UI allows) — still exactly one commission row for that payment.
7. **Withdrawal limits**: as A, request ৳499 → rejected by the form
   ("minimum withdrawal is ৳500"). This needs A to hold ≥ ৳500 first:
   refer two more ৳1,000 payers (or one ৳2,500+ payer) so A's available
   balance is ≥ ৳500, then request ≥ ৳500 → one `pending` row.
8. **Admin approve → Paid with TrxID**: owner approves in
   `/admin/withdrawals`, pays the bKash manually, enters the real TrxID,
   clicks Mark Paid. The request must become `paid` with the TrxID and
   `paid_at` set; A's available balance must drop by the withdrawn amount
   (commissions flipped to `paid`); the Mark Paid button must disappear.
9. **Paid money cannot be withdrawn again**: A's available balance after
   step 8 must not include the paid amount; a second withdrawal of the
   same money must be refused ("more than your available balance").
10. **Free plan daily limit**: as a Free-plan user, generate metadata 10
    times (each success counts 1; the dashboard strip shows `n / 10`).
    The 11th generation the same day must be refused with the limit
    message. CSV export must still work. Next day (Asia/Dhaka date) the
    count resets to 0.
11. **Privacy**: log in as A — A must see only A's commissions, withdrawals
    and bKash number. Log in as B — B must see none of A's rows and no
    other user's email anywhere (referees show only as "Customer").
12. **Mobile + desktop**: repeat steps 1, 4 and 10 on a phone-sized viewport
    and on desktop; layout must stay readable with no forced horizontal
    scrolling.

## 6. Payment config — still missing, by design

- **No payment gateway and no webhook exist.** Payment is manual bKash
  with admin approval (`/pay` → `/admin/payments` Approve). Commission
  follows that manual approval via the DB trigger. Never describe it as
  automatic or webhook-verified.
- **No bKash Payout API is integrated.** Withdrawals are paid by the owner
  manually in the bKash app; the TrxID is typed into the admin page.
  Do not claim automatic bKash payout.

## 7. What remains open (Phase 7 findings — not fixed here)

- **Mark Paid flip can over-flip (correctness).** Commissions are flipped
  whole-row, oldest first, until the covered sum reaches the withdrawal
  amount — so it can flip *more* than was paid (e.g. one ৳2,000 commission,
  withdraw ৳500 → the whole ৳2,000 is marked paid; the user loses ৳1,500
  of available balance). It can never flip a commission twice (each flip
  is guarded by `status = 'available'`) and it never under-flips into a
  double-withdrawal, but the overshoot is real. Proper fix needs a
  design decision (split the last commission row, or a ledger debit
  instead of flipping rows) — do not "fix" it by flipping less, that
  would reopen double-withdrawal.
- **Daily limit is client-enforced only, not backend-enforced.** Any
  signed-in user can reset their own `user_daily_usage` row directly
  through PostgREST (RLS allows own-row update), and two tabs can race
  the read-then-write increment. Honest users are gated correctly;
  a determined user can bypass the 10/day limit. Proper fix: a
  SECURITY DEFINER increment/check RPC. Also **no rate limiting exists
  anywhere** in the app (no middleware, no API routes); the only guards
  are client-side (one click recorded per code per day per browser,
  disabled double-submit button, fresh balance re-read before insert).
- **Click counts will read 0 (functional bug).** `recordReferralClick`
  resolves the referrer by selecting `profiles` by `referral_code`, but
  RLS only lets a user read their own profile row (and anon has no
  select grant at all), so the lookup almost always returns nothing and
  clicks are stored with `referrer_id = NULL`. Fix: a SECURITY DEFINER
  code→id resolver RPC. Until then, "Total Referral Clicks" stays 0.
- **Pre-existing, out of scope: users can edit their own `plan` /
  `plan_active`.** The `profiles` RLS update policy (`auth.uid() = id`)
  has no column restriction and the role has a table-wide UPDATE grant,
  so any signed-in user can set their own row to an active paid plan
  via a direct PostgREST call, bypassing payment. Needs an owner
  decision (e.g. a trigger that rejects plan changes from non-owners);
  not changed in Phase 7 because a wrong guard would break the payment
  approval flow, which updates plans through the same client.
- **Minor**: dashboard plan strip hardcodes "/ 10" while the limit is
  config-driven; the ReferralSection display balance is computed from
  the latest 20 rows only (submit-time check reads all rows, so the
  guard is correct, the display can understate past 20 rows); the
  signup referral pre-check always reports "code not found" under RLS
  (the RPC result overwrites the note on success); `referral_clicks`
  accepts inserts from anyone (`with check (true)`, click inflation
  possible — documented in the SQL); audit rows can be inserted by any
  user about themselves (pollution only, no leak).
- **Not yet proven by a live click**: every DB-backed test case in §5
  (the SQL has never been run), mobile rendering, and the release
  deploy of the Phase 7 SQL fixes. Nothing in §5 may be marked PASS
  until it is actually exercised in a browser against the live DB.
