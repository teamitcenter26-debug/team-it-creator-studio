-- Admission applications: public insert for the in-site form
-- (owner, voice call 2026-12-06 ~14:35–14:40): the admission form now
-- lives on our own website at /admission/apply — the Google Form is
-- dropped completely. A student submits as a signed-out visitor
-- (anon key; signed-in visitors use the authenticated role), so the
-- table must accept INSERT from anon + authenticated.
--
-- WHY THIS IS NEEDED: supabase-admission-applications.sql deliberately
-- had NO insert policy and NO insert grant — only the service-role
-- sync script wrote rows. Without this file, a signed-out visitor's
-- insert fails (RLS 42501) and the form shows its error message.
--
-- SECURITY: this policy opens INSERT only, and only for new PENDING
-- rows (with check status = 'pending' — nobody can insert an already
-- approved row). It does NOT open SELECT or UPDATE: only the owner
-- can read and approve/reject (the owner-only policies from the
-- original file stay in force), and nobody can delete. The in-site
-- form sends google_response_id as "site-<uuid>" — the sync script's
-- dedupe key, so site rows never collide with old Google responses.
--
-- ONE-TIME SETUP — run this in the Supabase dashboard (SQL Editor).
-- DO NOT RUN without the owner's separate approval.
-- Safe to re-run: policy uses "drop if exists" first.

drop policy if exists "Anyone can submit an admission application" on public.admission_applications;
create policy "Anyone can submit an admission application"
  on public.admission_applications for insert
  to anon, authenticated
  with check (status = 'pending');

grant insert on public.admission_applications to anon, authenticated;
