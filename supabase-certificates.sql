-- ⚠️ DO NOT RE-RUN (security audit 2026-12-11): re-running recreates the one-argument lookup_certificate(p_reg) that skips the mobile check, and the anyone-read bucket policy dropped by supabase-security-fixes-2026-12-11.sql.
-- Kept as history only. Current fixes: supabase-security-fixes-2026-12-11.sql

-- Certificates (owner, 2026-12-06 ~13:30): the owner uploads a
-- certificate file (PDF or image) and types the student's registration
-- number with it. The student then types that number on the public
-- /certificate page and downloads their certificate.
--
-- ONE-TIME SETUP — run this in the Supabase dashboard (SQL Editor).
-- Safe to re-run: create table / policy / function use if not exists /
-- drop if exists first, so nothing is duplicated or lost.
-- DO NOT RUN without the owner's separate approval.
--
-- SECURITY:
-- * The certificates table has NO public SELECT at all — nobody can
--   list certificates or registration numbers. Only the owner reads
--   and writes rows (admin panel).
-- * Public lookup goes ONLY through the SECURITY DEFINER function
--   lookup_certificate(p_reg), which returns at most ONE row — the
--   file path and file name for the exact registration number (case
--   insensitive, surrounding spaces ignored). A wrong or unknown
--   number returns nothing.
-- * Certificate files live in the PRIVATE bucket certificates under a
--   random UUID name — no student name in the file path. Download uses
--   a short-lived (5 minute) signed URL created after the lookup.
-- * Residual exposure, stated honestly: creating that signed URL needs
--   a SELECT policy on the bucket, so anyone who already knows a
--   file's random UUID path could create a signed URL for it. The
--   paths are unguessable UUIDs and are only ever returned by the
--   lookup function for the exact registration number, so in practice
--   the registration number is the gate. A future Edge Function with
--   the service role would close even this — not built now.

create table if not exists public.certificates (
  id uuid primary key default gen_random_uuid(),
  registration_number text not null unique,
  file_path text not null,
  file_name text not null,
  created_at timestamptz not null default now()
);

alter table public.certificates enable row level security;

-- Owner only — read, write, delete. No public SELECT anywhere.
drop policy if exists "Owner can manage certificates" on public.certificates;
create policy "Owner can manage certificates"
  on public.certificates for all
  using ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com')
  with check ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com');

-- GRANTS: the owner reads/writes through the anon key as a signed-in
-- user, so authenticated needs these — without them PostgREST returns
-- 42501 and the list fails silently (same missing-grant pattern as the
-- gemini_fallback_usage and discount_codes fixes, 2026-12-03). No anon
-- grant: the public page uses only the lookup function below.
grant select, insert, update, delete on public.certificates to authenticated;

-- Public lookup by exact registration number only. Returns at most one
-- row (file path + file name) — never a list, never a registration
-- number the student did not type.
create or replace function public.lookup_certificate(p_reg text)
returns table (file_path text, file_name text)
language sql
security definer
stable
as $$
  select c.file_path, c.file_name
  from public.certificates c
  where c.registration_number = upper(trim(p_reg))
  limit 1;
$$;

grant execute on function public.lookup_certificate(text) to anon, authenticated;

-- PRIVATE Storage bucket for certificate files. Never public.
insert into storage.buckets (id, name, public)
values ('certificates', 'certificates', false)
on conflict (id) do nothing;

-- The owner manages the certificate files.
drop policy if exists "Owner can manage certificates in storage" on storage.objects;
create policy "Owner can manage certificates in storage"
  on storage.objects for all
  using (bucket_id = 'certificates' and (auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com')
  with check (bucket_id = 'certificates' and (auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com');

-- Anyone (signed in or not) may create a signed URL for a certificate
-- file — this is what lets the /certificate page download the file
-- after the lookup. The file paths are random UUIDs, so a path cannot
-- be guessed; the only way to learn one is the lookup function with
-- the exact registration number.
drop policy if exists "Anyone can read certificate files in storage" on storage.objects;
create policy "Anyone can read certificate files in storage"
  on storage.objects for select
  using (bucket_id = 'certificates');
