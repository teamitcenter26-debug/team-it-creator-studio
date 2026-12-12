-- Offline admission session picker (owner, voice call 2026-12-10 ~14:20):
-- the student chooses from which month to which month + year they
-- will take the course (e.g. January to June 2027). Months are stored
-- as English month names, the year as a number. Run this BEFORE the
-- session-picker code goes live: the form inserts these three columns,
-- so a missing column would make every submission fail.
alter table public.offline_admission_applications
  add column if not exists session_from_month text,
  add column if not exists session_to_month text,
  add column if not exists session_year integer;
