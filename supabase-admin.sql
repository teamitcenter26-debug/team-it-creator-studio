-- Team IT Creator Studio — admin dashboard access
-- Run this once in the Supabase Dashboard: SQL Editor → New query → paste → Run.
-- Lets ONLY the owner (teamitcenter26@gmail.com) view ALL contributor
-- profile rows, so the Admin dashboard (/admin) can list contributors.
-- Contributors still only see their own profile row, as before.
-- The payments owner policies already exist (supabase-payments.sql).

drop policy if exists "Owner can view all profiles" on public.profiles;
create policy "Owner can view all profiles"
  on public.profiles for select using ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com');
