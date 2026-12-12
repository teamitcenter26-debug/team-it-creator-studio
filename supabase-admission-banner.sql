-- Admission banner (owner, voice call 2026-12-12 ~11:35): the
-- owner supplied a "ভর্তি চলছে / ভর্তির জন্য নিচে ক্লিক করুন"
-- banner image. It shows on the homepage directly ABOVE the
-- Admission ("Team IT Center-এ ভর্তি") section, and the owner
-- controls it from the Admin panel ("ভর্তি ব্যানার / Admission
-- Banner" section): show/hide, replace the image, and reset
-- back to the supplied image. The banner is a plain image
-- only — NOT clickable, no link (owner correction, voice call
-- 2026-12-12 ~11:36).
--
-- What this sets up:
-- * PUBLIC Storage bucket "admission-banner" for the uploaded
--   replacement image (images only, max 5 MB). Public because
--   the homepage shows it to every visitor with a plain URL;
--   the banner is meant to be seen by everyone. Only the owner
--   can upload/replace/delete (policy below).
-- * Seed rows in public.app_config:
--     admission_banner_enabled    = 'true'  (banner showing)
--     admission_banner_image_path = ''      (empty = the
--       supplied default image bundled in public/)
--   No new app_config policy/grant is needed: the live
--   "Anyone can view public app config" policy already lets
--   everyone read these keys, and "Owner can update app config"
--   already lets the owner update them. Only the seed rows are
--   needed, because there is no INSERT policy for signed-in
--   users, by design.
--
-- SECURITY NOTE (2026-12-11 certificate-download lesson): the
-- public-read storage policy below checks ONLY the bucket id —
-- it never subqueries a public table. A storage policy that
-- references a table signed-out visitors cannot read breaks
-- signed-out storage access for every bucket, so it stays
-- simple. No anon write access anywhere: the storage write
-- policy is owner-only.
--
-- ONE-TIME SETUP — run this in the Supabase dashboard (SQL
-- Editor). Safe to re-run: the bucket uses ON CONFLICT DO
-- NOTHING, the seed rows use ON CONFLICT DO NOTHING (an
-- existing owner choice is never overwritten), and every
-- policy is dropped if exists before it is created.
-- DO NOT RUN without the owner's separate approval.
--
-- The website code already degrades gracefully before this
-- runs: the homepage shows the supplied default banner (ON)
-- as soon as the code deploys, and the
-- Admin "Admission Banner" section shows a clear setup-needed
-- message naming this file instead of crashing.

-- Public bucket for the admission banner image (never holds
-- private files — only the public homepage banner). Images
-- only, max 5 MB.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'admission-banner',
  'admission-banner',
  true,
  5242880,
  array['image/png', 'image/jpeg', 'image/webp', 'image/gif']
)
on conflict (id) do nothing;

-- Anyone may read the banner image file (bucket check only —
-- see the security note above; reads also work through the
-- bucket's public URL).
drop policy if exists "Anyone can read admission banner in storage" on storage.objects;
create policy "Anyone can read admission banner in storage"
  on storage.objects for select
  using (bucket_id = 'admission-banner');

-- The owner manages the banner image file (upload, replace,
-- delete).
drop policy if exists "Owner can manage admission banner in storage" on storage.objects;
create policy "Owner can manage admission banner in storage"
  on storage.objects for all
  using (bucket_id = 'admission-banner' and (auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com')
  with check (bucket_id = 'admission-banner' and (auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com');

-- Seed rows: banner ON, supplied default image. Never
-- overwrites an existing owner choice.
insert into public.app_config (key, value) values
  ('admission_banner_enabled', 'true'),
  ('admission_banner_image_path', '')
on conflict (key) do nothing;

-- Verify (expect 1 row: admission-banner, true, 5242880,
-- {image/png,image/jpeg,image/webp,image/gif}):
select id, public, file_size_limit, allowed_mime_types
from storage.buckets
where id = 'admission-banner';

-- Verify (expect 2 rows: the anyone-read + owner-manage
-- policies on storage.objects):
select policyname, cmd
from pg_policies
where schemaname = 'storage'
  and tablename = 'objects'
  and policyname in (
    'Anyone can read admission banner in storage',
    'Owner can manage admission banner in storage'
  )
order by policyname;

-- Verify (expect 2 rows: the banner settings with their
-- current values):
select key, value
from public.app_config
where key in (
  'admission_banner_enabled',
  'admission_banner_image_path'
)
order by key;
