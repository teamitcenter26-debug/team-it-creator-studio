-- Notice Board (owner, voice call 2026-12-11 ~19:38-19:42):
-- a notice board section on the HOMEPAGE only (no header link, no
-- separate page). From the Admin panel the owner gives only a
-- title/headline and uploads a PDF; the homepage shows the
-- notices always, newest first, public for everyone (no login);
-- clicking a notice opens the PDF in a new tab.
--
-- What this sets up:
-- * Table public.notices — one row per notice (title + the PDF's
--   storage path/name/size). Anyone may READ the rows (the
--   homepage is public); only the owner may add, edit or delete.
-- * PUBLIC Storage bucket "notice-pdfs" for the notice PDFs
--   (PDF only, max 20 MB). Public because every visitor opens a
--   notice with a plain URL in a new tab; notices are meant to
--   be seen by everyone. Only the owner can upload/replace/
--   delete (policy below).
-- * Owner-only write policies on both the table and
--   storage.objects (same owner-email condition as the other
--   owner policies), plus the matching grants — a policy without
--   the grant fails with 42501 "permission denied" (the
--   2026-12-03 missing-grant pattern), so both halves are here.
--
-- SECURITY NOTE (2026-12-11 certificate-download lesson): the
-- public-read storage policy below checks ONLY the bucket id —
-- it never subqueries a public table. A storage policy that
-- references a table signed-out visitors cannot read breaks
-- signed-out storage access for every bucket, so it stays simple.
-- No anon write access anywhere: anon gets SELECT on the table
-- only, and the storage write policy is owner-only.
--
-- ONE-TIME SETUP — run this in the Supabase dashboard (SQL
-- Editor). Safe to re-run: the table/bucket use IF NOT EXISTS /
-- ON CONFLICT DO NOTHING, every policy is dropped if exists
-- before it is created, and GRANTs are naturally idempotent.
-- DO NOT RUN without the owner's separate approval.
--
-- The website code already degrades gracefully before this
-- runs: the homepage notice section shows its "no notices yet"
-- line, and the Admin "Notice Board" section shows a clear
-- setup-needed message naming this file instead of crashing.

-- One row per notice. The PDF itself lives in the notice-pdfs
-- storage bucket under a random name; file_path points at it.
create table if not exists public.notices (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  file_path text not null,
  file_name text,
  file_size bigint,
  created_at timestamptz not null default now()
);

alter table public.notices enable row level security;

-- Everyone may read the notices (public homepage, no login).
drop policy if exists "Anyone can view notices" on public.notices;
create policy "Anyone can view notices"
  on public.notices for select
  using (true);

-- Only the owner adds, edits and deletes notices.
drop policy if exists "Owner can insert notices" on public.notices;
create policy "Owner can insert notices"
  on public.notices for insert
  with check ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com');

drop policy if exists "Owner can update notices" on public.notices;
create policy "Owner can update notices"
  on public.notices for update
  using ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com')
  with check ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com');

drop policy if exists "Owner can delete notices" on public.notices;
create policy "Owner can delete notices"
  on public.notices for delete
  using ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com');

-- Grants matching the policies above: read for everyone
-- (signed-out visitors included), write for signed-in users —
-- the owner-only policies are what actually decide who may
-- write, so the grant alone lets no other user change anything.
grant select on public.notices to anon, authenticated;
grant insert, update, delete on public.notices to authenticated;

-- Public bucket for the notice PDFs (never holds private
-- files — only public notices). PDF only, max 20 MB.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('notice-pdfs', 'notice-pdfs', true, 20971520, array['application/pdf'])
on conflict (id) do nothing;

-- Anyone may read notice PDF files (bucket check only — see the
-- security note above; reads also work through the bucket's
-- public URL).
drop policy if exists "Anyone can read notice PDFs in storage" on storage.objects;
create policy "Anyone can read notice PDFs in storage"
  on storage.objects for select
  using (bucket_id = 'notice-pdfs');

-- The owner manages the notice PDF files (upload, replace,
-- delete).
drop policy if exists "Owner can manage notice PDFs in storage" on storage.objects;
create policy "Owner can manage notice PDFs in storage"
  on storage.objects for all
  using (bucket_id = 'notice-pdfs' and (auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com')
  with check (bucket_id = 'notice-pdfs' and (auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com');

-- Verify (expect 1 row: notices, 6 columns):
select table_name, count(*) as columns
from information_schema.columns
where table_schema = 'public' and table_name = 'notices'
group by table_name;

-- Verify (expect 4 rows: anyone-select + owner insert/update/
-- delete on public.notices):
select policyname, cmd, qual, with_check
from pg_policies
where schemaname = 'public' and tablename = 'notices'
order by cmd, policyname;

-- Verify (expect select for anon + authenticated, and
-- insert/update/delete for authenticated only — no anon write):
select grantee, privilege_type
from information_schema.role_table_grants
where table_schema = 'public' and table_name = 'notices'
order by grantee, privilege_type;

-- Verify (expect 1 row: notice-pdfs, true, 20971520,
-- {application/pdf}):
select id, public, file_size_limit, allowed_mime_types
from storage.buckets
where id = 'notice-pdfs';

-- Verify (expect 2 rows: the anyone-read + owner-manage
-- policies on storage.objects):
select policyname, cmd
from pg_policies
where schemaname = 'storage'
  and tablename = 'objects'
  and policyname in (
    'Anyone can read notice PDFs in storage',
    'Owner can manage notice PDFs in storage'
  )
order by policyname;
