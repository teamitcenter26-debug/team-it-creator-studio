-- Creator Studio show/hide switch (owner, voice call 2026-12-12 ~12:41)
-- PREPARED ONLY — do not run without the owner's explicit approval.
-- Run once in the Supabase Dashboard: SQL Editor -> New query -> paste -> Run.
--
-- Owner's order: "Team IT Creator Studio সম্পূর্ণ অ্যাডমিন প্যানেলে হাইড
-- এবং ওপেন করার ব্যবস্থা করে দাও" — one Admin switch (Overview tab)
-- hides the ENTIRE Team IT Creator Studio from customers and opens
-- it again later. Institute side (admissions, paid classes,
-- certificate, notice board) and the Creator Blog are untouched.
-- Independent of the pricing toggle.
--
-- This file does two things, both idempotent:
--   1. Seeds the app_config switch row, default OPEN ('true').
--      The code already defaults OPEN when the row is missing, so
--      the Studio stays visible exactly as now even before this
--      runs; the seed only makes the Admin toggle able to save.
--      No INSERT policy exists for signed-in users by design, so
--      this seed is needed once. Writes use the live "Owner can
--      update app config" policy.
--   2. Adds a small extra public-read policy for the toggle keys.
--      WHY: app_config public reads are an ALLOWLIST since the
--      2026-12-11 security fixes ("Anyone can view public app
--      config", 31 keys), and none of the newer toggle keys are in
--      it — creator_studio_enabled (this switch),
--      pricing_system_enabled (2026-12-12 pricing toggle) and
--      admission_banner_enabled / admission_banner_image_path
--      (2026-12-12 admission banner). Without a public read, the
--      site code sees no row and falls back to each toggle's
--      default (Studio OPEN, pricing OFF, banner ON), so flipping
--      those switches in Admin would silently do nothing for
--      visitors. This policy is ADDITIVE (permissive policies OR
--      together): it does not touch the existing allowlist, the
--      owner-all policy, or any secret key. These four keys hold
--      only on/off flags and a public banner image path — safe to
--      read publicly.

-- 1. Seed the switch, default OPEN. Never overwrites an existing value.
insert into public.app_config (key, value) values
  ('creator_studio_enabled', 'true')
on conflict (key) do nothing;

-- 2. Public read for the toggle keys (additive; see header note).
drop policy if exists "Anyone can view toggle app config" on public.app_config;
create policy "Anyone can view toggle app config"
  on public.app_config for select
  using (key in (
    'creator_studio_enabled',
    'pricing_system_enabled',
    'admission_banner_enabled',
    'admission_banner_image_path'
  ));

-- Verification (read-only): the switch row and the policies.
select key, value, updated_at
from public.app_config
where key in (
  'creator_studio_enabled',
  'pricing_system_enabled',
  'admission_banner_enabled',
  'admission_banner_image_path'
)
order by key;

select policyname, cmd, qual
from pg_policies
where schemaname = 'public'
  and tablename = 'app_config'
order by policyname;
