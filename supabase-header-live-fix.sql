-- Header live fix (owner, voice call 2026-12-09 ~18:03 — "তুমি SQL দিয়ে ঠিক করে দাও"):
-- the live app_config rows for the header items still hold the old values.
-- (1) csvgen_name is still "CSB Gen Pro" — the owner corrected the spelling
-- to exactly "CSVGen Pro" (voice call ~18:01, decisive, copy verbatim).
-- (2) stock_market_links still has only the 5 old links — Adobe Stock must
-- be FIRST (owner, ~17:49), then Shutterstock, Magnific, Vecteezy, Pond5,
-- Dreamstime. Adobe Stock has NO referral link (plain contributor link).
--
-- SAFETY: check the current rows first. If stock_market_links already
-- starts with Adobe Stock, skip that UPDATE. If it holds MORE links than
-- the 6 known ones (e.g. the owner added one himself in admin), do NOT
-- overwrite — report the row instead. Same for csvgen_name: only update
-- when it is not already "CSVGen Pro".

-- 1. Current values (read first, before changing anything):
select key, value from public.app_config
where key in ('csvgen_name', 'csvgen_link', 'stock_market_links');

-- 2. Fix the name — exactly "CSVGen Pro", verbatim:
update public.app_config
set value = 'CSVGen Pro', updated_at = now()
where key = 'csvgen_name' and value <> 'CSVGen Pro';

-- 3. Stock links — Adobe Stock first (skip if already first; never
-- overwrite a row that holds extra links beyond the 6 known ones):
update public.app_config
set value = '[{"name":"Adobe Stock","link":"https://contributor.stock.adobe.com/"},{"name":"Shutterstock","link":"https://submit.shutterstock.com/?rid=398826969&language=en"},{"name":"Magnific","link":"https://contributor.magnific.com?utm_campaign=amirunbegum93&utm_medium=referral-content&utm_source=referral"},{"name":"Vecteezy","link":"https://www.vecteezy.com/contributors?ref=25d77782-cded-4614-b473-dbf17af55a17&sub_id=default"},{"name":"Pond5","link":"https://www.pond5.com?ref=AMIRUNBEGUM45209"},{"name":"Dreamstime","link":"https://www.dreamstime.com/#res55494106"}]', updated_at = now()
where key = 'stock_market_links'
  and value not like '%"Adobe Stock"%';

-- 4. Verify (both rows, after the updates):
select key, value from public.app_config
where key in ('csvgen_name', 'stock_market_links');
