-- Creator Studio per-section show/hide switches
-- (owner, voice call 2026-12-12 ~13:04)
-- PREPARED ONLY — do not run without the owner's explicit approval.
-- Run once in the Supabase Dashboard: SQL Editor -> New query -> paste -> Run.
--
-- Owner's order: in the Admin panel, every Creator Studio section
-- gets its OWN choose/toggle button — Video Studio, Script
-- Collection, Image Upscaler, Metadata Generator, Metadata
-- Remover and the rest — so he can show or hide them one by one,
-- as well as all together with the master switch
-- (creator_studio_enabled, supabase-creator-studio-toggle.sql).
-- Master OFF hides everything regardless; a section OFF hides
-- only that section. Institute side and Creator Blog untouched.
--
-- This file does two things, both idempotent:
--   1. Seeds the 11 section switch rows, default OPEN ('true').
--      The code already defaults OPEN when a row is missing, so
--      every section stays visible exactly as now even before
--      this runs; the seeds only make the Admin toggles able to
--      save. No INSERT policy exists for signed-in users by
--      design, so these seeds are needed once. Writes use the
--      live "Owner can update app config" policy.
--   2. Recreates the "Anyone can view toggle app config"
--      public-read policy with the section keys ADDED (the four
--      existing toggle keys stay). WHY: app_config public reads
--      are an ALLOWLIST since the 2026-12-11 security fixes;
--      without a public read the site code sees no row and falls
--      back to OPEN, so flipping a section switch in Admin would
--      silently do nothing for visitors. The policy stays
--      ADDITIVE (permissive policies OR together): it does not
--      touch the existing allowlist, the owner-all policy, or
--      any secret key. These keys hold only on/off flags (and a
--      public banner image path) — safe to read publicly.

-- 1. Seed the section switches, default OPEN. Never overwrites
--    an existing value.
insert into public.app_config (key, value) values
  ('studio_section_video_studio_enabled', 'true'),
  ('studio_section_vector_scripts_enabled', 'true'),
  ('studio_section_image_upscaler_enabled', 'true'),
  ('studio_section_metadata_generator_enabled', 'true'),
  ('studio_section_metadata_remover_enabled', 'true'),
  ('studio_section_ip_risk_checker_enabled', 'true'),
  ('studio_section_prompt_engineering_enabled', 'true'),
  ('studio_section_event_calendar_enabled', 'true'),
  ('studio_section_all_stock_market_enabled', 'true'),
  ('studio_section_csvgen_pro_enabled', 'true'),
  ('studio_section_payoneer_sign_up_enabled', 'true')
on conflict (key) do nothing;

-- 2. Public read for ALL toggle keys (existing four + sections).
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
    'studio_section_payoneer_sign_up_enabled'
  ));

-- Verification (read-only): the switch rows and the policy.
select key, value, updated_at
from public.app_config
where key like 'studio_section_%_enabled'
   or key = 'creator_studio_enabled'
order by key;

select policyname, cmd, qual
from pg_policies
where schemaname = 'public'
  and tablename = 'app_config'
  and policyname = 'Anyone can view toggle app config';
