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

-- 5. M4 — DB-backed certificate lookup throttling.
create table if not exists public.cert_lookup_attempts (
  id bigint generated always as identity primary key,
  ip text not null,
  reg text not null,
  success boolean not null,
  created_at timestamptz not null default now()
);
create index if not exists cert_lookup_attempts_ip_reg_idx
  on public.cert_lookup_attempts (ip, reg, created_at desc);
create index if not exists cert_lookup_attempts_ip_idx
  on public.cert_lookup_attempts (ip, created_at desc);
alter table public.cert_lookup_attempts enable row level security;
revoke all on public.cert_lookup_attempts from anon, authenticated;

create or replace function public.cert_guard(p_ip text, p_reg text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_pair_fails int;
  v_ip_fails int;
begin
  delete from public.cert_lookup_attempts where created_at < now() - interval '2 hours';
  select count(*) into v_pair_fails from public.cert_lookup_attempts
  where ip = p_ip and reg = p_reg and success = false
    and created_at > now() - interval '1 hour';
  if v_pair_fails >= 10 then return false; end if;
  select count(*) into v_ip_fails from public.cert_lookup_attempts
  where ip = p_ip and success = false
    and created_at > now() - interval '1 hour';
  if v_ip_fails >= 60 then return false; end if;
  return true;
end;
$$;

create or replace function public.cert_record(p_ip text, p_reg text, p_success boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.cert_lookup_attempts (ip, reg, success) values (p_ip, p_reg, p_success);
end;
$$;

revoke all on function public.cert_guard(text, text) from public, anon, authenticated;
revoke all on function public.cert_record(text, text, boolean) from public, anon, authenticated;
grant execute on function public.cert_guard(text, text) to service_role;
grant execute on function public.cert_record(text, text, boolean) to service_role;

select public.cert_guard('203.0.113.1', 'TEST-REG') as guard_allows_fresh_pair;

-- ============================================================
-- 6. M12: shared single-use nonce store for the download gate.
--    The in-memory nonce set is per server instance; a replay
--    landing on another instance slipped through (verified
--    live 2026-12-17). Primary key = atomic claim.
-- ============================================================
create table if not exists public.download_nonces (
  nonce text primary key,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index if not exists download_nonces_expires_idx
  on public.download_nonces (expires_at);
alter table public.download_nonces enable row level security;
drop policy if exists "claim nonce" on public.download_nonces;
create policy "claim nonce" on public.download_nonces
  for insert to anon, authenticated
  with check (
    length(nonce) between 8 and 64
    and expires_at > now()
    and expires_at < now() + interval '5 minutes'
  );
revoke select, update, delete on public.download_nonces from anon, authenticated;
grant insert on public.download_nonces to anon, authenticated;

create or replace function public.cleanup_download_nonces()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.download_nonces where expires_at < now() - interval '1 hour';
  return new;
end;
$$;
drop trigger if exists download_nonces_cleanup on public.download_nonces;
create trigger download_nonces_cleanup
  after insert on public.download_nonces
  for each statement execute function public.cleanup_download_nonces();

-- ============================================================
-- 7. Fix for section 4 (found 2026-12-17 verification):
--    a column-level REVOKE does not bite while anon holds a
--    table-level SELECT grant. Replace it with explicit
--    column grants for every column EXCEPT download_url.
-- ============================================================
revoke select on public.design_downloads from anon;
grant select (
  id, slug, title, description, keywords, category,
  preview_url, hidden, created_at, updated_at
) on public.design_downloads to anon;
