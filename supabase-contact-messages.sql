-- Contact form messages (owner, 2026-12-02): the Contact page form used to
-- be a demo that sent nothing. This table makes it real — visitors send
-- a message, it is stored here, and the owner reads it in the admin
-- panel's "Contact messages" section. There is no email sending and no
-- reply feature; the owner replies directly by email or phone.
--
-- ONE-TIME SETUP — run this in the Supabase dashboard (SQL Editor).
-- Safe to re-run: create table / policy use if not exists / drop if
-- exists first, so nothing is duplicated or lost.
--
-- SECURITY: anyone (signed out) may INSERT one message — that is the
-- whole point of a public contact form — but the insert is checked
-- (name, email and message must be non-empty, with length caps), and
-- NOBODY except the owner may SELECT. There are no UPDATE or DELETE
-- policies and no update/delete grants, so a visitor cannot read,
-- change or erase anyone's message.

create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  message text not null,
  created_at timestamptz not null default now()
);

alter table public.contact_messages enable row level security;

drop policy if exists "Anyone can send a contact message" on public.contact_messages;
create policy "Anyone can send a contact message"
  on public.contact_messages for insert
  with check (
    char_length(btrim(name)) between 1 and 200
    and char_length(btrim(email)) between 1 and 254
    and char_length(btrim(message)) between 1 and 5000
  );

drop policy if exists "Owner can view contact messages" on public.contact_messages;
create policy "Owner can view contact messages"
  on public.contact_messages for select
  using ((auth.jwt() ->> 'email') = 'teamitcenter26@gmail.com');

-- GRANTS: insert for everyone (anon = signed-out visitors, authenticated
-- = signed-in contributors), select only for signed-in users — the
-- owner-only SELECT policy above is what actually lets the owner read.
-- No update/delete grant: messages are write-once.
grant insert on public.contact_messages to anon, authenticated;
grant select on public.contact_messages to authenticated;
