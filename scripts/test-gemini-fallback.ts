/**
 * Simulated fallback harness for the admin-key fallback (owner
 * decision 2026-12-03 ~18:06: FALLBACK). No real key, no network,
 * no Supabase: global fetch is stubbed with scripted Gemini
 * responses, the fallback is a stubbed callback, and the Supabase
 * client is a fake — so the own-key-first, fallback-once rule can
 * be driven through rate-limit exhaustion, daily quota, a missing
 * admin key and a failing fallback on purpose.
 *
 * Run:
 *   npx tsc scripts/test-gemini-fallback.ts --module commonjs --target es2022 \
 *     --moduleResolution node --lib es2022,dom --skipLibCheck \
 *     --outDir /tmp/gemini-fallback-test
 *   node /tmp/gemini-fallback-test/scripts/test-gemini-fallback.js
 *
 * Expected: all tests PASS. The rate-limit-exhaustion tests use
 * real backoff waits (2s/4s/8s), so the whole run takes ~35s.
 */
import {
  callGeminiWithPoolAndFallback,
  clearKeyCooldownsForTests,
  GeminiQuotaError,
  type GeminiFallbackFn,
} from "../src/lib/gemini";
import {
  callAdminGeminiFallback,
  GeminiFallbackError,
} from "../src/lib/geminiFallback";
import {
  fallbackMonthStartIso,
  getFallbackMonthlyCap,
  getFallbackMonthlyUsage,
  setFallbackMonthlyCap,
} from "../src/lib/adminGeminiKey";

type Scripted = { status: number; body?: unknown; retryAfter?: string };
type Call = { url: string; auth: string | null };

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
    calls.push({ url, auth: init?.headers?.Authorization ?? null });
    const next = script.shift();
    if (!next) throw new Error(`fetch called with no scripted response left (url=${url})`);
    return mockResponse(next);
  };
}

const okGeminiBody = { candidates: [{ content: { parts: [{ text: "A red bicycle on a beach." }] } }] };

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

/** A stubbed fallback: counts how many times it was called, then succeeds or throws on demand. */
function makeMockFallback(result: { text?: string; error?: Error }): {
  state: { calls: number };
  fn: GeminiFallbackFn;
} {
  const state = { calls: 0 };
  const fn: GeminiFallbackFn = async () => {
    state.calls++;
    if (result.error) throw result.error;
    return { text: result.text ?? "A fallback bicycle on a beach.", model: "gemini-3.8-flash" };
  };
  return { state, fn };
}

/** Minimal stub of the Supabase client surface callAdminGeminiFallback uses: functions.invoke(). */
function fakeSupabaseInvoke(
  behaviour: { data: unknown; error: unknown } | Error | "never",
): unknown {
  return {
    functions: {
      invoke: async (_name: string, _opts: unknown) => {
        if (behaviour instanceof Error) throw behaviour;
        if (behaviour === "never") return new Promise(() => {});
        return behaviour;
      },
    },
  };
}

/** Minimal stub of the Supabase client surface the cap/usage helpers use. */
function fakeSupabaseAdmin(opts: { capValue: string | null; usageCount: number | null; updateRows: number }): unknown {
  return {
    from: (table: string) => {
      if (table === "gemini_fallback_usage") {
        return {
          select: (_cols: string, _opts?: unknown) => ({
            gte: async (_col: string, _val: string) =>
              opts.usageCount === null
                ? { count: null, error: { message: "relation does not exist" } }
                : { count: opts.usageCount, error: null },
          }),
        };
      }
      return {
        select: (_cols: string) => ({
          eq: (_col: string, _val: string) => ({
            maybeSingle: async () =>
              opts.capValue === null ? { data: null, error: null } : { data: { value: opts.capValue }, error: null },
          }),
        }),
        update: (_patch: unknown) => ({
          eq: (_col: string, _val: string) => ({
            select: async (_cols: string) => ({
              data: Array.from({ length: opts.updateRows }, () => ({ key: "gemini_fallback_monthly_cap" })),
              error: null,
            }),
          }),
        }),
      };
    },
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

  await test("own-key success: fallback is NOT called, usedFallback false", async () => {
    script = [{ status: 200, body: okGeminiBody }];
    const mock = makeMockFallback({});
    const r = await callGeminiWithPoolAndFallback(
      [{ id: "k1", key: "FREE1" }],
      "k1",
      "Describe this image.",
      null,
      mock.fn,
    );
    assert(r.text.includes("bicycle"), "text returned");
    assert(r.usedFallback === false, "usedFallback false");
    assert(mock.state.calls === 0, `fallback called ${mock.state.calls} times`);
    assert(calls.length === 1, `1 fetch call, got ${calls.length}`);
  });

  await test("own-key rate-limit exhaustion: fallback called exactly ONCE and succeeds", async () => {
    script = [
      { status: 429, body: rateLimitBody("GenerateRequestsPerMinutePerProject", "1s") },
      { status: 429, body: rateLimitBody("GenerateRequestsPerMinutePerProject", "1s") },
      { status: 429, body: rateLimitBody("GenerateRequestsPerMinutePerProject", "1s") },
      { status: 429, body: rateLimitBody("GenerateRequestsPerMinutePerProject", "1s") },
    ];
    const mock = makeMockFallback({ text: "Fallback saved this file." });
    const r = await callGeminiWithPoolAndFallback(
      [{ id: "k1", key: "FREE1" }],
      "k1",
      "Describe this image.",
      null,
      mock.fn,
    );
    assert(r.text === "Fallback saved this file.", "fallback text returned");
    assert(r.usedFallback === true, "usedFallback true");
    assert(r.usedKeyMasked === "Admin key", `usedKeyMasked=${r.usedKeyMasked}`);
    assert(mock.state.calls === 1, `fallback called ${mock.state.calls} times, expected exactly 1`);
    assert(calls.length === 4, `1 + 3 retries on own key, got ${calls.length}`);
  });

  await test("own-key daily-quota on all keys: fallback is used, no retry loop", async () => {
    script = [
      { status: 429, body: dailyBody() },
      { status: 429, body: dailyBody() },
    ];
    const mock = makeMockFallback({});
    const r = await callGeminiWithPoolAndFallback(
      [
        { id: "a", key: "FREE1" },
        { id: "b", key: "FREE2" },
      ],
      "a",
      "Describe this image.",
      null,
      mock.fn,
    );
    assert(r.usedFallback === true, "usedFallback true");
    assert(mock.state.calls === 1, `fallback called ${mock.state.calls} times`);
    assert(calls.length === 2, `2 own-key calls, got ${calls.length}`);
  });

  await test("no own keys saved: error, fallback is NOT called", async () => {
    const mock = makeMockFallback({});
    let caught: unknown = null;
    try {
      await callGeminiWithPoolAndFallback([], null, "Describe this image.", null, mock.fn);
    } catch (e) {
      caught = e;
    }
    assert(caught instanceof Error && caught.message === "No Gemini API key is saved.", `message=${(caught as Error)?.message}`);
    assert(mock.state.calls === 0, `fallback called ${mock.state.calls} times`);
    assert(calls.length === 0, `no fetch calls, got ${calls.length}`);
  });

  await test("fallback key_not_set: honest combined error, fallback called once", async () => {
    script = [{ status: 429, body: dailyBody() }];
    const mock = makeMockFallback({
      error: new GeminiFallbackError("The admin key is not set yet — ask the owner to save his paid Gemini key in the Admin panel.", "key_not_set"),
    });
    let caught: unknown = null;
    try {
      await callGeminiWithPoolAndFallback([{ id: "k1", key: "FREE1" }], "k1", "Describe this image.", null, mock.fn);
    } catch (e) {
      caught = e;
    }
    assert(caught instanceof Error, "throws");
    assert((caught as Error).message.includes("Your own key failed"), "names the own-key failure");
    assert((caught as Error).message.includes("admin key is not set"), "names the admin-key failure");
    assert(mock.state.calls === 1, `fallback called ${mock.state.calls} times`);
  });

  await test("fallback also rate-limited: combined error, exactly one fallback call", async () => {
    script = [
      { status: 429, body: rateLimitBody("GenerateRequestsPerMinutePerProject", "1s") },
      { status: 429, body: rateLimitBody("GenerateRequestsPerMinutePerProject", "1s") },
      { status: 429, body: rateLimitBody("GenerateRequestsPerMinutePerProject", "1s") },
      { status: 429, body: rateLimitBody("GenerateRequestsPerMinutePerProject", "1s") },
    ];
    const mock = makeMockFallback({
      error: new GeminiFallbackError("The admin key is being rate-limited by Google right now. Wait a little and try again.", "rate_limited"),
    });
    let caught: unknown = null;
    try {
      await callGeminiWithPoolAndFallback([{ id: "k1", key: "FREE1" }], "k1", "Describe this image.", null, mock.fn);
    } catch (e) {
      caught = e;
    }
    assert(caught instanceof Error, "throws");
    assert((caught as Error).message.includes("Your own key failed"), "names the own-key failure");
    assert((caught as Error).message.includes("admin key is being rate-limited"), "names the fallback failure");
    assert(mock.state.calls === 1, `fallback called ${mock.state.calls} times, no fallback-of-fallback`);
  });

  await test("user abort during own-key retry: AbortError, fallback NOT called", async () => {
    script = [{ status: 429, body: rateLimitBody("GenerateRequestsPerMinutePerProject", "30s") }];
    const controller = new AbortController();
    setTimeout(() => controller.abort(), 100);
    const mock = makeMockFallback({});
    let caught: unknown = null;
    try {
      await callGeminiWithPoolAndFallback(
        [{ id: "k1", key: "FREE1" }],
        "k1",
        "Describe this image.",
        null,
        mock.fn,
        controller.signal,
      );
    } catch (e) {
      caught = e;
    }
    assert(caught instanceof DOMException && caught.name === "AbortError", "AbortError thrown");
    assert(mock.state.calls === 0, `fallback called ${mock.state.calls} times`);
  });

  await test("fallback invoke: success envelope returns text + model", async () => {
    const r = await callAdminGeminiFallback(
      fakeSupabaseInvoke({ data: { ok: true, status: 200, data: { text: "Fallback text.", model: "gemini-3.8-flash" } }, error: null }) as never,
      "Describe this image.",
      null,
    );
    assert(r.text === "Fallback text.", `text=${r.text}`);
    assert(r.model === "gemini-3.8-flash", `model=${r.model}`);
  });

  await test("fallback invoke: key_not_set envelope becomes typed GeminiFallbackError", async () => {
    let caught: unknown = null;
    try {
      await callAdminGeminiFallback(
        fakeSupabaseInvoke({ data: { ok: false, status: 503, error: "key_not_set" }, error: null }) as never,
        "Describe this image.",
        null,
      );
    } catch (e) {
      caught = e;
    }
    assert(caught instanceof GeminiFallbackError, "typed error");
    assert((caught as GeminiFallbackError).code === "key_not_set", `code=${(caught as GeminiFallbackError).code}`);
    assert((caught as Error).message.includes("admin key is not set"), "plain-language message");
  });

  await test("fallback invoke: cap_exceeded envelope becomes typed error, no key leaked", async () => {
    let caught: unknown = null;
    try {
      await callAdminGeminiFallback(
        fakeSupabaseInvoke({
          data: { ok: false, status: 429, error: "cap_exceeded", detail: "The monthly fallback budget (500 calls) is used up." },
          error: null,
        }) as never,
        "Describe this image.",
        null,
      );
    } catch (e) {
      caught = e;
    }
    assert(caught instanceof GeminiFallbackError, "typed error");
    assert((caught as GeminiFallbackError).code === "cap_exceeded", `code=${(caught as GeminiFallbackError).code}`);
    assert(!(caught as Error).message.includes("AIza"), "no key material in the message");
  });

  await test("fallback invoke: invoke error and null client both become unreachable", async () => {
    let caught: unknown = null;
    try {
      await callAdminGeminiFallback(
        fakeSupabaseInvoke(new Error("network down")) as never,
        "Describe this image.",
        null,
      );
    } catch (e) {
      caught = e;
    }
    assert(caught instanceof GeminiFallbackError && (caught as GeminiFallbackError).code === "unreachable", "invoke error → unreachable");
    let caught2: unknown = null;
    try {
      await callAdminGeminiFallback(null, "Describe this image.", null);
    } catch (e) {
      caught2 = e;
    }
    assert(caught2 instanceof GeminiFallbackError && (caught2 as GeminiFallbackError).code === "unreachable", "null client → unreachable");
  });

  await test("fallback invoke: empty text from the function is an upstream error", async () => {
    let caught: unknown = null;
    try {
      await callAdminGeminiFallback(
        fakeSupabaseInvoke({ data: { ok: true, status: 200, data: { text: "   ", model: "gemini-3.8-flash" } }, error: null }) as never,
        "Describe this image.",
        null,
      );
    } catch (e) {
      caught = e;
    }
    assert(caught instanceof GeminiFallbackError && (caught as GeminiFallbackError).code === "upstream_error", "empty text → upstream_error");
  });

  await test("fallback invoke: user abort while waiting cancels (Stop is not trapped)", async () => {
    const controller = new AbortController();
    setTimeout(() => controller.abort(), 100);
    const start = Date.now();
    let caught: unknown = null;
    try {
      await callAdminGeminiFallback(
        fakeSupabaseInvoke("never") as never,
        "Describe this image.",
        null,
        controller.signal,
      );
    } catch (e) {
      caught = e;
    }
    assert(caught instanceof DOMException && caught.name === "AbortError", "AbortError thrown");
    assert(Date.now() - start < 5000, `aborted in ${Date.now() - start}ms`);
  });

  await test("cap helpers: read parses, 0 is a valid cap, missing/unparseable is null", async () => {
    const got = await getFallbackMonthlyCap(fakeSupabaseAdmin({ capValue: "500", usageCount: 0, updateRows: 1 }) as never);
    assert(got === 500, `got=${got}`);
    const zero = await getFallbackMonthlyCap(fakeSupabaseAdmin({ capValue: "0", usageCount: 0, updateRows: 1 }) as never);
    assert(zero === 0, `zero=${zero}`);
    const missing = await getFallbackMonthlyCap(fakeSupabaseAdmin({ capValue: null, usageCount: 0, updateRows: 1 }) as never);
    assert(missing === null, "null when missing");
    const bad = await getFallbackMonthlyCap(fakeSupabaseAdmin({ capValue: "abc", usageCount: 0, updateRows: 1 }) as never);
    assert(bad === null, "null when unparseable");
  });

  await test("cap helpers: save ok when the row exists, seedMissing when it does not", async () => {
    const ok = await setFallbackMonthlyCap(fakeSupabaseAdmin({ capValue: null, usageCount: 0, updateRows: 1 }) as never, 1000);
    assert(ok.ok === true, "save ok");
    const missing = await setFallbackMonthlyCap(fakeSupabaseAdmin({ capValue: null, usageCount: 0, updateRows: 0 }) as never, 1000);
    assert(missing.ok === false && missing.seedMissing === true, "seedMissing when 0 rows updated");
  });

  await test("usage helper: count returned, null when the table is missing", async () => {
    const used = await getFallbackMonthlyUsage(fakeSupabaseAdmin({ capValue: null, usageCount: 42, updateRows: 1 }) as never);
    assert(used === 42, `used=${used}`);
    const missing = await getFallbackMonthlyUsage(fakeSupabaseAdmin({ capValue: null, usageCount: null, updateRows: 1 }) as never);
    assert(missing === null, "null when table missing");
  });

  await test("month window starts on the 1st of the current UTC month", async () => {
    const start = fallbackMonthStartIso(new Date(Date.UTC(2026, 11, 15, 10, 30)));
    assert(start === "2026-12-01T00:00:00.000Z", `start=${start}`);
  });

  console.log(`\n${passed} passed, ${failed} failed`);
  if (failed > 0) process.exit(1);
}

void main();
