-- Student photos in Storage (speed fix, owner approval 2026-12-12 ~12:41:
-- "হ্যাঁ, সব ঠিক করে দাও (SQLসহ)")
-- Run once in the Supabase Dashboard: SQL Editor -> New query -> paste -> Run.
--
-- WHY: slider/banner photos were stored as base64 text in the row
-- (image_data) and embedded inline in the homepage HTML — 9 photos
-- made the homepage 3.76 MB. Now uploads are resized in the browser
-- and stored as files in this public bucket; rows keep only the
-- storage path (image_path). Existing rows keep their image_data
-- (nothing is lost); the Admin "Student Photos" tab has a one-click
-- migration that uploads each existing photo and fills image_path.
-- Readers prefer image_path and fall back to image_data, so the
-- site works before, during and after migration.
--
-- This file is idempotent and does three things:
--   1. Creates the PUBLIC bucket "student-photos" (images only,
--      max 2 MB — resized uploads are far smaller). Public because
--      the homepage slider shows these photos to every visitor;
--      they are already public on the homepage today.
--   2. Storage policies: anyone may READ (bucket check only — the
--      2026-12-11 certificate lesson: never subquery a table
--      signed-out visitors cannot read); only the owner may
--      upload/replace/delete.
--   3. Adds image_path columns to student_photos and
--      student_banner_photos (nullable; null = not migrated yet).
--      No new table policies/grants: existing row policies already
--      cover the new column. NOTE: the owner UPDATE path for
--      student_photos already exists (show/hide SQL); if
--      student_banner_photos has no owner UPDATE grant/policy yet,
--      the migration button will report it — check the verify
--      output below and add the same owner update policy if absent.

-- 1. Public bucket for student slider + banner photos.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'student-photos',
  'student-photos',
  true,
  2097152,
  array['image/png', 'image/jpeg', 'image/webp']
)
on conflict (id) do nothing;

-- 2. Anyone may read (bucket check only); owner manages.
drop policy if exists "Anyone can read student photos in storage" on storage.objects;
create policy "Anyone can read student photos in storage"
  on storage.objects for select
  using (bucket_id = 'student-photos');

drop policy if exists "Owner can manage student photos in storage" on storage.objects;
create policy "Owner can manage student photos in storage"
  on storage.objects for all
  using (bucket_id = 'student-photos' and (auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com')
  with check (bucket_id = 'student-photos' and (auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com');

-- 3. Storage path columns (null until migrated/uploaded new way).
alter table public.student_photos
  add column if not exists image_path text;
alter table public.student_banner_photos
  add column if not exists image_path text;

-- Owner UPDATE on banner photos (needed by the migration button to
-- fill image_path). Harmless if an equivalent policy already exists
-- under another name; this one is owner-only either way.
drop policy if exists "Owner can update student banner photos" on public.student_banner_photos;
create policy "Owner can update student banner photos"
  on public.student_banner_photos for update
  using ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com')
  with check ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com');
grant update on public.student_banner_photos to authenticated;

-- Verification (read-only): bucket, policies, columns, row counts.
select id, public, file_size_limit, allowed_mime_types
from storage.buckets
where id = 'student-photos';

select policyname, cmd
from pg_policies
where schemaname = 'storage'
  and tablename = 'objects'
  and policyname in (
    'Anyone can read student photos in storage',
    'Owner can manage student photos in storage'
  )
order by policyname;

select table_name, column_name, data_type
from information_schema.columns
where table_schema = 'public'
  and table_name in ('student_photos', 'student_banner_photos')
  and column_name = 'image_path'
order by table_name;

select
  (select count(*) from public.student_photos) as slider_total,
  (select count(*) from public.student_photos where image_path is not null) as slider_migrated,
  (select count(*) from public.student_banner_photos) as banner_total,
  (select count(*) from public.student_banner_photos where image_path is not null) as banner_migrated;
