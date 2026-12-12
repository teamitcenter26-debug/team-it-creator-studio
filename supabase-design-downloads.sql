-- Free Design Download (owner, voice call 2026-12-12
-- ~16:45-16:54): the design library at /free-design-downloads,
-- controlled from the Admin panel ("Admin Panel থেকে নিয়ন্ত্রণের
-- ব্যবস্থা রাখবে পাশাপাশি"). Pinterest pins show watermarked
-- previews and link to the design pages; visitors download the
-- clean file after the ad steps + the owner's license.
--
-- What this sets up:
-- * Table public.design_downloads — one row per design the
--   owner adds in the Admin "Free Design Download" tab (title,
--   description, keywords, category, preview + download URLs,
--   hidden flag). Anyone may READ visible rows; only the owner
--   may add, edit, hide or delete. The 34 built-in designs ship
--   with the site code and need no rows here.
-- * PUBLIC Storage bucket "design-downloads" for the design
--   images (originals + watermarked previews). Public because
--   previews are pin images and downloads are served to every
--   visitor after the on-site ad + license steps; only the
--   owner can upload/replace/delete.
-- * The section show/hide switch seed row
--   (studio_section_free_design_download_enabled, default
--   OPEN) + the public-read policy recreated with the new key
--   added (all 16 existing toggle keys stay).
--
-- SECURITY NOTE (2026-12-11 certificate-download lesson): the
-- public-read storage policy below checks ONLY the bucket id —
-- it never subqueries a public table. No anon write access
-- anywhere: anon gets SELECT on the table only (visible rows),
-- and the storage write policy is owner-only.
--
-- ONE-TIME SETUP — run this in the Supabase dashboard (SQL
-- Editor). Safe to re-run. DO NOT RUN without the owner's
-- separate approval.
--
-- The website code already degrades gracefully before this
-- runs: the section runs on the built-in catalog and the Admin
-- tab shows a clear setup-needed message naming this file.

-- One row per admin-added design. The images themselves live
-- in the design-downloads bucket; the URLs point at them.
create table if not exists public.design_downloads (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  description text not null default '',
  keywords text[] not null default '{}',
  category text not null default 'Christmas',
  preview_url text not null,
  download_url text not null,
  hidden boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.design_downloads enable row level security;

-- Everyone may read visible designs (public section, no login).
-- Hidden rows stay owner-only (the owner reads them in Admin
-- through the owner policy below — permissive policies OR).
drop policy if exists "Anyone can view visible designs" on public.design_downloads;
create policy "Anyone can view visible designs"
  on public.design_downloads for select
  using (hidden = false);

drop policy if exists "Owner can view all designs" on public.design_downloads;
create policy "Owner can view all designs"
  on public.design_downloads for select
  using ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com');

-- Only the owner adds, edits, hides and deletes designs.
drop policy if exists "Owner can insert designs" on public.design_downloads;
create policy "Owner can insert designs"
  on public.design_downloads for insert
  with check ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com');

drop policy if exists "Owner can update designs" on public.design_downloads;
create policy "Owner can update designs"
  on public.design_downloads for update
  using ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com')
  with check ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com');

drop policy if exists "Owner can delete designs" on public.design_downloads;
create policy "Owner can delete designs"
  on public.design_downloads for delete
  using ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com');

-- Grants matching the policies above.
grant select on public.design_downloads to anon, authenticated;
grant insert, update, delete on public.design_downloads to authenticated;

-- Public bucket for design images (originals + watermarked
-- previews; previews are Pinterest pin images, meant to be
-- seen). Images only, max 20 MB.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('design-downloads', 'design-downloads', true, 20971520, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- Anyone may read design images (bucket check only — see the
-- security note above).
drop policy if exists "Anyone can read design images in storage" on storage.objects;
create policy "Anyone can read design images in storage"
  on storage.objects for select
  using (bucket_id = 'design-downloads');

-- The owner manages the design image files.
drop policy if exists "Owner can manage design images in storage" on storage.objects;
create policy "Owner can manage design images in storage"
  on storage.objects for all
  using (bucket_id = 'design-downloads' and (auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com')
  with check (bucket_id = 'design-downloads' and (auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com');

-- Section switch seed, default OPEN. The code already defaults
-- OPEN when the row is missing; the seed only makes the Admin
-- Overview switch able to save.
insert into public.app_config (key, value) values
  ('studio_section_free_design_download_enabled', 'true')
on conflict (key) do nothing;

-- Public read for ALL toggle keys (existing 16 + the new
-- section key). Additive policy; secret keys untouched.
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
    'homepage_video_enabled',
    'studio_section_free_design_download_enabled'
  ));

-- Verify (expect 1 row: design_downloads, 11 columns):
select table_name, count(*) as columns
from information_schema.columns
where table_schema = 'public' and table_name = 'design_downloads'
group by table_name;

-- Verify (expect 5 rows: anyone-select-visible + owner select/
-- insert/update/delete on public.design_downloads):
select policyname, cmd, qual, with_check
from pg_policies
where schemaname = 'public' and tablename = 'design_downloads'
order by cmd, policyname;

-- Verify (expect select for anon + authenticated, and
-- insert/update/delete for authenticated only — no anon write):
select grantee, privilege_type
from information_schema.role_table_grants
where table_schema = 'public' and table_name = 'design_downloads'
order by grantee, privilege_type;

-- Verify (expect 1 row: design-downloads, true, 20971520,
-- {image/jpeg,image/png,image/webp}):
select id, public, file_size_limit, allowed_mime_types
from storage.buckets
where id = 'design-downloads';

-- Verify (expect 2 rows: the anyone-read + owner-manage
-- policies on storage.objects):
select policyname, cmd
from pg_policies
where schemaname = 'storage'
  and tablename = 'objects'
  and policyname in (
    'Anyone can read design images in storage',
    'Owner can manage design images in storage'
  )
order by policyname;

-- Verify (expect 1 row: the section switch, 'true'):
select key, value, updated_at
from public.app_config
where key = 'studio_section_free_design_download_enabled';
