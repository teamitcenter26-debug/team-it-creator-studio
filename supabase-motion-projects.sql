-- Team IT Creator Studio — Image-to-Motion project history.
--
-- Stores the motion PLAN + settings only. Finished videos are NEVER
-- stored here — they are downloaded to the user's computer and the
-- plan is what lets a project be reloaded later.
--
-- DO NOT RUN without the owner's explicit approval.

create table if not exists public.motion_projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  category text not null,
  plan jsonb not null default '{}'::jsonb,
  settings jsonb not null default '{}'::jsonb,
  status text not null default 'done',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.motion_projects enable row level security;

drop policy if exists "Owners can view their own motion projects" on public.motion_projects;
create policy "Owners can view their own motion projects" on public.motion_projects
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists "Owners can save their own motion projects" on public.motion_projects;
create policy "Owners can save their own motion projects" on public.motion_projects
  for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "Owners can update their own motion projects" on public.motion_projects;
create policy "Owners can update their own motion projects" on public.motion_projects
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Owners can delete their own motion projects" on public.motion_projects;
create policy "Owners can delete their own motion projects" on public.motion_projects
  for delete to authenticated using (auth.uid() = user_id);

-- Grants: an RLS policy alone is not enough — PostgREST returns 42501
-- without these (same pattern that broke gemini_fallback_usage and
-- discount_codes before).
grant select, insert, update, delete on public.motion_projects to authenticated;

-- Quick check after running (expected: 0 rows, no error):
--   select count(*) from public.motion_projects;
