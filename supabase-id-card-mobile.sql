-- Mobile number alongside registration number (owner, 2026-12-08 ~13:55):
-- when the owner uploads a certificate or an ID card, he also types
-- the student's mobile number (a box right after the registration
-- number field). The number is SAVED with the record and SHOWN in
-- the admin list next to that entry.
--
-- STUDENT side (/certificate page): the student enters TWO boxes —
-- registration number first, then mobile number. On search, BOTH
-- values go to the lookups. The downloads appear only when BOTH
-- match — registration number AND mobile number, always, no
-- exception.
--
-- REQUIRED EVERYWHERE (owner, voice call 2026-12-08 ~13:57): he
-- has NOT uploaded any certificate yet — there are NO old records
-- at all — so there is no backward-compatibility fallback. The
-- mobile number is required at upload (the forms refuse to upload
-- without it) and required at lookup (both numbers must match).
-- The columns are NOT NULL for the same reason.
--
-- PRIVACY: the lookup functions NEVER return the saved mobile
-- number to the student page — the check happens server-side
-- inside the function; the student page only learns match /
-- no-match. The functions still return only file_path + file_name.
--
-- ONE-TIME SETUP — run this in the Supabase dashboard (SQL Editor).
-- Safe to re-run: add column uses if not exists; the old one-arg
-- lookup functions are dropped first and re-created with a second
-- argument (p_mobile text default null), so an old single-argument
-- call still resolves — and still goes through the new check (it
-- returns nothing, because every record has a mobile saved).
-- DO NOT RUN without the owner's separate approval.
--
-- Matching rule, written once in each function: the registration
-- number must match exactly (case insensitive, surrounding spaces
-- ignored, as before), AND the entered mobile must match the saved
-- one after the same normalisation on both sides — surrounding
-- spaces ignored, and spaces/dashes inside the number ignored
-- (so "01 234-567890" matches "01234567890"). An empty entered
-- mobile never matches a saved one.

alter table public.certificates add column if not exists mobile_number text;
alter table public.id_cards add column if not exists mobile_number text;

-- No rows exist in either table yet (owner, 2026-12-08), so making
-- the columns NOT NULL is safe — and it enforces the required rule
-- at the database level too.
alter table public.certificates alter column mobile_number set not null;
alter table public.id_cards alter column mobile_number set not null;

-- Drop the old one-argument lookups first: a two-argument version
-- created beside them would leave the old one-argument function in
-- place, and a one-argument call would resolve to it and skip the
-- mobile check entirely. Dropping first makes every call — old
-- one-argument calls included, through the default — go through
-- the new check.
drop function if exists public.lookup_certificate(text);
drop function if exists public.lookup_id_card(text);

create or replace function public.lookup_certificate(p_reg text, p_mobile text default null)
returns table (file_path text, file_name text)
language sql
security definer
stable
as $$
  select c.file_path, c.file_name
  from public.certificates c
  where c.registration_number = upper(trim(p_reg))
    and regexp_replace(c.mobile_number, '[\s-]', '', 'g')
      = regexp_replace(coalesce(p_mobile, ''), '[\s-]', '', 'g')
  limit 1;
$$;

grant execute on function public.lookup_certificate(text, text) to anon, authenticated;

create or replace function public.lookup_id_card(p_reg text, p_mobile text default null)
returns table (file_path text, file_name text)
language sql
security definer
stable
as $$
  select c.file_path, c.file_name
  from public.id_cards c
  where c.registration_number = upper(trim(p_reg))
    and regexp_replace(c.mobile_number, '[\s-]', '', 'g')
      = regexp_replace(coalesce(p_mobile, ''), '[\s-]', '', 'g')
  limit 1;
$$;

grant execute on function public.lookup_id_card(text, text) to anon, authenticated;
