# gemini-fallback Edge Function (owner decision 2026-12-03 ~18:06: FALLBACK; restored 2026-12-08)

When a paid-plan contributor's own Gemini key pool has failed with a
daily-quota error, generation tries the owner's paid Gemini key once,
server-side. The admin key is read here with the service-role key and
NEVER reaches a contributor's browser. Free-plan contributors never
take this path.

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
   supabase functions deploy gemini-fallback --project-ref zytrenbezdmaexwvnnzp
   ```
   No secrets need to be set: `SUPABASE_URL`, `SUPABASE_ANON_KEY` and
   `SUPABASE_SERVICE_ROLE_KEY` are injected automatically by the
   Supabase Edge Functions runtime.
4. Verify it answers (signed in as a paid contributor, from the browser
   console on the live site):
   ```js
   const { data } = await supabase.functions.invoke("gemini-fallback", {
     body: { instruction: "Say hello.", image: null },
   });
   // Before the owner's paid key is saved in /admin:
   //   { ok: false, status: 503, error: "key_not_set" }
   // After the key is saved:
   //   { ok: true, status: 200, data: { text: "...", model: "gemini-3.8-flash" } }
   ```

## Order — read before deploying anything

1. Run `supabase-gemini-fallback.sql` in the SQL Editor FIRST
   (creates the usage log table + the monthly cap row). The
   `gemini_api_key` row + its owner-only policies are already live
   (supabase-admin-gemini-key.sql ran 2026-12-03 ~18:10) — do not
   re-run that file's seed without its policies.
2. Deploy this function.
3. Deploy the rewired website code (the client fallback in
   src/lib/gemini.ts — callGeminiWithPoolAndFallback — + MetadataStudio).
   Until then nothing calls this function.
4. The owner saves his paid Gemini key in the Admin panel
   ("Gemini API key (Admin key — owner's paid key)"). Until the key
   is saved, the fallback answers `key_not_set` and contributors
   keep using only their own keys, exactly as before.

Deploying the website code before this function only makes the
fallback report "unreachable" — the contributor's own key still
works exactly as before.

## The monthly cap

- `app_config.gemini_fallback_monthly_cap` (default **500 calls/month**,
  set in /admin). Counts LOGGED attempts for the current UTC month
  (successes and failures that reached Google). Refused calls (no
  key, cap hit, not paid) are not logged and do not consume budget.
- A cap of `0` switches the fallback off entirely.
- If the usage table is missing (SQL not run), the function refuses
  every call instead of spending uncounted — that is the fail-closed
  signal that the deploy is incomplete.

## Local check

```bash
deno check supabase/functions/gemini-fallback/index.ts
```
(Deno 2.x. No local Supabase needed for the type check.)
