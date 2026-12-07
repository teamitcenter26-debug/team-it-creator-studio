/**
 * Simulated 429/503 harness for the Gemini/Mistral retry + pool-rotation
 * work (Phase A, owner 2026-12-03) and the admin Gemini key storage
 * (key control, owner 2026-12-03). No real key, no network: global
 * fetch is stubbed with scripted responses, and the Supabase client
 * is stubbed with a fake, so a batch can be driven through transient
 * 429s, daily-quota 429s and 503s on purpose.
 *
 * Gate 2 (CH-54/CH-55, 2026-12-07): the admin-key fallback is
 * REMOVED, so the two fallback tests ("upstream_timeout envelope…",
 * "non-2xx invoke error…") were deleted with the code they tested
 * (the deleted client fallback module) and replaced by two pool-only tests
 * for the new honest error. scripts/test-gemini-fallback.ts was
 * deleted for the same reason. Test count stays 26.
 *
 * Run:
 *   npx tsc scripts/test-gemini-retry.ts --module commonjs --target es2022 \
 *     --moduleResolution node --lib es2022,dom --skipLibCheck \
 *     --outDir /tmp/gemini-retry-test
 *   node /tmp/gemini-retry-test/scripts/test-gemini-retry.js
 *
 * Expected: all tests PASS. The retry tests use real backoff waits
 * (2s/4s/8s) plus cooldown waits, so the whole run takes ~90s.
 */
import {
  callGeminiWithPool,
  callGeminiWithPoolOnly,
  clearKeyCooldownsForTests,
  geminiRetryDelayMs,
  getKeyCooldownUntil,
  parseGeminiQuotaDetail,
  parseRetryAfterMs,
  setKeyCooldown,
  GeminiQuotaError,
  GeminiTimeoutError,
} from "../src/lib/gemini";
import { callMistralWithPool, MistralTimeoutError } from "../src/lib/mistral";
import { getAdminGeminiKey, setAdminGeminiKey } from "../src/lib/adminGeminiKey";

type Scripted = { status: number; body?: unknown; retryAfter?: string; throwTimeout?: boolean; throwAbort?: boolean };
type Call = { url: string; auth: string | null; googKey: string | null };

let calls: Call[] = [];
let script: Scripted[] = [];

function mockResponse(s: Scripted): unknown {
  return {
    ok: s.status >= 200 && s.status < 300,
    status: s.status,
    headers: {
      get: (name: string) => (name.toLowerCase() === "retry-after" ? (s.retryAfter ?? null) : null),
    },
    json: async () => s.body ?? {},
  };
}

function installFetch(): void {
  (globalThis as unknown as { fetch: unknown }).fetch = async (url: string, init?: { headers?: Record<string, string> }) => {
    calls.push({
      url,
      auth: init?.headers?.Authorization ?? null,
      googKey: init?.headers?.["x-goog-api-key"] ?? null,
    });
    const next = script.shift();
    if (!next) throw new Error(`fetch called with no scripted response left (url=${url})`);
    // A timeout aborts fetch with DOMException "TimeoutError"
    // ("signal timed out") — exactly what AbortSignal.timeout(60000)
    // produces in the browser. A user Cancel aborts with "AbortError".
    if (next.throwTimeout) throw new DOMException("signal timed out", "TimeoutError");
    if (next.throwAbort) throw new DOMException("Aborted", "AbortError");
    return mockResponse(next);
  };
}

const okGeminiBody = { candidates: [{ content: { parts: [{ text: "A red bicycle on a beach." }] } }] };
const okMistralBody = { choices: [{ message: { content: "A red bicycle on a beach." } }] };

/** A realistic per-minute 429: ErrorInfo + QuotaFailure + RetryInfo, as Google returns them. */
function rateLimitBody(quotaId: string, retryDelay = "1s"): unknown {
  return {
    error: {
      message: "Resource has been exhausted (e.g. check quota).",
      details: [
        {
          "@type": "type.googleapis.com/google.rpc.ErrorInfo",
          reason: "RATE_LIMIT_EXCEEDED",
          domain: "googleapis.com",
          metadata: { quotaId },
        },
        {
          "@type": "type.googleapis.com/google.rpc.QuotaFailure",
          violations: [{ quotaId, quotaMetric: "generativelanguage.googleapis.com/generate_content_free_tier_requests" }],
        },
        { "@type": "type.googleapis.com/google.rpc.RetryInfo", retryDelay },
      ],
    },
  };
}

/** A realistic daily-quota 429 (per-day quota id, no RetryInfo). */
function dailyBody(): unknown {
  return {
    error: {
      message:
        "You exceeded your current quota, please check your plan and billing details. Quota exceeded for metric generativelanguage.googleapis.com/generate_content_free_tier_requests and limit GenerateRequestsPerDayPerProject.",
      details: [
        {
          "@type": "type.googleapis.com/google.rpc.ErrorInfo",
          reason: "QUOTA_EXCEEDED",
          domain: "googleapis.com",
          metadata: { quotaId: "GenerateRequestsPerDayPerProject" },
        },
      ],
    },
  };
}

/** Which key a recorded call used: Gemini puts it in the x-goog-api-key header
 * (P5 moved it out of the ?key= URL param — the header must never appear in
 * a URL, so the old ?key= check is kept only as a legacy fallback),
 * Mistral in the Authorization header. */
function keyOf(call: Call): string {
  const m = /[?&]key=([^&]+)/.exec(call.url);
  if (m) return decodeURIComponent(m[1]!);
  if (call.googKey) return call.googKey;
  return (call.auth ?? "").replace(/^Bearer /, "");
}

/** Minimal stub of the Supabase client surface adminGeminiKey uses: from().select().eq().maybeSingle() and from().update().eq().select(). */
function fakeSupabase(opts: { storedValue: string | null; updateRows: number; updateError?: string }): unknown {
  return {
    from: (_table: string) => ({
      select: (_cols: string) => ({
        eq: (_col: string, _val: string) => ({
          maybeSingle: async () =>
            opts.storedValue === null
              ? { data: null, error: null }
              : { data: { value: opts.storedValue }, error: null },
        }),
      }),
      update: (_patch: unknown) => ({
        eq: (_col: string, _val: string) => ({
          select: async (_cols: string) =>
            opts.updateError
              ? { data: null, error: { message: opts.updateError } }
              : { data: Array.from({ length: opts.updateRows }, () => ({ key: "gemini_api_key" })), error: null },
        }),
      }),
    }),
  };
}

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(`assert failed: ${msg}`);
}

let passed = 0;
let failed = 0;

async function test(name: string, fn: () => Promise<void>): Promise<void> {
  clearKeyCooldownsForTests();
  calls = [];
  script = [];
  const start = Date.now();
  try {
    await fn();
    console.log(`PASS ${name} (${Date.now() - start}ms)`);
    passed++;
  } catch (e) {
    console.log(`FAIL ${name}: ${e instanceof Error ? e.message : String(e)}`);
    failed++;
  }
}

async function main(): Promise<void> {
  installFetch();

  await test("parse: per-minute 429 detail is rate-limit with RetryInfo delay", async () => {
    const r = parseGeminiQuotaDetail(rateLimitBody("GenerateRequestsPerMinutePerProject", "20s"));
    assert(r.kind === "rate-limit", `kind=${r.kind}`);
    assert(r.retryDelayMs === 20000, `retryDelayMs=${r.retryDelayMs}`);
  });

  await test("parse: per-day 429 detail is daily-quota", async () => {
    const r = parseGeminiQuotaDetail(dailyBody());
    assert(r.kind === "daily-quota", `kind=${r.kind}`);
  });

  await test("parse: message fallback (per day in text, no details)", async () => {
    const r = parseGeminiQuotaDetail({ error: { message: "Quota exceeded for requests per day." } });
    assert(r.kind === "daily-quota", `kind=${r.kind}`);
  });

  await test("parse: Retry-After + backoff delays", async () => {
    assert(parseRetryAfterMs("30s") === 30000, "30s");
    assert(parseRetryAfterMs("120") === 120000, "120");
    assert(parseRetryAfterMs(null) === null, "null");
    assert(geminiRetryDelayMs(0, null) === 2000, "attempt 0 = 2s");
    assert(geminiRetryDelayMs(1, null) === 4000, "attempt 1 = 4s");
    assert(geminiRetryDelayMs(2, null) === 8000, "attempt 2 = 8s");
    assert(geminiRetryDelayMs(0, 25000) === 25000, "Retry-After honoured");
    assert(geminiRetryDelayMs(2, 60000) === 30000, "capped at 30s");
  });

  await test("transient per-minute 429s then success on the SAME key (single key)", async () => {
    script = [
      { status: 429, body: rateLimitBody("GenerateRequestsPerMinutePerProject", "1s") },
      { status: 429, body: rateLimitBody("GenerateRequestsPerMinutePerProject", "1s") },
      { status: 200, body: okGeminiBody },
    ];
    const r = await callGeminiWithPool([{ id: "k1", key: "FREE1" }], "k1", "Describe this image.", null);
    assert(r.text.includes("bicycle"), "text returned");
    assert(r.retried === true, "retried flag set");
    assert(r.rotated === false, "no rotation on same key");
    assert(calls.length === 3, `3 fetch calls, got ${calls.length}`);
  });

  await test("daily-quota on first key moves to the next key WITHOUT retrying it", async () => {
    script = [
      { status: 429, body: dailyBody() },
      { status: 200, body: okGeminiBody },
    ];
    const r = await callGeminiWithPool(
      [
        { id: "a", key: "FREE1" },
        { id: "b", key: "FREE2" },
      ],
      "a",
      "Describe this image.",
      null,
    );
    assert(r.usedKeyId === "b", `used key b, got ${r.usedKeyId}`);
    assert(r.rotated === true, "rotated");
    assert(calls.length === 2, `2 fetch calls, got ${calls.length}`);
    assert(keyOf(calls[0]!) === "FREE1" && keyOf(calls[1]!) === "FREE2", "a tried once, then b");
  });

  await test("daily-quota on ALL keys throws daily-quota, exactly 1 call per key", async () => {
    script = [
      { status: 429, body: dailyBody() },
      { status: 429, body: dailyBody() },
    ];
    let caught: unknown = null;
    try {
      await callGeminiWithPool(
        [
          { id: "a", key: "FREE1" },
          { id: "b", key: "FREE2" },
        ],
        "a",
        "Describe this image.",
        null,
      );
    } catch (e) {
      caught = e;
    }
    assert(caught instanceof GeminiQuotaError, "throws GeminiQuotaError");
    assert((caught as GeminiQuotaError).kind === "daily-quota", `kind=${(caught as GeminiQuotaError).kind}`);
    assert(calls.length === 2, `2 fetch calls (no retries), got ${calls.length}`);
  });

  await test("rate-limit exhausted after retries waits out the cooldown and succeeds on one final attempt (single key)", async () => {
    // This is the 2026-12-06 CSV red-indicator fix: a per-minute 429
    // that survives the 3 backoff retries used to fail the file at
    // once (and stop the whole batch red after 6–7 files). Now the
    // pool waits out the key's short cooldown and tries once more —
    // the bucket refills while waiting — instead of failing.
    script = [
      { status: 429, body: rateLimitBody("GenerateRequestsPerMinutePerProject", "1s") },
      { status: 429, body: rateLimitBody("GenerateRequestsPerMinutePerProject", "1s") },
      { status: 429, body: rateLimitBody("GenerateRequestsPerMinutePerProject", "1s") },
      { status: 429, body: rateLimitBody("GenerateRequestsPerMinutePerProject", "1s") },
      { status: 200, body: okGeminiBody },
    ];
    const r = await callGeminiWithPool([{ id: "k1", key: "FREE1" }], "k1", "Describe this image.", null);
    assert(r.text.includes("bicycle"), "text returned on the final attempt");
    assert(r.retried === true, "retried flag set");
    assert(calls.length === 5, `1 + 3 retries + 1 final attempt = 5 calls, got ${calls.length}`);
  });

  await test("rate-limit still limited on the final attempt throws rate-limit, 5 calls, no endless loop", async () => {
    script = [
      { status: 429, body: rateLimitBody("GenerateRequestsPerMinutePerProject", "1s") },
      { status: 429, body: rateLimitBody("GenerateRequestsPerMinutePerProject", "1s") },
      { status: 429, body: rateLimitBody("GenerateRequestsPerMinutePerProject", "1s") },
      { status: 429, body: rateLimitBody("GenerateRequestsPerMinutePerProject", "1s") },
      { status: 429, body: rateLimitBody("GenerateRequestsPerMinutePerProject", "1s") },
    ];
    let caught: unknown = null;
    try {
      await callGeminiWithPool([{ id: "k1", key: "FREE1" }], "k1", "Describe this image.", null);
    } catch (e) {
      caught = e;
    }
    assert(caught instanceof GeminiQuotaError, "throws GeminiQuotaError");
    assert((caught as GeminiQuotaError).kind === "rate-limit", `kind=${(caught as GeminiQuotaError).kind}`);
    assert(calls.length === 5, `1 + 3 retries + 1 final attempt = 5 calls, got ${calls.length}`);
    assert(getKeyCooldownUntil("gemini:k1") > Date.now(), "key is cooling down afterwards");
  });

  await test("503 on primary model falls back to gemini-3.5-flash-lite and succeeds", async () => {
    script = [
      { status: 503, body: { error: { message: "The model is overloaded." } } },
      { status: 200, body: okGeminiBody },
    ];
    const r = await callGeminiWithPool([{ id: "k1", key: "FREE1" }], "k1", "Describe this image.", null);
    assert(r.text.includes("bicycle"), "text returned");
    assert(calls[0]!.url.includes("gemini-3.8-flash"), "first call used primary model");
    assert(calls[1]!.url.includes("gemini-3.5-flash-lite"), "second call used fallback model");
    assert(r.retried === false, "model switch is not a retry");
  });

  await test("TimeoutError then success on retry (same key) — the 2026-12-06 batch failure", async () => {
    // AbortSignal.timeout() aborts with DOMException "TimeoutError"
    // ("signal timed out"). Before this fix callGeminiText only
    // checked "AbortError", so the raw TimeoutError escaped and the
    // file failed after ONE 60s attempt with no retry at all.
    script = [{ status: 0, throwTimeout: true }, { status: 200, body: okGeminiBody }];
    const r = await callGeminiWithPool([{ id: "k1", key: "FREE1" }], "k1", "Describe this image.", null);
    assert(r.text.includes("bicycle"), "text returned");
    assert(r.retried === true, "retried flag set");
    assert(r.rotated === false, "no rotation on same key");
    assert(calls.length === 2, `2 fetch calls, got ${calls.length}`);
  });

  await test("TimeoutError on first key rotates to the next key after retries", async () => {
    script = [
      { status: 0, throwTimeout: true },
      { status: 0, throwTimeout: true },
      { status: 0, throwTimeout: true },
      { status: 0, throwTimeout: true },
      { status: 200, body: okGeminiBody },
    ];
    const r = await callGeminiWithPool(
      [
        { id: "a", key: "FREE1" },
        { id: "b", key: "FREE2" },
      ],
      "a",
      "Describe this image.",
      null,
    );
    assert(r.usedKeyId === "b", `used key b, got ${r.usedKeyId}`);
    assert(r.rotated === true, "rotated");
    assert(calls.length === 5, `4 timeout attempts on a + 1 on b = 5 calls, got ${calls.length}`);
  });

  await test("TimeoutError on all attempts throws GeminiTimeoutError with the friendly message", async () => {
    script = [
      { status: 0, throwTimeout: true },
      { status: 0, throwTimeout: true },
      { status: 0, throwTimeout: true },
      { status: 0, throwTimeout: true },
    ];
    let caught: unknown = null;
    try {
      await callGeminiWithPool([{ id: "k1", key: "FREE1" }], "k1", "Describe this image.", null);
    } catch (e) {
      caught = e;
    }
    assert(caught instanceof GeminiTimeoutError, "throws GeminiTimeoutError, not the raw TimeoutError");
    assert((caught as Error).message.includes("took too long"), `friendly message, got: ${(caught as Error).message}`);
    assert(!(caught as Error).message.includes("signal timed out"), "no raw browser text in the message");
    assert(calls.length === 4, `1 + 3 retries = 4 calls, got ${calls.length}`);
  });

  await test("AbortError from fetch is a user Cancel, not a timeout — throws at once, no retry", async () => {
    script = [{ status: 0, throwAbort: true }];
    let caught: unknown = null;
    try {
      await callGeminiWithPool([{ id: "k1", key: "FREE1" }], "k1", "Describe this image.", null);
    } catch (e) {
      caught = e;
    }
    assert(caught instanceof DOMException && caught.name === "AbortError", "AbortError propagates unchanged");
    assert(calls.length === 1, `1 fetch call, got ${calls.length}`);
  });

  await test("all keys cooling on a long (daily) cooldown throws daily-quota without fetching", async () => {
    setKeyCooldown("gemini:k1", Date.now() + 6 * 60 * 60 * 1000);
    let caught: unknown = null;
    try {
      await callGeminiWithPool([{ id: "k1", key: "FREE1" }], "k1", "Describe this image.", null);
    } catch (e) {
      caught = e;
    }
    assert(caught instanceof GeminiQuotaError, "throws GeminiQuotaError");
    assert((caught as GeminiQuotaError).kind === "daily-quota", "daily-quota kind");
    assert(calls.length === 0, `no fetch calls, got ${calls.length}`);
  });

  await test("short cooldown: second pass waits for it and retries the same key", async () => {
    setKeyCooldown("gemini:k1", Date.now() + 1500);
    script = [{ status: 200, body: okGeminiBody }];
    const start = Date.now();
    const r = await callGeminiWithPool([{ id: "k1", key: "FREE1" }], "k1", "Describe this image.", null);
    assert(r.text.includes("bicycle"), "text returned after waiting");
    assert(calls.length === 1, "1 fetch call");
    assert(Date.now() - start >= 1400, "waited for the cooldown");
  });

  await test("abort during a retry wait cancels quickly (Stop button is not trapped)", async () => {
    script = [{ status: 429, body: rateLimitBody("GenerateRequestsPerMinutePerProject", "30s") }];
    const controller = new AbortController();
    setTimeout(() => controller.abort(), 100);
    const start = Date.now();
    let caught: unknown = null;
    try {
      await callGeminiWithPool([{ id: "k1", key: "FREE1" }], "k1", "Describe this image.", null, controller.signal);
    } catch (e) {
      caught = e;
    }
    assert(caught instanceof DOMException && caught.name === "AbortError", "AbortError thrown");
    assert(Date.now() - start < 5000, `aborted in ${Date.now() - start}ms, not after the 30s wait`);
  });

  await test("Mistral: transient 429 then success on the same key", async () => {
    script = [
      { status: 429, body: { message: "Rate limit exceeded." }, retryAfter: "1" },
      { status: 200, body: okMistralBody },
    ];
    const r = await callMistralWithPool([{ id: "m1", key: "MISTRAL1" }], "m1", "Describe this image.", null);
    assert(r.text.includes("bicycle"), "text returned");
    assert(r.retried === true, "retried flag set");
    assert(calls.length === 2, `2 fetch calls, got ${calls.length}`);
    assert(keyOf(calls[0]!) === "MISTRAL1", "Bearer key used");
  });

  await test("Mistral: rate-limit exhausted after retries waits out the cooldown and succeeds on one final attempt", async () => {
    // Mirror of the Gemini CSV red-indicator fix (2026-12-06).
    script = [
      { status: 429, body: { message: "Rate limit exceeded." }, retryAfter: "1" },
      { status: 429, body: { message: "Rate limit exceeded." }, retryAfter: "1" },
      { status: 429, body: { message: "Rate limit exceeded." }, retryAfter: "1" },
      { status: 429, body: { message: "Rate limit exceeded." }, retryAfter: "1" },
      { status: 200, body: okMistralBody },
    ];
    const r = await callMistralWithPool([{ id: "m1", key: "MISTRAL1" }], "m1", "Describe this image.", null);
    assert(r.text.includes("bicycle"), "text returned on the final attempt");
    assert(r.retried === true, "retried flag set");
    assert(calls.length === 5, `1 + 3 retries + 1 final attempt = 5 calls, got ${calls.length}`);
  });

  await test("Mistral: TimeoutError then success on retry (same key)", async () => {
    // Same "TimeoutError" bug as Gemini: AbortSignal.timeout() aborts
    // with "TimeoutError", which callMistralText used to miss.
    script = [{ status: 0, throwTimeout: true }, { status: 200, body: okMistralBody }];
    const r = await callMistralWithPool([{ id: "m1", key: "MISTRAL1" }], "m1", "Describe this image.", null);
    assert(r.text.includes("bicycle"), "text returned");
    assert(r.retried === true, "retried flag set");
    assert(calls.length === 2, `2 fetch calls, got ${calls.length}`);
  });

  await test("Mistral: TimeoutError on first key rotates to the next key after retries", async () => {
    script = [
      { status: 0, throwTimeout: true },
      { status: 0, throwTimeout: true },
      { status: 0, throwTimeout: true },
      { status: 0, throwTimeout: true },
      { status: 200, body: okMistralBody },
    ];
    const r = await callMistralWithPool(
      [
        { id: "a", key: "MISTRAL1" },
        { id: "b", key: "MISTRAL2" },
      ],
      "a",
      "Describe this image.",
      null,
    );
    assert(r.usedKeyId === "b", `used key b, got ${r.usedKeyId}`);
    assert(r.rotated === true, "rotated");
    assert(calls.length === 5, `4 timeout attempts on a + 1 on b = 5 calls, got ${calls.length}`);
  });

  await test("Mistral: TimeoutError on all attempts throws MistralTimeoutError", async () => {
    script = [
      { status: 0, throwTimeout: true },
      { status: 0, throwTimeout: true },
      { status: 0, throwTimeout: true },
      { status: 0, throwTimeout: true },
    ];
    let caught: unknown = null;
    try {
      await callMistralWithPool([{ id: "m1", key: "MISTRAL1" }], "m1", "Describe this image.", null);
    } catch (e) {
      caught = e;
    }
    assert(caught instanceof MistralTimeoutError, "throws MistralTimeoutError, not the raw TimeoutError");
    assert((caught as Error).message.includes("took too long"), `friendly message, got: ${(caught as Error).message}`);
    assert(calls.length === 4, `1 + 3 retries = 4 calls, got ${calls.length}`);
  });

  await test("pool-only (Gate 2, CH-54): own-key failure names the failure and says no other key is available", async () => {
    // The admin-key fallback is REMOVED: when the contributor's own
    // key fails, the error must name the own-key failure and point
    // at API Key Settings — and must never mention the admin key.
    script = [{ status: 400 }];
    let caught: unknown = null;
    try {
      await callGeminiWithPoolOnly([{ id: "k1", key: "BADKEY" }], "k1", "Describe this image.", null);
    } catch (e) {
      caught = e;
    }
    assert(caught instanceof Error, "throws an Error");
    const msg = (caught as Error).message;
    assert(msg.startsWith("Your own key failed: Google rejected this API key"), `own-key failure named, got: ${msg}`);
    assert(msg.includes("Add or fix your key in API Key Settings — no other key is available."), `API Key Settings direction, got: ${msg}`);
    assert(!/admin key/i.test(msg), `no admin-key mention, got: ${msg}`);
    assert(calls.length === 1, `one own-key attempt only, no fallback call, got ${calls.length} calls`);
  });

  await test("pool-only (Gate 2, CH-54): empty pool tells the contributor to add a key in API Key Settings", async () => {
    let caught: unknown = null;
    try {
      await callGeminiWithPoolOnly([], null, "Describe this image.", null);
    } catch (e) {
      caught = e;
    }
    assert(caught instanceof Error, "throws an Error");
    const msg = (caught as Error).message;
    assert(msg.includes("No Gemini API key is saved."), `empty-pool message, got: ${msg}`);
    assert(msg.includes("API Key Settings"), `API Key Settings direction, got: ${msg}`);
    assert(!/admin key/i.test(msg), `no admin-key mention, got: ${msg}`);
    assert(calls.length === 0, `no call attempted with no key, got ${calls.length} calls`);
  });

  await test("admin Gemini key: read returns the stored key, null when missing", async () => {
    const got = await getAdminGeminiKey(fakeSupabase({ storedValue: "AIzaADMIN", updateRows: 1 }) as never);
    assert(got === "AIzaADMIN", `got=${got}`);
    const missing = await getAdminGeminiKey(fakeSupabase({ storedValue: null, updateRows: 1 }) as never);
    assert(missing === null, "null when missing");
  });

  await test("admin Gemini key: save ok when the row exists, seedMissing when it does not", async () => {
    const ok = await setAdminGeminiKey(fakeSupabase({ storedValue: null, updateRows: 1 }) as never, "AIzaADMIN");
    assert(ok.ok === true, "save ok");
    const missing = await setAdminGeminiKey(fakeSupabase({ storedValue: null, updateRows: 0 }) as never, "AIzaADMIN");
    assert(missing.ok === false && missing.seedMissing === true, "seedMissing when 0 rows updated");
    const errored = await setAdminGeminiKey(
      fakeSupabase({ storedValue: null, updateRows: 1, updateError: "permission denied" }) as never,
      "AIzaADMIN",
    );
    assert(errored.ok === false && errored.seedMissing === false, "error surfaces with seedMissing false");
  });

  console.log(`\n${passed} passed, ${failed} failed`);
  if (failed > 0) process.exit(1);
}

void main();
