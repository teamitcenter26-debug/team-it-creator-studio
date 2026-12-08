-- Master Prompt PDFs (owner, voice call 2026-12-07): the Master
-- Prompt box under the Prompt Engineering box works EXACTLY like
-- the All Niche box — the owner uploads PDF files from the admin
-- panel; students download them (short-lived signed URL, 1 hour).
-- The box keeps its name "Master Prompt" (owner, voice call
-- 2026-12-07 ~20:36: "প্রম্পটই থাকবে" — the name stays Master
-- Prompt; it is NOT renamed "All Niche").
-- This REPLACES the old text-prompt Master Prompt (table
-- master_prompts, title + prompt_text + Copy button). That table is
-- left in the database untouched — it is simply no longer read.
--
-- ONE-TIME SETUP — run this in the Supabase dashboard (SQL Editor).
-- Safe to re-run: create table / policy / bucket use if not exists /
-- drop if exists first, so nothing is duplicated or lost.
-- DO NOT RUN without the owner's separate approval.
--
-- SECURITY (same as niche_pdfs):
-- * master_prompt_pdfs rows are readable ONLY by the owner and by
--   signed-in users with an active plan (plan_active). The page
--   itself is behind the same ToolGate, so this is defence in depth.
-- * Only the owner can insert, update or delete rows.
-- * PDF files live in the PRIVATE bucket master-prompt-pdfs under a
--   random UUID name. Download uses a short-lived (1 hour) signed
--   URL. Creating that signed URL needs a SELECT policy on the
--   bucket, so the policy below allows it only for the owner and
--   for users with an active plan. The file paths are unguessable
--   UUIDs and are only ever listed for users the table policy
--   already allows to read.
--
-- NOTE: the free Storage plan is small — keep PDFs reasonably
-- sized; very large files are better split into smaller PDFs.

create table if not exists public.master_prompt_pdfs (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  file_path text not null,
  file_size integer,
  created_at timestamptz not null default now()
);

alter table public.master_prompt_pdfs enable row level security;

-- master_prompt_pdfs: owner, or any signed-in user with an active plan.
drop policy if exists "Owner and active plan users can view master prompt PDFs" on public.master_prompt_pdfs;
create policy "Owner and active plan users can view master prompt PDFs"
  on public.master_prompt_pdfs for select
  using (
    (auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com'
    or exists (
      select 1 from public.profiles
      where id = auth.uid()
        and plan_active
    )
  );

drop policy if exists "Owner can manage master prompt PDFs" on public.master_prompt_pdfs;
create policy "Owner can manage master prompt PDFs"
  on public.master_prompt_pdfs for all
  using ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com')
  with check ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com');

-- GRANTS (required — RLS policies alone are not enough; the
-- anon/authenticated roles also need table privileges).
-- No anon grant: the page is signed-in only (ToolGate).
grant select on public.master_prompt_pdfs to authenticated;
grant insert, update, delete on public.master_prompt_pdfs to authenticated;

-- PRIVATE Storage bucket for Master Prompt PDF files. Never public.
insert into storage.buckets (id, name, public)
values ('master-prompt-pdfs', 'master-prompt-pdfs', false)
on conflict (id) do nothing;

-- The owner manages the Master Prompt PDF files.
drop policy if exists "Owner can manage master prompt PDFs in storage" on storage.objects;
create policy "Owner can manage master prompt PDFs in storage"
  on storage.objects for all
  using (bucket_id = 'master-prompt-pdfs' and (auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com')
  with check (bucket_id = 'master-prompt-pdfs' and (auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com');

-- An active-plan user may create a signed URL (and download the PDF)
-- for a file in this bucket. The table policy above is what decides
-- who learns a file's path; the paths are random UUIDs.
drop policy if exists "Active plan users can read master prompt PDFs in storage" on storage.objects;
create policy "Active plan users can read master prompt PDFs in storage"
  on storage.objects for select
  using (
    bucket_id = 'master-prompt-pdfs'
    and (
      (auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com'
      or exists (
        select 1 from public.profiles
        where id = auth.uid()
          and plan_active
      )
    )
  );
