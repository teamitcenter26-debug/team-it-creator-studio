-- Team IT Creator Studio — Supabase setup
-- Run this once in the Supabase Dashboard: SQL Editor → New query → paste → Run.
-- It creates the profiles table (one row per contributor), the plan flag
-- the login gate reads, row-level security, and a trigger that creates
-- the profile automatically when a user signs up.

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  plan text,
  plan_active boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "Users can view own profile" on public.profiles;
create policy "Users can view own profile"
  on public.profiles for select using (auth.uid() = id);

drop policy if exists "Users can insert own profile" on public.profiles;
create policy "Users can insert own profile"
  on public.profiles for insert with check (auth.uid() = id);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles for update using (auth.uid() = id);

-- The trigger grants the Contributor Free Plan (plan 'Free',
-- plan_active = true, ৳0) to every new account right inside the
-- database — so the grant can never be lost by a failed browser
-- request. (Owner, 2026-11-30: a referral signup reached login with
-- no plan at all, because the grant lived only in the signup page
-- and failed silently. The signup page keeps its own grant as well,
-- as a second path, and now verifies it.)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
as $$
begin
  insert into public.profiles (id, full_name, plan, plan_active)
  values (new.id, new.raw_user_meta_data ->> 'full_name', 'Free', true)
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
