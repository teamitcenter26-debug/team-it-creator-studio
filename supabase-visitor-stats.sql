-- Daily visitor stats for the admin Overview graph (owner, voice
-- call 2026-12-09 ~21:17): the owner wants a graph at the top of
-- the admin Overview showing how many visitors come to the website
-- EACH DAY. Google Analytics is wired but inactive (no G-
-- measurement ID supplied), so the site counts visits itself
-- instead — no Google Analytics dependency, no measurement ID
-- needed. One row per visitor per day: a visitor_id (a random
-- UUID the browser generates once and keeps in localStorage —
-- never a fingerprint, never any personal data), the date
-- (visited_on, stamped in Asia/Dhaka time by /api/visit) and
-- the page path they landed on. The admin graph counts DISTINCT
-- visitor_id per day, so one visitor counts once per day no
-- matter how many pages they open or sessions they start.
--
-- ONE-TIME SETUP — run this in the Supabase dashboard (SQL Editor).
-- Safe to re-run: create table / policy use if not exists / drop if
-- exists first, so nothing is duplicated or lost.
-- DO NOT RUN without the owner's separate approval.
--
-- SECURITY:
-- * Anyone (signed in or not) may INSERT a visit row — the public
--   site records visits through /api/visit with the anon key.
--   Only the random visitor_id, the date and the page path are
--   stored; no IP, no user agent, no personal data of any kind.
-- * Nobody may SELECT except the owner (teamitcenter26@gmail.com,
--   signed in) — the admin panel graph reads it. There is no
--   public read of this table at all.
-- * No UPDATE or DELETE policy: rows are append-only; the owner
--   never edits or deletes visit rows from the site.

create table if not exists public.visitor_stats (
  id uuid primary key default gen_random_uuid(),
  visitor_id text not null,
  visited_on date not null,
  path text not null default '/',
  created_at timestamptz not null default now(),
  constraint visitor_stats_one_per_day unique (visitor_id, visited_on)
);

create index if not exists visitor_stats_visited_on_idx
  on public.visitor_stats (visited_on desc);

alter table public.visitor_stats enable row level security;

-- Public site records visits — anyone may insert a row.
drop policy if exists "Anyone can record a visit" on public.visitor_stats;
create policy "Anyone can record a visit"
  on public.visitor_stats for insert
  with check (true);

-- Owner only — the admin Overview graph reads the counts.
drop policy if exists "Owner can view visitor stats" on public.visitor_stats;
create policy "Owner can view visitor stats"
  on public.visitor_stats for select
  using ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com');

-- GRANTS: /api/visit records through the anon key, so anon needs
-- insert; the owner reads through the anon key as a signed-in
-- user, so authenticated needs select — without them PostgREST
-- returns 42501 and the recording (or the graph) fails silently
-- (same missing-grant pattern as the gemini_fallback_usage and
-- discount_codes fixes, 2026-12-03, and the student_photos fix,
-- 2026-12-09).
grant insert on public.visitor_stats to anon;
grant select on public.visitor_stats to authenticated;

-- Verify (expect 6 rows):
select column_name, data_type
from information_schema.columns
where table_schema = 'public'
  and table_name = 'visitor_stats'
  and column_name in ('id', 'visitor_id', 'visited_on', 'path', 'created_at')
order by column_name;

-- Verify (expect 1 row once the first visit is recorded):
select count(*) as visits from public.visitor_stats;
