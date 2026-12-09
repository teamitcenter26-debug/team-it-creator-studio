-- Office-use fields for offline admission applications (owner, voice call
-- 2026-12-09 ~15:42 — "হ্যাঁ, অফিসের ঘর এডিট-সেভ চালু করো").
-- The admin must be able to EDIT the office section (ক্রমিক নং, গ্রহণকারীর
-- স্বাক্ষর, তারিখ) in the admin panel and have it SAVED into that student's
-- record, so the admin Print/PDF of that student shows the filled values.
-- These 3 columns are ADMIN-ONLY: students never see them.
-- Safe to run: ADD COLUMN IF NOT EXISTS, no existing data touched.
alter table public.offline_admission_applications
  add column if not exists office_serial_no text,
  add column if not exists office_receiver_signature text,
  add column if not exists office_date date;

-- Verify (expect 3 rows):
select column_name, data_type
from information_schema.columns
where table_schema = 'public'
  and table_name = 'offline_admission_applications'
  and column_name in ('office_serial_no', 'office_receiver_signature', 'office_date')
order by column_name;
