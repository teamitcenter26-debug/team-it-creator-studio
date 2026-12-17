-- Free Design + Blog page-view stats for the admin Overview
-- (owner, 2026-12-17): the owner wants to see in the Overview
-- panel how many visitors came to the Free Design Download
-- pages today, and the same for the Blog pages. The existing
-- visitor_stats table (supabase-visitor-stats.sql) stores one
-- row per visitor per day with only the day's FIRST path, so
-- it cannot count Free Design or Blog visitors reliably.
--
-- This table stores one row per page view on those two
-- sections only (paths under /free-design-downloads and
-- /blog; /api/page-view rejects everything else): the random
-- visitor_id (same localStorage UUID as visitor_stats — never
-- a fingerprint, never personal data), the page path, the
-- visitor's 2-letter country code (from Vercel's
-- x-vercel-ip-country header; only the code, never an IP),
-- and the Asia/Dhaka day (viewed_on, stamped by
-- /api/page-view). The admin panel counts DISTINCT
-- visitor_id per day/section as "visitors" and rows as
-- "page views".
--
-- ONE-TIME SETUP — run this in the Supabase dashboard (SQL
-- Editor). Safe to re-run: create table / index use if not
-- exists, policies are dropped and recreated, so nothing is
-- duplicated or lost.
-- DO NOT RUN without the owner's separate approval.
--
-- SECURITY (mirrors supabase-visitor-stats.sql):
-- * Anyone (signed in or not) may INSERT a page-view row —
--   the public site records views through /api/page-view
--   with the anon key. Only the random visitor_id, path,
--   2-letter country code and date are stored; no IP, no
--   user agent, no personal data of any kind.
-- * Nobody may SELECT except the owner
--   (teamitcenter26@gmail.com, signed in) — the admin
--   Overview panels read it. There is no public read.
-- * No UPDATE or DELETE policy: rows are append-only.

create table if not exists public.page_views (
  id bigint generated always as identity primary key,
  visitor_id uuid not null,
  path text not null,
  country text check (country is null or country ~ '^[A-Z]{2}$'),
  viewed_on date not null,
  created_at timestamptz not null default now()
);

create index if not exists page_views_viewed_on_idx
  on public.page_views (viewed_on desc);

create index if not exists page_views_country_viewed_on_idx
  on public.page_views (country, viewed_on desc);

create index if not exists page_views_path_viewed_on_idx
  on public.page_views (path, viewed_on desc);

alter table public.page_views enable row level security;

-- Public site records page views — anyone may insert a row.
drop policy if exists "Anyone can record a page view" on public.page_views;
create policy "Anyone can record a page view"
  on public.page_views for insert
  with check (true);

-- Owner only — the admin Overview panels read the counts.
drop policy if exists "Owner can view page views" on public.page_views;
create policy "Owner can view page views"
  on public.page_views for select
  using ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com');

-- GRANTS: /api/page-view records through the anon key, so
-- anon needs insert; the owner reads through the anon key
-- as a signed-in user, so authenticated needs select —
-- without them PostgREST returns 42501 and recording (or
-- the panels) fails silently (same missing-grant pattern
-- as visitor_stats, 2026-12-09).
grant insert on public.page_views to anon;
grant select on public.page_views to authenticated;

-- Verify (expect 6 rows):
select column_name, data_type
from information_schema.columns
where table_schema = 'public'
  and table_name = 'page_views'
  and column_name in ('id', 'visitor_id', 'path', 'country', 'viewed_on', 'created_at')
order by column_name;

-- Verify (expect 1 row; counts grow as visitors open
-- Free Design and Blog pages after this runs):
select count(*) as page_views from public.page_views;
