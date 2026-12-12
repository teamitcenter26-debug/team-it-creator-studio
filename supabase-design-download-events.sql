-- Design download tracking + Admin dashboard stats (owner,
-- voice call 2026-12-12 ~19:49-19:52): every time a customer
-- downloads a design, the download is recorded, and the Admin
-- Panel home shows it first thing in graph form — students
-- admitted online + offline (today + total) and design
-- downloads (today + total), per-design counts and a recent-
-- downloads list. Each design's download count also shows
-- beside the design on its public page.
--
-- What this sets up:
-- * Table public.design_download_events — one row per
--   successful licensed download (slug + timestamp only; no
--   visitor identity is stored). Rows are written by the
--   /api/design-download route after the ad steps + license
--   acceptance, never for tokenless or refused requests.
-- * View public.design_download_counts — per-design totals
--   (slug + count only, no timestamps), readable by everyone
--   so the public design pages can show "N downloads".
-- * RLS: only the owner can read the raw events (Admin
--   dashboard recent list + charts). The download route runs
--   with the anon key (this codebase has no service-role
--   key), so anon gets a narrow INSERT-only policy; there is
--   no anon SELECT/UPDATE/DELETE on the events table.
--
-- SECURITY NOTE: anon INSERT means the raw events table can
-- be written by anyone who calls the API directly with a
-- slug-shaped value. The route itself only inserts after a
-- valid signed token + license acceptance for a real catalog
-- slug, and the worst case of direct-API abuse is inflated
-- download counts — no files, accounts or money are touched.
-- The slug length check below keeps junk rows out.
--
-- ONE-TIME SETUP — run this in the Supabase dashboard (SQL
-- Editor). Safe to re-run. DO NOT RUN without the owner's
-- separate approval.
--
-- The website code already degrades gracefully before this
-- runs: downloads work exactly as before (logging silently
-- skips), design pages hide the count, and the Admin
-- dashboard shows a setup-needed note for the download
-- figures while admission figures keep working.

-- One row per successful licensed design download.
create table if not exists public.design_download_events (
  id uuid primary key default gen_random_uuid(),
  slug text not null check (char_length(slug) between 1 and 120),
  created_at timestamptz not null default now()
);

-- Per-design history (recent list, per-design counts).
create index if not exists design_download_events_slug_created_idx
  on public.design_download_events (slug, created_at desc);

-- Time-ordered scans (today counts, 14-day chart, recent 10).
create index if not exists design_download_events_created_idx
  on public.design_download_events (created_at desc);

alter table public.design_download_events enable row level security;

-- Only the owner reads raw events (Admin dashboard).
drop policy if exists "Owner can view download events" on public.design_download_events;
create policy "Owner can view download events"
  on public.design_download_events for select
  using ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com');

-- The download route inserts with the anon key after a valid
-- token + license check (see the security note above).
-- Insert-only: no anon select/update/delete.
drop policy if exists "Download route can record downloads" on public.design_download_events;
create policy "Download route can record downloads"
  on public.design_download_events for insert
  with check (char_length(slug) between 1 and 120);

-- Grants matching the policies above.
grant insert on public.design_download_events to anon, authenticated;
grant select on public.design_download_events to authenticated;

-- Per-design totals for the public design pages and the
-- Admin lists. Counts only — event timestamps stay private
-- behind the owner-only policy above. The view runs with its
-- owner's rights, so anon can read totals without any access
-- to the events table itself.
create or replace view public.design_download_counts as
  select slug, count(*)::bigint as downloads
  from public.design_download_events
  group by slug;

grant select on public.design_download_counts to anon, authenticated;

-- Verify (expect 1 row: design_download_events, 3 columns):
select table_name, count(*) as columns
from information_schema.columns
where table_schema = 'public' and table_name = 'design_download_events'
group by table_name;

-- Verify (expect 2 rows: owner select + route insert on
-- public.design_download_events):
select policyname, cmd, qual, with_check
from pg_policies
where schemaname = 'public' and tablename = 'design_download_events'
order by cmd, policyname;

-- Verify (expect insert for anon + authenticated, select for
-- authenticated only — no anon read on the events table):
select grantee, privilege_type
from information_schema.role_table_grants
where table_schema = 'public' and table_name = 'design_download_events'
order by grantee, privilege_type;

-- Verify (expect select for anon + authenticated on the
-- counts view):
select grantee, privilege_type
from information_schema.role_table_grants
where table_schema = 'public' and table_name = 'design_download_counts'
order by grantee, privilege_type;

-- Verify (expect 0 rows before the first download; after
-- downloads happen, one row per downloaded design):
select slug, downloads
from public.design_download_counts
order by downloads desc, slug
limit 10;
