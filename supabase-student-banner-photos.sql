-- Group-photo banner slideshow (owner, voice call 2026-12-09
-- ~19:38): the banner above the "আমাদের অফলাইন ছাত্রসমূহ"
-- heading on the homepage now shows MULTIPLE wide group photos,
-- one after another. The owner uploads the photos from the admin
-- panel ("অফলাইন ছাত্রদের ছবি" section); they crossfade on the
-- homepage, each visible about 5 seconds. The photo is stored as
-- a base64 data URL in image_data — the same pattern as
-- student_photos, so no new Storage bucket is needed.
--
-- ORDER: first uploaded shows first (created_at ascending). The
-- homepage fetches at most 20.
--
-- BACKWARD COMPAT: the old single-photo override in app_config
-- (student_photos_banner, from supabase-student-photos.sql) is
-- still honoured — but ONLY while this table is empty. As soon
-- as the owner uploads his first photo here, the homepage shows
-- the slideshow and the old override is ignored (the admin panel
-- also clears the stale override on that first upload, so it can
-- never reappear). While this table is empty AND no override
-- exists, the homepage shows the default file
-- public/team-it-students-group.jpg — the supplied group photo
-- shows from the start.
--
-- ONE-TIME SETUP — run this in the Supabase dashboard (SQL Editor).
-- Safe to re-run: create table / policy use if not exists / drop if
-- exists first, so nothing is duplicated or lost.
-- DO NOT RUN without the owner's separate approval.
--
-- SECURITY:
-- * Anyone (signed in or not) may SELECT the photos — the public
--   homepage banner needs them.
-- * Only the owner (teamitcenter26@gmail.com, signed in) may
--   INSERT or DELETE — the admin panel upload/delete buttons.
-- * Photos are public by design: the owner uploads only photos he
--   has the students' permission to show.

create table if not exists public.student_banner_photos (
  id uuid primary key default gen_random_uuid(),
  image_data text not null,
  created_at timestamptz not null default now()
);

alter table public.student_banner_photos enable row level security;

-- Public homepage banner — anyone may read the photos.
drop policy if exists "Anyone can view banner photos" on public.student_banner_photos;
create policy "Anyone can view banner photos"
  on public.student_banner_photos for select
  using (true);

-- Owner only — upload and delete from the admin panel.
drop policy if exists "Owner can manage banner photos" on public.student_banner_photos;
create policy "Owner can manage banner photos"
  on public.student_banner_photos for all
  using ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com')
  with check ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com');

-- GRANTS: the homepage reads through the anon key, so anon needs
-- select; the owner reads/writes through the anon key as a signed-in
-- user, so authenticated needs select + insert + delete — without
-- them PostgREST returns 42501 and the list fails silently (same
-- missing-grant pattern as the gemini_fallback_usage and
-- discount_codes fixes, 2026-12-03).
grant select on public.student_banner_photos to anon;
grant select, insert, delete on public.student_banner_photos to authenticated;

-- Verify (expect 3 rows):
select column_name, data_type
from information_schema.columns
where table_schema = 'public'
  and table_name = 'student_banner_photos'
  and column_name in ('id', 'image_data', 'created_at')
order by column_name;
