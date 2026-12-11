-- Homepage video banner control (owner, voice call 2026-12-11
-- ~15:46): the logo-animation video on the homepage had no admin
-- control — the owner must be able to remove it and upload a new
-- video from the Admin panel whenever he wishes ("আমি যাতে
-- অ্যাডমিন প্যানেল থেকে নিয়ন্ত্রণ করে ভিডিওটা ইচ্ছে হলে আবার
-- নতুনভাবে এটা সরিয়ে আবার আপলোড দিতে পারি").
--
-- What this sets up:
-- * PUBLIC Storage bucket "homepage-video" for the uploaded
--   video (MP4/WebM, max 50 MB — the free-plan per-file limit).
--   Public because the homepage plays it for every visitor with
--   a plain URL; it is meant to be seen by everyone. Only the
--   owner can upload/replace/delete (policy below).
-- * Owner-only write policy on storage.objects for that bucket
--   (same shape as the certificates / paid-class-videos ones).
-- * Seed row public.app_config 'homepage_video_path' = '' — the
--   storage path of the current custom video; empty means "play
--   the bundled default /team-it-center-logo-animation.mp4".
--   No new app_config policy/grant is needed: the live
--   "Anyone can view public app config" policy already lets
--   everyone read this key, and "Owner can update app config"
--   already lets the owner update it. Only the seed row is
--   needed, because there is no INSERT policy for signed-in
--   users, by design.
--
-- ONE-TIME SETUP — run this in the Supabase dashboard (SQL
-- Editor). Safe to re-run. DO NOT RUN without the owner's
-- separate approval.
--
-- The website code already degrades gracefully before this
-- runs: the homepage keeps playing the bundled default video
-- exactly as today, and the Admin "Homepage Video" section
-- shows a clear setup-needed message on upload/remove attempts
-- instead of crashing.

-- Public bucket for the homepage video (never holds private
-- files — only the public homepage banner video).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('homepage-video', 'homepage-video', true, 52428800, array['video/mp4', 'video/webm'])
on conflict (id) do nothing;

-- The owner manages the homepage video file. (Reads are public
-- through the bucket's public URL; this policy is what lets the
-- owner upload, replace and delete.)
drop policy if exists "Owner can manage homepage video in storage" on storage.objects;
create policy "Owner can manage homepage video in storage"
  on storage.objects for all
  using (bucket_id = 'homepage-video' and (auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com')
  with check (bucket_id = 'homepage-video' and (auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com');

-- Seed row: empty = bundled default video plays.
insert into public.app_config (key, value) values
  ('homepage_video_path', '')
on conflict (key) do nothing;

-- Verify (expect 1 row: homepage-video, true, 52428800):
select id, public, file_size_limit, allowed_mime_types
from storage.buckets
where id = 'homepage-video';

-- Verify (expect 1 row: the owner policy):
select policyname, cmd
from pg_policies
where schemaname = 'storage'
  and tablename = 'objects'
  and policyname = 'Owner can manage homepage video in storage';

-- Verify (expect 1 row: homepage_video_path with its value):
select key, value
from public.app_config
where key = 'homepage_video_path';
