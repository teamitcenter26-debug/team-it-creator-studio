# tracker-search Edge Function (N2 fix)

Server-side proxy for the Adobe Stock Tracker and Shutterstock Tracker.
The shared Adobe API key and Shutterstock API token are read here with
the service-role key and NEVER reach a contributor's browser.

## What it needs to deploy

1. **Supabase CLI** on the machine that deploys it:
   `npm install -g supabase` (or download the binary from
   https://github.com/supabase/cli/releases).
2. **A Supabase access token** (Dashboard → Account → Access Tokens,
   or `supabase login` in a terminal). The token is NOT stored anywhere
   in this repo — the person deploying runs `supabase login` and pastes
   it there. Never paste the token into chat or a file.
3. From the repo root:
   ```bash
   supabase link --project-ref zytrenbezdmaexwvnnzp
   supabase functions deploy tracker-search --project-ref zytrenbezdmaexwvnnzp
   ```
   No secrets need to be set: `SUPABASE_URL`, `SUPABASE_ANON_KEY` and
   `SUPABASE_SERVICE_ROLE_KEY` are injected automatically by the
   Supabase Edge Functions runtime.
4. Verify it answers (signed in as any contributor, from the browser
   console on the live site):
   ```js
   const { data } = await supabase.functions.invoke("tracker-search", {
     body: { provider: "adobe", action: "status" },
   });
   // Expect: { ok: true, status: 200, data: { adobeKeySet, shutterstockTokenSet } }
   ```

## Order — read before deploying anything

1. Deploy this function FIRST.
2. Deploy the rewired website code (src/lib/trackerSearch.ts + the two
   tracker components) — it searches through this function.
3. ONLY THEN run supabase-tracker-keys-lockdown.sql in the SQL Editor.
   Running the lockdown first breaks tracker search: the old client
   code reads the keys from the browser, and the lockdown takes that
   read away.

## Local check

```bash
deno check supabase/functions/tracker-search/index.ts
```
(Deno 2.x. No local Supabase needed for the type check.)
