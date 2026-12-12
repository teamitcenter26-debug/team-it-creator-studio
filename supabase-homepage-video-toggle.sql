-- Homepage video show/hide switch
-- (owner, voice call 2026-12-12 ~14:04)
-- PREPARED ONLY — do not run without the owner's explicit approval.
-- Run once in the Supabase Dashboard: SQL Editor -> New query -> paste -> Run.
--
-- Owner's order: "আমাদের এডমিন প্যানেল থেকে হোম পেজ এর ভিডিওটা
-- একটা অপশন রাখবা যাতে আমি ইচ্ছে করলে দেখাতে পারি আবার যাতে
-- ইচ্ছে করলে না দেখাতে পারি" — an Admin option (Homepage Video
-- tab) to show the homepage video when he wishes and hide it
-- when he does not. Hiding removes the whole video block from
-- the homepage; nothing is deleted — the custom upload (or the
-- bundled default) shows again when he turns it back on. The
-- homepage is ISR 60, so a flip appears within about a minute.
--
-- This file does two things, both idempotent:
--   1. Seeds the switch row, default SHOW ('true'). The code
--      already defaults to SHOW when the row is missing, so
--      the homepage is unchanged even before this runs; the
--      seed only makes the Admin switch able to save. No
--      INSERT policy exists for signed-in users by design, so
--      this seed is needed once. Writes use the live "Owner
--      can update app config" policy.
--   2. Recreates the "Anyone can view toggle app config"
--      public-read policy with homepage_video_enabled ADDED
--      (the existing 15 keys from
--      supabase-studio-section-toggles.sql stay). WHY:
--      app_config public reads are an ALLOWLIST since the
--      2026-12-11 security fixes; without a public read the
--      homepage code sees no row and falls back to SHOW, so
--      hiding the video in Admin would silently do nothing
--      for visitors. The policy stays ADDITIVE (permissive
--      policies OR together): it does not touch the existing
--      allowlist, the owner-all policy, or any secret key.
--      These keys hold only on/off flags (and a public banner
--      image path) — safe to read publicly.

-- 1. Seed the switch, default SHOW. Never overwrites an
--    existing value.
insert into public.app_config (key, value) values
  ('homepage_video_enabled', 'true')
on conflict (key) do nothing;

-- 2. Public read for ALL toggle keys (existing 15 + this one).
drop policy if exists "Anyone can view toggle app config" on public.app_config;
create policy "Anyone can view toggle app config"
  on public.app_config for select
  using (key in (
    'creator_studio_enabled',
    'pricing_system_enabled',
    'admission_banner_enabled',
    'admission_banner_image_path',
    'studio_section_video_studio_enabled',
    'studio_section_vector_scripts_enabled',
    'studio_section_image_upscaler_enabled',
    'studio_section_metadata_generator_enabled',
    'studio_section_metadata_remover_enabled',
    'studio_section_ip_risk_checker_enabled',
    'studio_section_prompt_engineering_enabled',
    'studio_section_event_calendar_enabled',
    'studio_section_all_stock_market_enabled',
    'studio_section_csvgen_pro_enabled',
    'studio_section_payoneer_sign_up_enabled',
    'homepage_video_enabled'
  ));

-- Verification (read-only): the switch row and the policy.
select key, value, updated_at
from public.app_config
where key = 'homepage_video_enabled';

select policyname, cmd, qual
from pg_policies
where schemaname = 'public'
  and tablename = 'app_config'
  and policyname = 'Anyone can view toggle app config';
