-- "Coming Soon" board for the Remove Background page (owner, 2026-12-02).
--
-- ONE-TIME SETUP — run this in the Supabase dashboard (SQL Editor).
-- It adds a single row to public.app_config, the table the admin
-- already uses for commission rate, minimum withdrawal and the Free
-- daily limit. The board defaults to SHOWN ("1"); the admin panel's
-- "Coming Soon" section then toggles it ("1" shown / "0" hidden)
-- with the existing owner-only UPDATE policy — no further SQL is
-- needed after this line. Safe to re-run: on conflict does nothing.

insert into public.app_config (key, value) values
  ('remove_background_coming_soon', '1')
on conflict (key) do nothing;
