-- Guardian signature for offline admission (owner, voice call
-- 2026-12-09 ~19:13): the public form collects the guardian's
-- signature (small pad, or a photo of the signature on white paper
-- — auto-trimmed to the box, same rule as the student's) into
-- guardian_signature_data. The admin print sheet (page 3) shows it
-- in the "অভিভাবকের স্বাক্ষর" spot; blank when none was given.
-- Optional: the guardian may not be present when the student fills
-- the form, so the column is nullable and the form does not require
-- it.
--
-- Safe to re-run. No new grants: table-level grants already cover
-- anon INSERT and authenticated SELECT on this table.
alter table public.offline_admission_applications
  add column if not exists guardian_signature_data text;
