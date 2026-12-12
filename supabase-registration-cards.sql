-- ⚠️ DO NOT RE-RUN (security audit 2026-12-11): re-running recreates the anyone-read bucket policy dropped by supabase-security-fixes-2026-12-11.sql (bucket listable by anyone).
-- Kept as history only. Current fixes: supabase-security-fixes-2026-12-11.sql

-- Student registration cards (owner, voice call 2026-12-10 ~18:53):
-- "শুধু ওই বক্সটাই অ্যাড করবে... আইডি কার্ডের পাশে শুধু অ্যাড করবে"
-- (add ONLY this box, beside the ID card box). Alongside
-- certificates and ID cards, the owner uploads a student
-- registration card PDF per student against the SAME registration
-- number as their certificate / ID card. PDF ONLY — never JPG
-- (same rule as the ID card box).
--
-- STUDENT side (corrected design, owner voice call 2026-12-10
-- ~18:54): the student does NOT get a third box. The ID card box
-- on /certificate becomes a COMBINED download — the student types
-- the registration number + mobile number ONCE, clicks ONCE, and
-- BOTH the ID card PDF and the registration card PDF download
-- together (same number, mobile must match on both). If only one
-- file exists for that number, only that one downloads and the
-- page says which one is missing.
--
-- ONE-TIME SETUP — run this in the Supabase dashboard (SQL Editor).
-- Safe to re-run: create table / policy / function use if not exists /
-- drop if exists first, so nothing is duplicated or lost.
-- DO NOT RUN without the owner's separate approval.
--
-- SECURITY (mirrors supabase-id-cards.sql + supabase-id-card-mobile.sql
-- exactly):
-- * The registration_cards table has NO public SELECT at all — nobody
--   can list registration cards or registration numbers. Only the
--   owner reads and writes rows (admin panel).
-- * Public lookup goes ONLY through the SECURITY DEFINER function
--   lookup_registration_card(p_reg, p_mobile), which returns at most
--   ONE row — the file path and file name for the exact registration
--   number (case insensitive, surrounding spaces ignored) AND the
--   matching mobile number (spaces/dashes inside the number ignored,
--   so "01 234-567890" matches "01234567890"). A wrong or unknown
--   number — or a mobile number that does not match — returns
--   nothing. The mobile number is NEVER returned to the student
--   page — the check happens server-side inside the function.
-- * Registration card files live in the PRIVATE bucket
--   registration-cards under a random UUID name — no student name
--   in the file path. Download uses a short-lived (5 minute) signed
--   URL created after the lookup.
-- * Residual exposure, stated honestly: creating that signed URL needs
--   a SELECT policy on the bucket, so anyone who already knows a
--   file's random UUID path could create a signed URL for it. The
--   paths are unguessable UUIDs and are only ever returned by the
--   lookup function for the exact registration number, so in practice
--   the registration number is the gate. A future Edge Function with
--   the service role would close even this — not built now.

create table if not exists public.registration_cards (
  id uuid primary key default gen_random_uuid(),
  registration_number text not null unique,
  mobile_number text not null,
  file_path text not null,
  file_name text,
  file_size integer,
  created_at timestamptz not null default now()
);

alter table public.registration_cards enable row level security;

-- Owner only — read, write, delete. No public SELECT anywhere.
drop policy if exists "Owner can manage registration cards" on public.registration_cards;
create policy "Owner can manage registration cards"
  on public.registration_cards for all
  using ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com')
  with check ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com');

-- GRANTS: the owner reads/writes through the anon key as a signed-in
-- user, so authenticated needs these — without them PostgREST returns
-- 42501 and the list fails silently (same missing-grant pattern as the
-- gemini_fallback_usage and discount_codes fixes, 2026-12-03). No anon
-- grant: the public page uses only the lookup function below.
grant select, insert, update, delete on public.registration_cards to authenticated;

-- Public lookup by exact registration number + mobile number.
-- Returns at most one row (file path + file name) — never a list,
-- never a registration number the student did not type, and never
-- the saved mobile number.
create or replace function public.lookup_registration_card(p_reg text, p_mobile text default null)
returns table (file_path text, file_name text)
language sql
security definer
stable
as $$
  select c.file_path, c.file_name
  from public.registration_cards c
  where c.registration_number = upper(trim(p_reg))
    and regexp_replace(c.mobile_number, '[\s-]', '', 'g')
      = regexp_replace(coalesce(p_mobile, ''), '[\s-]', '', 'g')
  limit 1;
$$;

grant execute on function public.lookup_registration_card(text, text) to anon, authenticated;

-- PRIVATE Storage bucket for registration card PDF files. Never public.
insert into storage.buckets (id, name, public)
values ('registration-cards', 'registration-cards', false)
on conflict (id) do nothing;

-- The owner manages the registration card files.
drop policy if exists "Owner can manage registration cards in storage" on storage.objects;
create policy "Owner can manage registration cards in storage"
  on storage.objects for all
  using (bucket_id = 'registration-cards' and (auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com')
  with check (bucket_id = 'registration-cards' and (auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com');

-- Anyone (signed in or not) may create a signed URL for a registration
-- card file — this is what lets the /certificate page download the
-- file after the lookup. The file paths are random UUIDs, so a path
-- cannot be guessed; the only way to learn one is the lookup function
-- with the exact registration number.
drop policy if exists "Anyone can read registration card files in storage" on storage.objects;
create policy "Anyone can read registration card files in storage"
  on storage.objects for select
  using (bucket_id = 'registration-cards');
