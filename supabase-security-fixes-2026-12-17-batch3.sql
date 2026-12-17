-- Team IT Creator Studio — Security fixes batch 3, 2026-12-17
-- M11: panel-design originals move to a PRIVATE bucket; the
-- download gate mints signed URLs through the
-- panel-design-download Edge Function.
--
-- Run AFTER deploying the Edge Function and setting its
-- PANEL_DESIGN_SECRET (same value in Vercel env). Existing
-- panel rows: section 2 reports them; section 3 rewrites
-- download_url from public URL to storage path — run it only
-- after the objects are copied into design-originals (the
-- Edge Function fails closed for unmigrated rows).

-- 1. Private bucket + owner-only storage policies.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('design-originals', 'design-originals', false, 20971520, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = false;

drop policy if exists "Owner manages design originals" on storage.objects;
create policy "Owner manages design originals" on storage.objects
  for all
  using (bucket_id = 'design-originals' and (auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com')
  with check (bucket_id = 'design-originals' and (auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com');

-- 2. Report existing panel rows and their stored values.
select slug, download_url from public.design_downloads order by created_at;

-- 3. (After copying objects into design-originals) rewrite
--    public URLs to bare storage paths.
-- update public.design_downloads
-- set download_url = regexp_replace(download_url, '^.*/object/public/design-downloads/', '')
-- where download_url like '%/object/public/design-downloads/%';

-- 4. The public catalog no longer reads download_url; stop
--    exposing the column to anon entirely.
revoke select (download_url) on public.design_downloads from anon;

-- Verification
select id, public from storage.buckets where id = 'design-originals';
select has_column_privilege('anon', 'public.design_downloads', 'download_url', 'SELECT') as anon_can_read_download_url;
