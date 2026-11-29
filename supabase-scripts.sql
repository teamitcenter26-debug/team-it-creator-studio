-- Team IT Creator Studio — Vector Scripts library table (admin upload)
-- Run this once in the Supabase Dashboard: SQL Editor → New query → paste → Run.
-- Stores Illustrator scripts the owner uploads from the admin panel
-- (/admin). Uploaded scripts appear in the Vector Scripts library
-- (/vector-scripts) for all contributors, merged with the 2 built-in
-- scripts. Contributors can only read; only the owner can insert,
-- update or delete.
-- NOTE: without the GRANTs at the bottom, PostgREST returns
-- "permission denied for table scripts" for everyone, even though the
-- RLS policies below are correct. RLS policies alone are not enough:
-- the anon/authenticated roles also need table privileges.

create table if not exists public.scripts (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text default '',
  code text not null,
  created_at timestamptz not null default now()
);

alter table public.scripts enable row level security;

drop policy if exists "Anyone can view scripts" on public.scripts;
create policy "Anyone can view scripts"
  on public.scripts for select using (true);

drop policy if exists "Owner can insert scripts" on public.scripts;
create policy "Owner can insert scripts"
  on public.scripts for insert with check ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com');

drop policy if exists "Owner can update scripts" on public.scripts;
create policy "Owner can update scripts"
  on public.scripts for update using ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com');

drop policy if exists "Owner can delete scripts" on public.scripts;
create policy "Owner can delete scripts"
  on public.scripts for delete using ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com');

-- GRANTS (required — see note at the top).
grant select on public.scripts to anon, authenticated;
grant insert, update, delete on public.scripts to authenticated;
