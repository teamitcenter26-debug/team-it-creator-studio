-- Team IT Creator Studio — add a category to the scripts table
-- Run this once in the Supabase Dashboard: SQL Editor → New query → paste → Run.
-- Adds public.scripts.category ('vector' | 'photoshop') so the owner can
-- upload Vector and Photoshop scripts separately from the admin panel
-- (/admin), and contributors see them under separate tabs — Vector Scripts
-- and Photoshop Scripts — in the Script Collection (/vector-scripts).
-- Existing rows become 'vector'. No RLS/policy change is needed: the
-- existing policies (SELECT only for the owner or paid-plan users —
-- N9 fix, 2026-12-02; only teamitcenter26@gmail.com can
-- insert/update/delete) apply to the whole row, category included.
-- The website code already handles this column being absent: until this
-- file is run, uploads still work and every script shows under Vector.

alter table public.scripts
  add column if not exists category text not null default 'vector';

-- Backfill: every script uploaded before this file was run is Vector.
update public.scripts set category = 'vector' where category is null or category = '';

-- Only the two categories the Script Collection knows about.
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'scripts_category_check') then
    alter table public.scripts
      add constraint scripts_category_check check (category in ('vector', 'photoshop'));
  end if;
end $$;
