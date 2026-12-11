-- Student photo name edit + show/hide name + show/hide photo
-- (owner, voice call 2026-12-11 ~15:40–15:41): for the offline
-- student photos he uploaded, the owner must be able to EDIT each
-- name and, per student, choose whether the NAME shows under the
-- photo on the homepage slider and whether the PHOTO itself shows
-- in the slider at all — without deleting anything ("শুধু নাম না
-- ছবিটাও ওই সিস্টেম রাখবে। আমি ইচ্ছে করলে দেখাতে পারবো ইচ্ছে
-- করলে দেখাতে পারবো কিন্তু ডিলিট করবো না"). A hidden photo keeps
-- its record in admin; one click brings it back. This applies to
-- all previously uploaded photos too.
--
-- What this adds:
-- * show_name boolean on public.student_photos (default true —
--   every existing photo keeps showing its name until the owner
--   hides it from the admin panel).
-- * show_photo boolean on public.student_photos (default true —
--   every existing photo keeps showing in the slider until the
--   owner hides it; hidden = absent from the homepage, record
--   kept in admin).
-- * UPDATE grant for authenticated: the original
--   supabase-student-photos.sql granted only select/insert/delete,
--   so name edits and the show/hide toggle would fail with 42501
--   (permission denied) without this. The owner-only RLS policy
--   ("Owner can manage student photos", for all) already restricts
--   updates to the owner; anon gets no update grant.
--
-- ONE-TIME SETUP — run this in the Supabase dashboard (SQL Editor).
-- Safe to re-run: add column if not exists + grant are idempotent.
-- DO NOT RUN without the owner's separate approval.
--
-- The website code already degrades gracefully before this runs:
-- the homepage and admin list treat a missing show_name/show_photo
-- as "showing" (current behavior preserved), and the admin
-- Edit/toggles show a plain setup-needed message instead of
-- crashing.

alter table public.student_photos
  add column if not exists show_name boolean not null default true;

alter table public.student_photos
  add column if not exists show_photo boolean not null default true;

grant update on public.student_photos to authenticated;

-- Verify (expect 2 rows: show_name + show_photo, boolean, NO, true):
select column_name, data_type, is_nullable, column_default
from information_schema.columns
where table_schema = 'public'
  and table_name = 'student_photos'
  and column_name in ('show_name', 'show_photo')
order by column_name;

-- Verify (expect authenticated holds UPDATE; anon does not):
select grantee, privilege_type
from information_schema.role_table_grants
where table_schema = 'public'
  and table_name = 'student_photos'
  and privilege_type = 'UPDATE'
order by grantee;
