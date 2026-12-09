-- Offline student photos for the homepage slider (owner, voice
-- call 2026-12-09 ~19:25, corrected ~19:26): the owner uploads
-- students' passport-size photos from the admin panel and they
-- auto-slide on the homepage, in their own section between the
-- Admissions section and the Paid Classes section, headed "আমাদের
-- অফলাইন ছাত্রসমূহ" (Our Offline Students). The photo is stored as
-- a base64 data URL in image_data — the same pattern as the offline
-- applications' photo_data / signature_data, so no new Storage
-- bucket is needed. Each entry has THREE things the owner fills in
-- from the admin panel: the student's NAME, the PHOTO, and the
-- BATCH (the session, free text, e.g. "January–June") — all three are required, and
-- the slider shows the name and batch under the photo.
--
-- ONE-TIME SETUP — run this in the Supabase dashboard (SQL Editor).
-- Safe to re-run: create table / policy use if not exists / drop if
-- exists first, so nothing is duplicated or lost.
-- DO NOT RUN without the owner's separate approval.
--
-- SECURITY:
-- * Anyone (signed in or not) may SELECT the photos — the public
--   homepage slider needs them. Only the photo + optional name are
--   stored here; nothing else about the student.
-- * Only the owner (teamitcenter26@gmail.com, signed in) may
--   INSERT or DELETE — the admin panel upload/delete buttons.
-- * Photos are public by design: the owner uploads only photos he
--   has the students' permission to show.

create table if not exists public.student_photos (
  id uuid primary key default gen_random_uuid(),
  image_data text not null,
  name text not null,
  batch text not null,
  created_at timestamptz not null default now()
);

alter table public.student_photos enable row level security;

-- Public homepage slider — anyone may read the photos.
drop policy if exists "Anyone can view student photos" on public.student_photos;
create policy "Anyone can view student photos"
  on public.student_photos for select
  using (true);

-- Owner only — upload and delete from the admin panel.
drop policy if exists "Owner can manage student photos" on public.student_photos;
create policy "Owner can manage student photos"
  on public.student_photos for all
  using ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com')
  with check ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com');

-- GRANTS: the homepage reads through the anon key, so anon needs
-- select; the owner reads/writes through the anon key as a signed-in
-- user, so authenticated needs select + insert + delete — without
-- them PostgREST returns 42501 and the list fails silently (same
-- missing-grant pattern as the gemini_fallback_usage and
-- discount_codes fixes, 2026-12-03).
grant select on public.student_photos to anon;
grant select, insert, delete on public.student_photos to authenticated;

-- Group-photo banner override (owner, voice call 2026-12-09
-- ~19:30): the banner above the "আমাদের অফলাইন ছাত্রসমূহ" heading
-- defaults to public/team-it-students-group.jpg, and the owner
-- replaces it from the Admin panel — his upload is stored as a
-- base64 data URL in this app_config row (src/lib/studentBanner.ts).
-- An empty value means "no override — use the default file". The
-- row must exist for the admin save to work (there is no INSERT
-- policy for signed-in users, by design — same as the offline
-- payment settings), so it is seeded here.
insert into public.app_config (key, value) values
  ('student_photos_banner', '')
on conflict (key) do nothing;

-- Verify (expect 5 rows):
select column_name, data_type
from information_schema.columns
where table_schema = 'public'
  and table_name = 'student_photos'
  and column_name in ('id', 'image_data', 'name', 'batch', 'created_at')
order by column_name;
