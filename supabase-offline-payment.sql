-- Offline admission payment (owner, voice call 2026-12-09 ~19:03):
-- the payment box on the /offline-admission form — the student
-- clicks the box, chooses bKash or Cash; bKash shows the receiving
-- number + the amount + sender-mobile + TrxID fields, Cash shows
-- only the amount. The number + amount are controlled by the owner
-- from the Admin panel (Offline Admission section), stored in
-- public.app_config, so he changes them with no code change.
--
-- PART 1 — payment columns on the application table, so the
-- student's payment choice travels to the admin panel with the
-- application. payment_method: 'bkash' or 'cash'. payment_mobile +
-- payment_trxid are set only for bKash (NULL for Cash).
-- PART 2 — payment settings in app_config (bKash receiving number
-- + amount in taka, digits only). Default amount 10000 = ৳10,000,
-- the admission-confirmation amount (fee term, 3-page-2.pdf:
-- ৳20,000 one-time or ৳10,000 to confirm + remaining ৳10,000
-- within 15 days of course start).
--
-- NO new policy or grant is needed:
--  * the form's existing INSERT policy on
--    offline_admission_applications covers the new columns
--    (RLS policies are table-level; column grants follow the
--    table grant);
--  * app_config reads: the live "Anyone can view public app
--    config" policy already lets everyone (anon included) read
--    every key except the three secret keys;
--  * app_config writes: the live "Owner can update app config"
--    policy already lets the owner update any key.
-- Both parts are idempotent (IF NOT EXISTS / ON CONFLICT DO
-- NOTHING), so re-running is safe. Run this BEFORE the new form
-- goes live — until it runs, the form's insert names columns
-- that do not exist yet and submissions fail.
alter table public.offline_admission_applications
  add column if not exists payment_method text,
  add column if not exists payment_mobile text,
  add column if not exists payment_trxid text,
  add column if not exists payment_amount integer;

insert into public.app_config (key, value) values
  ('offline_bkash_number', '01778742446'),
  ('offline_payment_amount', '10000')
on conflict (key) do nothing;
