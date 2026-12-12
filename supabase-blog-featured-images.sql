-- Blog featured (cover) images (owner, voice call 2026-12-10
-- ~13:54): the owner controls each blog post's cover image from
-- the admin panel (/admin/blog-images) and uploads the image later
-- himself. One row per post (slug = the blog post slug). The photo
-- is stored as a base64 data URL in image_data — the same pattern
-- as the offline student photos (public.student_photos), so no new
-- Storage bucket is needed. The article page shows the image when
-- a row exists and shows nothing when it does not.
--
-- ONE-TIME SETUP — run this in the Supabase dashboard (SQL Editor).
-- Safe to re-run: create table / policy use if not exists / drop if
-- exists first, so nothing is duplicated or lost.
-- DO NOT RUN without the owner's separate approval.
--
-- SECURITY:
-- * Anyone (signed in or not) may SELECT the images — the public
--   blog article page needs them.
-- * Only the owner (teamitcenter26@gmail.com, signed in) may
--   INSERT / UPDATE / DELETE — the admin panel upload/remove
--   buttons. The admin panel upserts, so UPDATE is granted too.
-- * Images are public by design: the owner uploads only images
--   he wants shown on the public blog.

create table if not exists public.blog_featured_images (
  slug text primary key,
  image_data text not null,
  alt_text text not null default '',
  updated_at timestamptz not null default now()
);

alter table public.blog_featured_images enable row level security;

-- Public blog article page — anyone may read the images.
drop policy if exists "Anyone can view blog featured images" on public.blog_featured_images;
create policy "Anyone can view blog featured images"
  on public.blog_featured_images for select
  using (true);

-- Owner only — upload / change / remove from the admin panel.
drop policy if exists "Owner can manage blog featured images" on public.blog_featured_images;
create policy "Owner can manage blog featured images"
  on public.blog_featured_images for all
  using ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com')
  with check ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com');

-- GRANTS: the article page reads through the anon key, so anon needs
-- select; the owner reads/writes through the anon key as a signed-in
-- user, so authenticated needs select + insert + update + delete —
-- without them PostgREST returns 42501 and the save fails silently
-- (same missing-grant pattern as the student_photos fix, 2026-12-09).
grant select on public.blog_featured_images to anon;
grant select, insert, update, delete on public.blog_featured_images to authenticated;

-- Verify (expect 4 rows):
select column_name, data_type
from information_schema.columns
where table_schema = 'public'
  and table_name = 'blog_featured_images'
  and column_name in ('slug', 'image_data', 'alt_text', 'updated_at')
order by column_name;
