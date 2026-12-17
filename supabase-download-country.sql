-- Download country logging (owner order, 2026-12-17): record
-- the visitor's country with every design download so the
-- Admin Panel can show which countries downloads come from.
--
-- What this does:
-- * Adds a nullable `country` column (ISO 3166-1 alpha-2,
--   e.g. 'US', 'BD') to public.design_download_events. Only
--   the 2-letter country code is stored — no IP address, no
--   visitor identity.
-- * The /api/design-download route fills it from Vercel's
--   x-vercel-ip-country header. Rows recorded before this
--   runs keep country = NULL and show as "Unknown" in the
--   Admin breakdown.
--
-- Grants: the events table's grants are TABLE-level
-- (supabase-design-download-events.sql: insert for anon +
-- authenticated, select for authenticated), so the new
-- column is covered automatically — no column-level grant
-- is needed. The grant statements are repeated below only
-- as harmless no-ops so this file is safe to run standalone.
-- RLS policies are unchanged: the insert policy constrains
-- the slug only, and the new column carries its own format
-- check so junk values cannot land.
--
-- ONE-TIME SETUP — run this in the Supabase dashboard (SQL
-- Editor). Safe to re-run. DO NOT RUN without the owner's
-- separate approval.
--
-- The website code already degrades gracefully before this
-- runs: the download route retries the recording insert
-- without the country column, so downloads keep recording
-- exactly as before, and the Admin country breakdown stays
-- hidden until the column exists.

-- The country code column (NULL = unknown / not recorded).
alter table public.design_download_events
  add column if not exists country text
  check (country is null or country ~ '^[A-Z]{2}$');

-- Country breakdown scans (Admin "Downloads by country").
create index if not exists design_download_events_country_created_idx
  on public.design_download_events (country, created_at desc);

-- Table-level grants already cover the new column; repeated
-- as no-ops for standalone safety (see header note).
grant insert on public.design_download_events to anon, authenticated;
grant select on public.design_download_events to authenticated;

-- Verify (expect 1 row: country, text, nullable):
select column_name, data_type, is_nullable
from information_schema.columns
where table_schema = 'public'
  and table_name = 'design_download_events'
  and column_name = 'country';

-- Verify (rows recorded before this setup show country NULL;
-- the with_country count grows as new downloads land):
select count(*) as total_rows,
       count(country) as with_country,
       count(*) - count(country) as unknown_country
from public.design_download_events;

-- Verify (the Admin breakdown's shape — top countries first):
select coalesce(country, 'Unknown') as country, count(*) as downloads
from public.design_download_events
group by country
order by downloads desc, country
limit 10;
