-- Master Prompt + All Niche PDFs (owner, voice call 2026-12-07): two
-- clickable boxes under the Prompt Engineering box on
-- /prompt-engineering.
-- * master_prompts: text prompts the owner adds from the admin panel;
--   contributors see them with a Copy button each.
-- * niche_pdfs: niche PDF files the owner uploads from the admin
--   panel; students download them (short-lived signed URL, 1 hour).
-- Both boxes sit inside the same ToolGate as Prompt Engineering —
-- any signed-in user with an active plan (Free included) can open
-- them.
--
-- ONE-TIME SETUP — run this in the Supabase dashboard (SQL Editor).
-- Safe to re-run: create table / policy / bucket use if not exists /
-- drop if exists first, so nothing is duplicated or lost.
-- DO NOT RUN without the owner's separate approval.
--
-- SECURITY:
-- * master_prompts / niche_pdfs rows are readable ONLY by the owner
--   and by signed-in users with an active plan (plan_active). The
--   page itself is behind the same ToolGate, so this is defence in
--   depth — the RLS alone already enforces it.
-- * Only the owner can insert, update or delete rows.
-- * Niche PDF files live in the PRIVATE bucket niche-pdfs under a
--   random UUID name. Download uses a short-lived (1 hour) signed
--   URL. Creating that signed URL needs a SELECT policy on the
--   bucket, so the policy below allows it only for the owner and
--   for users with an active plan. The file paths are unguessable
--   UUIDs and are only ever listed for users the table policy
--   already allows to read.
-- * No bucket is needed for Master Prompt (text only).
--
-- NOTE: the free Storage plan is small — keep niche PDFs reasonably
-- sized; very large files are better split into smaller PDFs.

create table if not exists public.master_prompts (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  prompt_text text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.niche_pdfs (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  file_path text not null,
  file_size integer,
  created_at timestamptz not null default now()
);

alter table public.master_prompts enable row level security;
alter table public.niche_pdfs enable row level security;

-- master_prompts: owner, or any signed-in user with an active plan.
drop policy if exists "Owner and active plan users can view master prompts" on public.master_prompts;
create policy "Owner and active plan users can view master prompts"
  on public.master_prompts for select
  using (
    (auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com'
    or exists (
      select 1 from public.profiles
      where id = auth.uid()
        and plan_active
    )
  );

drop policy if exists "Owner can manage master prompts" on public.master_prompts;
create policy "Owner can manage master prompts"
  on public.master_prompts for all
  using ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com')
  with check ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com');

-- niche_pdfs: owner, or any signed-in user with an active plan.
drop policy if exists "Owner and active plan users can view niche PDFs" on public.niche_pdfs;
create policy "Owner and active plan users can view niche PDFs"
  on public.niche_pdfs for select
  using (
    (auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com'
    or exists (
      select 1 from public.profiles
      where id = auth.uid()
        and plan_active
    )
  );

drop policy if exists "Owner can manage niche PDFs" on public.niche_pdfs;
create policy "Owner can manage niche PDFs"
  on public.niche_pdfs for all
  using ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com')
  with check ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com');

-- GRANTS (required — see supabase-scripts.sql: RLS policies alone are
-- not enough; the anon/authenticated roles also need table privileges).
-- No anon grant: the page is signed-in only (ToolGate).
grant select on public.master_prompts to authenticated;
grant insert, update, delete on public.master_prompts to authenticated;
grant select on public.niche_pdfs to authenticated;
grant insert, update, delete on public.niche_pdfs to authenticated;

-- PRIVATE Storage bucket for niche PDF files. Never public.
insert into storage.buckets (id, name, public)
values ('niche-pdfs', 'niche-pdfs', false)
on conflict (id) do nothing;

-- The owner manages the niche PDF files.
drop policy if exists "Owner can manage niche PDFs in storage" on storage.objects;
create policy "Owner can manage niche PDFs in storage"
  on storage.objects for all
  using (bucket_id = 'niche-pdfs' and (auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com')
  with check (bucket_id = 'niche-pdfs' and (auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com');

-- An active-plan user may create a signed URL (and download the PDF)
-- for a file in this bucket. The table policy above is what decides
-- who learns a file's path; the paths are random UUIDs.
drop policy if exists "Active plan users can read niche PDFs in storage" on storage.objects;
create policy "Active plan users can read niche PDFs in storage"
  on storage.objects for select
  using (
    bucket_id = 'niche-pdfs'
    and (
      (auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com'
      or exists (
        select 1 from public.profiles
        where id = auth.uid()
          and plan_active
      )
    )
  );
