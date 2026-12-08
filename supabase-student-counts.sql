-- Public student counts for the homepage (owner, 2026-12-08 ~18:42-18:43,
-- voice call): the homepage shows JUST the numbers — how many students
-- admitted ONLINE and how many OFFLINE, plus the total altogether.
-- No names, no personal details, nothing else — only the three numbers.
-- Visitors (signed-out) must see them, and the numbers must update the
-- moment the owner approves a student in the admin panel (the homepage
-- reads them live from the database on every visit).
--
-- SOURCE OF TRUTH (approved students only):
--   Online  = rows with status = 'approved' in public.admission_applications
--             (Microstock Contributor Training — the admin's Approve sets
--             status = 'approved', see src/app/admin/page.tsx reviewApplication).
--   Offline = rows with status = 'approved' in
--             public.offline_admission_applications (table created live
--             2026-12-08; status check is ('pending', 'approved', 'rejected')).
-- Pending and rejected applications do NOT count.
--
-- ONE-TIME SETUP — run this in the Supabase dashboard (SQL Editor).
-- DO NOT RUN without the owner's separate approval.
-- Safe to re-run: create or replace + revoke/grant, so nothing is
-- duplicated or lost.
--
-- SECURITY: the function is SECURITY DEFINER (the two tables' SELECT is
-- owner-only by RLS, so a public read needs this path) — but it returns
-- ONLY the two counts as numbers. No names, no emails, no phone numbers,
-- no row contents of any kind ever leave the database through it.
-- search_path is pinned to public (same pattern as check_quota in
-- supabase-quota-enforcement.sql). EXECUTE is granted to anon +
-- authenticated because signed-out visitors must see the numbers.

create or replace function public.get_student_counts()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_online bigint;
  v_offline bigint;
begin
  select count(*) into v_online
    from public.admission_applications
    where status = 'approved';
  select count(*) into v_offline
    from public.offline_admission_applications
    where status = 'approved';
  return jsonb_build_object(
    'online', v_online,
    'offline', v_offline,
    'total', v_online + v_offline
  );
end;
$$;

revoke all on function public.get_student_counts() from public;
grant execute on function public.get_student_counts() to anon, authenticated;
