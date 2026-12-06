-- Seed the three Advance paid classes (owner, 2026-12-06 ~15:54, voice call).
-- One separate class each for Adobe Stock, Shutterstock and Dreamstime.
-- Prices set by the owner: Adobe Stock Advance ৳3,000, Shutterstock
-- Advance ৳2,000, Dreamstime Advance ৳1,000.
-- Run in the Supabase SQL Editor (project team-it-creator-studio,
-- ref zytrenbezdmaexwvnnzp) ONLY on the owner's explicit order.
-- Idempotent: each insert is skipped if a class with that title exists.

insert into public.paid_classes (title, description, price_bdt)
select 'Adobe Stock Advance', 'Advance class — Adobe Stock', 3000
where not exists (select 1 from public.paid_classes where title = 'Adobe Stock Advance');

insert into public.paid_classes (title, description, price_bdt)
select 'Shutterstock Advance', 'Advance class — Shutterstock', 2000
where not exists (select 1 from public.paid_classes where title = 'Shutterstock Advance');

insert into public.paid_classes (title, description, price_bdt)
select 'Dreamstime Advance', 'Advance class — Dreamstime', 1000
where not exists (select 1 from public.paid_classes where title = 'Dreamstime Advance');
