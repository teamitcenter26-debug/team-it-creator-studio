-- Team IT Creator Studio — contributor API keys (CH-12, Gate 1 / P5).
--
-- GATE 2 STATUS (2026-12-07): Gate 2 is APPROVED (A5 — run this SQL;
-- A18 — Vault master key, D9). This file was verified complete and
-- correct in Gate 2 and is READY TO RUN — but it has NOT been run:
-- this VM has no Supabase CLI and no access token, so it must be run
-- in the Supabase dashboard (SQL Editor, project
-- team-it-creator-studio, ref zytrenbezdmaexwvnnzp) by the owner or
-- an agent with dashboard access. Until it runs, the site keeps using
-- the labelled browser-localStorage interim (src/lib/apiKeyStore.ts).
--
-- WHAT THIS CREATES
--   contributor_api_keys — one row per contributor per provider
--     (UNIQUE (user_id, provider)), holding the contributor's own
--     key ENCRYPTED, never in plaintext. The plaintext key is never
--     stored anywhere in this database.
--   provider_proxy_usage — audit log for the provider-proxy Edge
--     Function: { provider, userId, timestamp, status, errorCode }
--     only. Never a request body, a decrypted key, or a full reply.
--
-- ENCRYPTION (pending A18 — Vault variant recommended, D9)
--   key_encrypted holds base64(iv || ciphertext), AES-256-GCM, one
--   256-bit master key in Supabase Vault under the name
--   `provider_proxy_master_key`. The master key is referenced BY NAME
--   in supabase/functions/provider-proxy/index.ts and is NEVER
--   created by this file. The decrypt step runs inside the Edge
--   Function with the service-role key; the column is never readable
--   as plaintext through any client role. If the owner confirms a
--   different mechanism under A18 (e.g. pgcrypto + env passphrase),
--   only the encrypt/decrypt step changes — this table does not.
--
-- DEC-3 LESSON — every grant is explicit here. A policy alone does
-- not substitute for a grant: a missing grant silently breaks the
-- feature (or silently exposes it). `anon` is revoked outright.

-- ---------------------------------------------------------------------
-- Table: contributor_api_keys
-- ---------------------------------------------------------------------
create table if not exists public.contributor_api_keys (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  provider text not null check (provider in ('gemini', 'mistral', 'openai')),
  -- Encrypted key bytes: base64(iv || ciphertext), AES-256-GCM.
  -- NEVER a plaintext key. The Edge Function decrypts in memory only.
  key_encrypted text not null,
  -- Last 4 characters only, for masked display ("…••••" + last 4).
  -- The UI renders ONLY this — never a full key.
  key_last4 text not null check (char_length(key_last4) = 4),
  status text not null default 'untested'
    check (status in ('untested', 'connected', 'failed')),
  last_tested_at timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, provider)
);

comment on table public.contributor_api_keys is
  'Contributor''s own provider API keys, encrypted at rest. One row per contributor per provider. Plaintext keys are never stored.';
comment on column public.contributor_api_keys.key_encrypted is
  'base64(iv || ciphertext), AES-256-GCM, master key in Supabase Vault (provider_proxy_master_key). Decrypted in memory only by the provider-proxy Edge Function.';
comment on column public.contributor_api_keys.key_last4 is
  'Last 4 characters of the key, for masked display only.';

create index if not exists contributor_api_keys_user_id_idx
  on public.contributor_api_keys (user_id);

-- ---------------------------------------------------------------------
-- Row Level Security — a contributor sees ONLY their own rows.
-- ---------------------------------------------------------------------
alter table public.contributor_api_keys enable row level security;

drop policy if exists "contributors manage own api keys" on public.contributor_api_keys;
create policy "contributors manage own api keys"
  on public.contributor_api_keys
  for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Explicit grants (a policy alone does not substitute for a grant):
-- authenticated users may select/insert/update/delete ONLY their own
-- rows (the policy above scopes every operation to auth.uid());
-- the service role (Edge Function) may select (it loads the caller's
-- key by JWT sub); anon gets nothing.
grant select, insert, update, delete on public.contributor_api_keys to authenticated;
grant select on public.contributor_api_keys to service_role;
revoke all on public.contributor_api_keys from anon;

-- ---------------------------------------------------------------------
-- Table: provider_proxy_usage (audit log, T-SEC-5)
-- Only { provider, userId, timestamp, status, errorCode } — never a
-- request body, a decrypted key, or a full provider reply.
-- ---------------------------------------------------------------------
create table if not exists public.provider_proxy_usage (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  provider text not null check (provider in ('gemini', 'mistral', 'openai')),
  status text not null check (status in ('ok', 'error')),
  error_code text,
  created_at timestamptz not null default now()
);

comment on table public.provider_proxy_usage is
  'Audit log for the provider-proxy Edge Function. { provider, userId, timestamp, status, errorCode } only — never a request body, a key, or a full reply.';

create index if not exists provider_proxy_usage_user_created_idx
  on public.provider_proxy_usage (user_id, created_at desc);

alter table public.provider_proxy_usage enable row level security;

-- Contributors may read their OWN usage rows (so the Dashboard can
-- show their own call history); only the service role writes them.
drop policy if exists "contributors read own proxy usage" on public.provider_proxy_usage;
create policy "contributors read own proxy usage"
  on public.provider_proxy_usage
  for select
  to authenticated
  using (auth.uid() = user_id);

grant select on public.provider_proxy_usage to authenticated;
grant select, insert on public.provider_proxy_usage to service_role;
revoke all on public.provider_proxy_usage from anon;

-- ---------------------------------------------------------------------
-- Verification queries (run these AFTER the Gate 2 SQL run — commented
-- out here so this file is safe to review without executing anything).
-- ---------------------------------------------------------------------
-- -- 1. Table + columns exist
-- -- select column_name, data_type from information_schema.columns
-- --  where table_schema = 'public' and table_name = 'contributor_api_keys'
-- --  order by ordinal_position;
-- --
-- -- 2. RLS is on
-- -- select tablename, rowsecurity from pg_tables
-- --  where schemaname = 'public'
-- --    and tablename in ('contributor_api_keys', 'provider_proxy_usage');
-- --
-- -- 3. Grants are explicit (authenticated + service_role, anon revoked)
-- -- select grantee, privilege_type from information_schema.role_table_grants
-- --  where table_schema = 'public'
-- --    and table_name in ('contributor_api_keys', 'provider_proxy_usage')
-- --  order by table_name, grantee, privilege_type;
-- --
-- -- 4. T-SEC-1/2 (run as two test contributors A and B):
-- --    as A: select * from contributor_api_keys;  -- only A's rows
-- --    as A: update contributor_api_keys set status = 'failed'
-- --           where user_id = '<B user id>';       -- 0 rows affected
-- --    as A: delete from contributor_api_keys
-- --           where user_id = '<B user id>';       -- 0 rows affected
-- --
-- -- 5. Audit table accepts the proxy's insert shape
-- --    (service role only; run from the Edge Function, not here):
-- --    insert into provider_proxy_usage (user_id, provider, status, error_code)
-- --    values ('<test user id>', 'gemini', 'ok', null);
