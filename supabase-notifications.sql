-- Notifications (owner, voice call 2026-12-12 ~13:32-13:36)
-- PREPARED ONLY — do not run without the owner's explicit approval.
-- Run once in the Supabase Dashboard: SQL Editor -> New query -> paste -> Run.
--
-- Owner's order, two sides:
--  (a) STUDENT: paid/own students log in with email + password;
--      when the owner Send Backs their online OR offline admission
--      application for a mistake, a notification reaches that
--      student's account with his correction note, so on login
--      they understand what was wrong and can fix + resubmit.
--      (Inserted by the admin panel after a successful Send Back —
--      owner-only insert policy below; addressed by the
--      application's student_user_id and/or email.)
--  (b) ADMIN: a notification/message in the admin panel as soon
--      as a new online/offline application is submitted, so the
--      owner knows immediately. (Inserted by the database
--      triggers below — reliable even for signed-out submissions;
--      addressed to the owner email. A resubmission after Send
--      Back notifies the owner too.)
--
-- SECURITY:
--  * RLS on. A signed-in user can SELECT and mark-read (UPDATE)
--    only rows addressed to their own auth uid or their own JWT
--    email. Nobody can read anyone else's notifications.
--  * INSERT from the app is owner-only (the Send Back student
--    notification). The triggers run SECURITY DEFINER, so new-
--    application notifications are created without giving anon /
--    authenticated any insert right of their own.
--  * No DELETE policy/grant: notifications are never deleted
--    from the panel. Anon gets nothing.
--
-- Matching note: both admission forms collect an email; the
-- online form also links a login account (student_user_id), the
-- offline link is set when the student sets a password. An old
-- application with no email and no linked account cannot be
-- notified — the admin panel says so after Send Back.
--
-- Idempotent: safe to re-run.

-- 1. Table.
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_user_id uuid references auth.users(id),
  recipient_email text,
  kind text not null,
  title_en text not null,
  title_bn text not null,
  message_en text,
  message_bn text,
  link text,
  application_kind text check (application_kind in ('online', 'offline')),
  application_id uuid,
  is_read boolean not null default false,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  check (recipient_user_id is not null or recipient_email is not null)
);

create index if not exists notifications_recipient_user_idx
  on public.notifications (recipient_user_id, created_at desc);
create index if not exists notifications_recipient_email_idx
  on public.notifications (lower(recipient_email), created_at desc);

alter table public.notifications enable row level security;

-- 2. Policies: read + mark-read own rows only; insert owner-only.
drop policy if exists "Users can view their own notifications" on public.notifications;
create policy "Users can view their own notifications"
  on public.notifications for select
  to authenticated
  using (
    recipient_user_id = auth.uid()
    or lower(recipient_email) = lower(auth.jwt() ->> 'email')
  );

drop policy if exists "Users can mark their own notifications read" on public.notifications;
create policy "Users can mark their own notifications read"
  on public.notifications for update
  to authenticated
  using (
    recipient_user_id = auth.uid()
    or lower(recipient_email) = lower(auth.jwt() ->> 'email')
  )
  with check (
    recipient_user_id = auth.uid()
    or lower(recipient_email) = lower(auth.jwt() ->> 'email')
  );

drop policy if exists "Owner can insert notifications" on public.notifications;
create policy "Owner can insert notifications"
  on public.notifications for insert
  to authenticated
  with check ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com');

grant select, update, insert on public.notifications to authenticated;

-- 3. Admin notification on a NEW application (insert) and on a
--    RESUBMISSION after Send Back (status sent_back -> pending).
--    SECURITY DEFINER so the insert works for signed-out form
--    submissions; the function only ever writes one owner
--    notification row naming the student + mobile.
create or replace function public.notify_owner_new_application()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_kind text;
  v_course_en text;
  v_course_bn text;
  v_resubmitted boolean := false;
begin
  if tg_op = 'UPDATE' then
    if not (old.status = 'sent_back' and new.status = 'pending') then
      return new;
    end if;
    v_resubmitted := true;
  end if;

  if tg_table_name = 'admission_applications' then
    v_kind := 'online';
    v_course_en := 'Online Admission — Microstock Contributor Training';
    v_course_bn := 'অনলাইন ভর্তি — মাইক্রোস্টক কন্ট্রিবিউটর ট্রেনিং';
  else
    v_kind := 'offline';
    v_course_en := 'Offline Admission — Computer Basics with Graphics Design + AI Course';
    v_course_bn := 'অফলাইন ভর্তি — কম্পিউটার বেসিকস উইথ গ্রাফিক্স ডিজাইন + AI কোর্স';
  end if;

  insert into public.notifications (
    recipient_email, kind, title_en, title_bn,
    message_en, message_bn, link, application_kind, application_id
  ) values (
    'teamitcenter26@gmail.com',
    case
      when v_resubmitted then 'application_resubmitted'
      when v_kind = 'online' then 'new_online_application'
      else 'new_offline_application'
    end,
    case
      when v_resubmitted then 'Application resubmitted after correction'
      else 'New admission application received'
    end,
    case
      when v_resubmitted then 'সংশোধনের পর আবেদন আবার পাঠানো হয়েছে'
      else 'নতুন ভর্তির আবেদন এসেছে'
    end,
    v_course_en || ' — ' || new.name || ' (' || new.mobile || ')'
      || case when v_resubmitted
           then ' corrected their application and submitted it again.'
           else ' just submitted an application.' end,
    v_course_bn || ' — ' || new.name || ' (' || new.mobile || ')'
      || case when v_resubmitted
           then ' আবেদন সংশোধন করে আবার পাঠিয়েছেন।'
           else ' এখনই একটি আবেদন পাঠিয়েছেন।' end,
    null,
    v_kind,
    new.id
  );
  return new;
end;
$$;

drop trigger if exists notify_owner_new_online_application
  on public.admission_applications;
create trigger notify_owner_new_online_application
  after insert on public.admission_applications
  for each row execute function public.notify_owner_new_application();

drop trigger if exists notify_owner_resubmitted_online_application
  on public.admission_applications;
create trigger notify_owner_resubmitted_online_application
  after update of status on public.admission_applications
  for each row execute function public.notify_owner_new_application();

drop trigger if exists notify_owner_new_offline_application
  on public.offline_admission_applications;
create trigger notify_owner_new_offline_application
  after insert on public.offline_admission_applications
  for each row execute function public.notify_owner_new_application();

drop trigger if exists notify_owner_resubmitted_offline_application
  on public.offline_admission_applications;
create trigger notify_owner_resubmitted_offline_application
  after update of status on public.offline_admission_applications
  for each row execute function public.notify_owner_new_application();

-- Verification (read-only): table, policies, triggers, counts.
select table_name
from information_schema.tables
where table_schema = 'public' and table_name = 'notifications';

select policyname, cmd, roles
from pg_policies
where schemaname = 'public' and tablename = 'notifications'
order by policyname;

select trigger_name, event_object_table, event_manipulation
from information_schema.triggers
where trigger_schema = 'public'
  and trigger_name like 'notify_owner_%'
order by trigger_name;

select count(*) as notifications_total,
       count(*) filter (where not is_read) as notifications_unread
from public.notifications;
