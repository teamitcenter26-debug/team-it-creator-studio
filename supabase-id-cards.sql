-- ⚠️ DO NOT RE-RUN (security audit 2026-12-11): re-running recreates the one-argument lookup_id_card(p_reg) that skips the mobile check, and the anyone-read bucket policy dropped by supabase-security-fixes-2026-12-11.sql.
-- Kept as history only. Current fixes: supabase-security-fixes-2026-12-11.sql

-- ID cards (owner, 2026-12-08 ~13:52): alongside certificates, the
-- owner uploads an ID card PDF per student against the SAME
-- registration number as their certificate. The student then types
-- that number on the public /certificate page and downloads BOTH
-- the certificate and the ID card (each its own download button).
-- PDF ONLY — never JPG (owner: "পিডিএফই থাকবে").
--
-- ONE-TIME SETUP — run this in the Supabase dashboard (SQL Editor).
-- Safe to re-run: create table / policy / function use if not exists /
-- drop if exists first, so nothing is duplicated or lost.
-- DO NOT RUN without the owner's separate approval.
--
-- SECURITY (mirrors supabase-certificates.sql exactly):
-- * The id_cards table has NO public SELECT at all — nobody can
--   list ID cards or registration numbers. Only the owner reads
--   and writes rows (admin panel).
-- * Public lookup goes ONLY through the SECURITY DEFINER function
--   lookup_id_card(p_reg), which returns at most ONE row — the
--   file path and file name for the exact registration number (case
--   insensitive, surrounding spaces ignored). A wrong or unknown
--   number returns nothing.
-- * ID card files live in the PRIVATE bucket id-cards under a
--   random UUID name — no student name in the file path. Download uses
--   a short-lived (5 minute) signed URL created after the lookup.
-- * Residual exposure, stated honestly: creating that signed URL needs
--   a SELECT policy on the bucket, so anyone who already knows a
--   file's random UUID path could create a signed URL for it. The
--   paths are unguessable UUIDs and are only ever returned by the
--   lookup function for the exact registration number, so in practice
--   the registration number is the gate. A future Edge Function with
--   the service role would close even this — not built now.

create table if not exists public.id_cards (
  id uuid primary key default gen_random_uuid(),
  registration_number text not null unique,
  file_path text not null,
  file_name text,
  file_size integer,
  created_at timestamptz not null default now()
);

alter table public.id_cards enable row level security;

-- Owner only — read, write, delete. No public SELECT anywhere.
drop policy if exists "Owner can manage id cards" on public.id_cards;
create policy "Owner can manage id cards"
  on public.id_cards for all
  using ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com')
  with check ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com');

-- GRANTS: the owner reads/writes through the anon key as a signed-in
-- user, so authenticated needs these — without them PostgREST returns
-- 42501 and the list fails silently (same missing-grant pattern as the
-- gemini_fallback_usage and discount_codes fixes, 2026-12-03). No anon
-- grant: the public page uses only the lookup function below.
grant select, insert, update, delete on public.id_cards to authenticated;

-- Public lookup by exact registration number only. Returns at most one
-- row (file path + file name) — never a list, never a registration
-- number the student did not type.
create or replace function public.lookup_id_card(p_reg text)
returns table (file_path text, file_name text)
language sql
security definer
stable
as $$
  select c.file_path, c.file_name
  from public.id_cards c
  where c.registration_number = upper(trim(p_reg))
  limit 1;
$$;

grant execute on function public.lookup_id_card(text) to anon, authenticated;

-- PRIVATE Storage bucket for ID card PDF files. Never public.
insert into storage.buckets (id, name, public)
values ('id-cards', 'id-cards', false)
on conflict (id) do nothing;

-- The owner manages the ID card files.
drop policy if exists "Owner can manage id cards in storage" on storage.objects;
create policy "Owner can manage id cards in storage"
  on storage.objects for all
  using (bucket_id = 'id-cards' and (auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com')
  with check (bucket_id = 'id-cards' and (auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com');

-- Anyone (signed in or not) may create a signed URL for an ID card
-- file — this is what lets the /certificate page download the file
-- after the lookup. The file paths are random UUIDs, so a path cannot
-- be guessed; the only way to learn one is the lookup function with
-- the exact registration number.
drop policy if exists "Anyone can read id card files in storage" on storage.objects;
create policy "Anyone can read id card files in storage"
  on storage.objects for select
  using (bucket_id = 'id-cards');
