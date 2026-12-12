-- Team IT Creator Studio — Free-plan scripts (owner, 2026-12-10)
-- Run this once in the Supabase Dashboard: SQL Editor → New query → paste → Run.
-- PREPARED ONLY — do not run without the owner's explicit approval.
--
-- The owner moved 8 of the 9 uploaded scripts to the Free plan; only
-- "VectorPilot Pattern Generator" stays paid. The `is_free` flag marks
-- each row, and the SELECT policy below enforces the split:
--   * a FREE row (is_free = true) is readable only by a signed-in user
--     whose profile has plan_active = true — Free plan included;
--   * a PAID row is readable only by the owner or by a paid, active,
--     unexpired-plan contributor (same rule as before);
--   * signed-out visitors read NOTHING: the anon role has no SELECT
--     grant on public.scripts (see supabase-scripts.sql), so the
--     policy below is never even reached for them.
-- The admin panel toggles is_free per script (toggleScriptFree in
-- src/app/admin/page.tsx); new uploads keep defaulting to paid
-- (is_free = false). Do NOT touch the insert/update/delete policies
-- or the grants in this file.

alter table public.scripts add column if not exists is_free boolean not null default false;

-- Owner decision 2026-12-10: everything free except
-- "VectorPilot Pattern Generator" (1 paid, 8 free).
update public.scripts set is_free = true where title <> 'VectorPilot Pattern Generator';
update public.scripts set is_free = false where title = 'VectorPilot Pattern Generator';

drop policy if exists "Paid plan can view scripts" on public.scripts;
create policy "Paid plan can view scripts"
  on public.scripts for select using (
    (is_free and exists (select 1 from public.profiles where id = auth.uid() and plan_active))
    or (auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com'
    or exists (
      select 1 from public.profiles
      where id = auth.uid()
        and plan is not null
        and plan <> 'Free'
        and plan_active
        and (plan_expires_at is null or plan_expires_at > now())
    )
  );
