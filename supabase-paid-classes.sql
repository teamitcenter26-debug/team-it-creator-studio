-- Paid Classes (owner, 2026-12-06 ~13:32): video classes students pay
-- for with bKash. The owner creates classes, sets and changes their
-- prices, adds videos (file upload or YouTube link) and approves each
-- student's bKash payment in the admin panel. Only after approval does
-- the class unlock FOR THAT STUDENT (one class_access row) so they can
-- watch its videos online from home. Unapproved students never see a
-- video player or a video URL.
--
-- ONE-TIME SETUP — run this in the Supabase dashboard (SQL Editor).
-- Safe to re-run: create table / policy / trigger use if not exists /
-- drop if exists first, so nothing is duplicated or lost.
-- DO NOT RUN without the owner's separate approval.
--
-- SECURITY:
-- * paid_classes is public metadata (title, description, price) — the
--   homepage, /paid-classes and the student dashboard all show it.
-- * paid_class_videos rows are readable ONLY by the owner and by
--   students who have a class_access grant for that class. The YouTube
--   video ID of an Unlisted video is never visible to anyone else.
-- * class_payments: a student may insert ONLY their own row, and only
--   with status 'pending'. Only the owner may approve/reject.
-- * class_access grants are written ONLY by the owner (the admin panel
--   writes one when a payment is approved). A student can never grant
--   themself access.
-- * Uploaded video files live in the PRIVATE bucket paid-class-videos.
--   Playback uses short-lived (1 hour) signed URLs. The Storage SELECT
--   policy lets an approved student create a signed URL only for files
--   whose first path segment is a class they have access to.
--
-- NOTE: the free Storage plan is small — long videos are better as
-- YouTube (Unlisted) links, which need no Storage at all.

create table if not exists public.paid_classes (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null default '',
  price_bdt integer not null default 0 check (price_bdt >= 0),
  video_count integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.paid_class_videos (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.paid_classes (id) on delete cascade,
  kind text not null check (kind in ('upload', 'youtube')),
  title text not null,
  storage_path text,
  youtube_video_id text,
  description text not null default '',
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.class_payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  class_id uuid not null references public.paid_classes (id) on delete cascade,
  email text,
  amount_bdt integer not null,
  sender_bkash_number text not null,
  trx_id text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);

create table if not exists public.class_access (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  class_id uuid not null references public.paid_classes (id) on delete cascade,
  payment_id uuid references public.class_payments (id) on delete set null,
  granted_at timestamptz not null default now(),
  unique (user_id, class_id)
);

-- Keep paid_classes.video_count in step with the videos table.
create or replace function public.refresh_paid_class_video_count()
returns trigger
language plpgsql
security definer
as $$
begin
  update public.paid_classes
  set video_count = (
    select count(*) from public.paid_class_videos
    where class_id = coalesce(new.class_id, old.class_id)
  )
  where id = coalesce(new.class_id, old.class_id);
  return coalesce(new, old);
end;
$$;

drop trigger if exists paid_class_videos_count_trigger on public.paid_class_videos;
create trigger paid_class_videos_count_trigger
  after insert or delete on public.paid_class_videos
  for each row execute function public.refresh_paid_class_video_count();

alter table public.paid_classes enable row level security;
alter table public.paid_class_videos enable row level security;
alter table public.class_payments enable row level security;
alter table public.class_access enable row level security;

-- paid_classes: public metadata — anyone may read it.
drop policy if exists "Anyone can view paid classes" on public.paid_classes;
create policy "Anyone can view paid classes"
  on public.paid_classes for select
  using (true);

drop policy if exists "Owner can manage paid classes" on public.paid_classes;
create policy "Owner can manage paid classes"
  on public.paid_classes for all
  using ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com')
  with check ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com');

-- paid_class_videos: owner, or a student with access to that class.
drop policy if exists "Owner and approved students can view class videos" on public.paid_class_videos;
create policy "Owner and approved students can view class videos"
  on public.paid_class_videos for select
  using (
    (auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com'
    or exists (
      select 1 from public.class_access
      where class_access.class_id = paid_class_videos.class_id
        and class_access.user_id = auth.uid()
    )
  );

drop policy if exists "Owner can manage class videos" on public.paid_class_videos;
create policy "Owner can manage class videos"
  on public.paid_class_videos for all
  using ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com')
  with check ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com');

-- class_payments: a student inserts only their own row, pending only.
drop policy if exists "Students can submit their own class payment" on public.class_payments;
create policy "Students can submit their own class payment"
  on public.class_payments for insert
  with check (user_id = auth.uid() and status = 'pending');

drop policy if exists "Owner and students can view class payments" on public.class_payments;
create policy "Owner and students can view class payments"
  on public.class_payments for select
  using (
    (auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com'
    or user_id = auth.uid()
  );

drop policy if exists "Owner can review class payments" on public.class_payments;
create policy "Owner can review class payments"
  on public.class_payments for update
  using ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com')
  with check ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com');

-- class_access: owner writes; owner or the student themself reads.
drop policy if exists "Owner can manage class access" on public.class_access;
create policy "Owner can manage class access"
  on public.class_access for all
  using ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com')
  with check ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com');

drop policy if exists "Students can view their own class access" on public.class_access;
create policy "Students can view their own class access"
  on public.class_access for select
  using (user_id = auth.uid());

-- GRANTS: the panels read/write through the anon key as signed-in
-- users, so authenticated needs these — without them PostgREST returns
-- 42501 and the lists fail silently (same missing-grant pattern as the
-- gemini_fallback_usage and discount_codes fixes, 2026-12-03).
-- anon needs SELECT on paid_classes only (public list page).
grant select on public.paid_classes to anon;
grant select, insert, update, delete on public.paid_classes to authenticated;
grant select, insert, update, delete on public.paid_class_videos to authenticated;
grant select, insert, update on public.class_payments to authenticated;
grant select, insert, update, delete on public.class_access to authenticated;

-- PRIVATE Storage bucket for uploaded class videos. Never public.
insert into storage.buckets (id, name, public)
values ('paid-class-videos', 'paid-class-videos', false)
on conflict (id) do nothing;

-- The owner manages the video files.
drop policy if exists "Owner can manage paid class videos in storage" on storage.objects;
create policy "Owner can manage paid class videos in storage"
  on storage.objects for all
  using (bucket_id = 'paid-class-videos' and (auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com')
  with check (bucket_id = 'paid-class-videos' and (auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com');

-- An approved student may create a signed URL (and play the video)
-- only for files whose first path segment is a class they have access
-- to. Uploaded paths are "<class_id>/<random-uuid>-<filename>".
drop policy if exists "Approved students can read their class videos in storage" on storage.objects;
create policy "Approved students can read their class videos in storage"
  on storage.objects for select
  using (
    bucket_id = 'paid-class-videos'
    and exists (
      select 1 from public.class_access
      where class_access.user_id = auth.uid()
        and class_access.class_id::text = split_part(storage.objects.name, '/', 1)
    )
  );
