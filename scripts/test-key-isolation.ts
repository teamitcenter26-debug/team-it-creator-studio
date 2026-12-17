/**
 * Video Studio P5 key-isolation tests (CH-15, Gate 1 / P5).
 *
 * T-SEC-1…12 from the Final Master Report (Part 7 §7.4). Two parts:
 *
 *   Part A — headless-runnable NOW (this VM, no live DB, no deployed
 *   proxy): T-SEC-3 (bundle grep), T-SEC-4 (console/log grep),
 *   T-SEC-7 (error echo), T-SEC-8 (removal semantics), plus store
 *   checks for CH-42/CH-45. These must PASS.
 *
 *   Part B — Gate 2-dependent: T-SEC-1/2/5/6/9/11/12 need the live
 *   `contributor_api_keys` table (SQL A5) and/or the deployed
 *   provider proxy (A6). These are written but SKIP with a clear
 *   "PENDING Gate 2 (SQL A5 + deploy A6)" marker — never a faked pass.
 *   T-SEC-10 (fallback removal, A7) RUNS since Gate 2: the client
 *   removal (CH-54–CH-57) is done, so it greps src/ + scripts/ for
 *   the removed identifiers. (CH-58 Edge Function deletion is still
 *   deferred per A8, so supabase/ is out of that grep's scope.)
 *
 * All keys here are syntactically valid FAKES that providers reject
 * with 401 — never a real key. No real key value is ever written
 * into any test file, log, or report.
 *
 * Run:
 *   npm run build
 *   node scripts/test-key-isolation.ts
 *
 * (The script compiles the pure modules to /tmp with the project's
 * own tsc and imports the JS — same pattern as
 * scripts/test-template-score.ts Part A. No new packages, and no
 * `.ts`-extension imports, which break the Next build's type check.)
 * Exit 0 only when every runnable test passes (skips do not fail).
 */

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
/** Inside node_modules (gitignored) so the compiled providerProxy can
 * resolve @supabase/supabase-js from the repo's own node_modules —
 * /tmp cannot, and the test must not leave build artefacts in src/. */
const OUT_DIR = path.join(REPO, "node_modules/.cache/p5-key-test");

/** Syntactically valid FAKE keys — providers reject them with 401. Never real keys. */
const FAKE_GEMINI = "AIza" + "K".repeat(35);
const FAKE_GEMINI_2 = "AIza" + "M".repeat(35);
// Deleted-provider fakes (owner, 2026-12-17): used only to prove the
// legacy-storage cleanup removes them; no provider accepts them now.
const FAKE_MISTRAL = "mistral-fake-" + "K".repeat(30);
const FAKE_OPENAI = "sk-" + "K".repeat(48);

type TestResult = { id: string; status: "PASS" | "FAIL" | "SKIP"; detail: string };
const results: TestResult[] = [];
function record(id: string, status: TestResult["status"], detail: string): void {
  results.push({ id, status, detail });
  console.log(`${status} ${id} — ${detail}`);
}

function walkFiles(dir: string, out: string[] = [], exts: RegExp = /\.(js|mjs|html|json)$/): string[] {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) walkFiles(full, out, exts);
    else if (exts.test(entry)) out.push(full);
  }
  return out;
}

type KeyLibs = {
  readKeyPool: (provider: string, storage?: unknown) => { keys: { id: string; key: string }[]; activeId: string | null };
  saveKey: (provider: string, rawKey: string, storage?: unknown) => { ok: boolean; id?: string; error?: string };
  removeKey: (provider: string, id?: string | null, storage?: unknown) => void;
  getActiveKey: (provider: string, storage?: unknown) => string | null;
  setActiveKey: (provider: string, id: string, storage?: unknown) => void;
  getKeyStatus: (provider: string, storage?: unknown) => { status: string; lastTestedAt: string | null; lastError: string | null; dontStore: boolean };
  setDontStore: (provider: string, dontStore: boolean, storage?: unknown) => void;
  getMigrationPromptState: (storage?: unknown) => string;
  dismissMigrationPrompt: (storage?: unknown) => void;
  keyLast4: (key: string) => string;
  maskKeyLast4: (key: string) => string;
  createMemoryStorage: () => { getItem: (k: string) => string | null; setItem: (k: string, v: string) => void; removeItem: (k: string) => void };
  stripKeySubstrings: (text: string, secrets: (string | null | undefined)[]) => string;
  sanitizeProviderError: (message: string, secrets: (string | null | undefined)[]) => string;
  bulkImportGeminiKeys: (text: string, storage?: unknown) => { added: number; duplicates: number; invalid: number; fresh: string[] };
  cleanupLegacyProviderKeys: (storage?: unknown) => void;
};

async function loadLibs(): Promise<KeyLibs> {
  mkdirSync(OUT_DIR, { recursive: true });
  execFileSync(
    "./node_modules/.bin/tsc",
    [
      "src/lib/apiKeyStore.ts",
      "src/lib/providerProxy.ts",
      "src/lib/keyImport.ts",
      "--outDir",
      OUT_DIR,
      "--module",
      "nodenext",
      "--target",
      "es2022",
      "--moduleResolution",
      "nodenext",
      "--skipLibCheck",
    ],
    { cwd: REPO, stdio: "pipe" },
  );
  const store = (await import(pathToFileURL(path.join(OUT_DIR, "apiKeyStore.js")).href)) as KeyLibs;
  const proxy = (await import(pathToFileURL(path.join(OUT_DIR, "providerProxy.js")).href)) as KeyLibs;
  const keyImport = (await import(pathToFileURL(path.join(OUT_DIR, "keyImport.js")).href)) as KeyLibs;
  return { ...store, ...proxy, ...keyImport };
}

async function main(): Promise<number> {
  const libs = await loadLibs();

  // ---- T-SEC-3: key leakage into the frontend bundle ----
  const chunkDirs = [path.join(REPO, ".next/static"), path.join(REPO, ".next/server")];
  const chunks = chunkDirs.flatMap((d) => walkFiles(d));
  if (chunks.length === 0) {
    record("T-SEC-3", "SKIP", "PENDING build — no .next output found; run `npm run build` first, then re-run this script.");
  } else {
    const fakeValues = [FAKE_GEMINI, FAKE_GEMINI_2, FAKE_MISTRAL, FAKE_OPENAI];
    const hits: string[] = [];
    const realLooking = /(sk-[A-Za-z0-9]{20,}|AIza[A-Za-z0-9_-]{20,})/;
    for (const file of chunks) {
      const text = readFileSync(file, "utf8");
      for (const fake of fakeValues) {
        if (text.includes(fake)) hits.push(`${path.relative(REPO, file)} contains a fake test key value`);
      }
      const m = text.match(realLooking);
      if (m) hits.push(`${path.relative(REPO, file)} contains a real-looking key pattern: ${m[1].slice(0, 12)}…`);
    }
    record(
      "T-SEC-3",
      hits.length === 0 ? "PASS" : "FAIL",
      hits.length === 0
        ? `0 hits across ${chunks.length} built files (fake test key values + sk-/AIza real-looking patterns).`
        : hits.join(" | "),
    );
  }

  // ---- T-SEC-4: key in console / logs / analytics ----
  const keyModules = [
    "src/lib/apiKeyStore.ts",
    "src/lib/providerProxy.ts",
    "src/components/ApiKeySettings.tsx",
  ];
  const consoleHits: string[] = [];
  for (const rel of keyModules) {
    const text = readFileSync(path.join(REPO, rel), "utf8");
    const lines = text.split("\n");
    lines.forEach((line, i) => {
      if (/console\.(log|info|debug|warn|error)/.test(line) && !/^\s*\/\//.test(line)) {
        // console.error in providerProxy is for proxy availability only
        // (no key, no body) — allowed; anything logging a key is not.
        if (/key|secret|token|body|payload/i.test(line)) consoleHits.push(`${rel}:${i + 1}`);
      }
    });
  }
  const noConsoleInStore = ["src/lib/apiKeyStore.ts", "src/lib/providerProxy.ts"].every((rel) => {
    const text = readFileSync(path.join(REPO, rel), "utf8");
    return !/console\.log/.test(text);
  });
  record(
    "T-SEC-4",
    consoleHits.length === 0 && noConsoleInStore ? "PASS" : "FAIL",
    consoleHits.length === 0 && noConsoleInStore
      ? "0 console.log in apiKeyStore/providerProxy; 0 key/secret/token/body console calls in the key modules."
      : `hits: ${consoleHits.join(", ") || "none"}; no-console.log-in-store=${noConsoleInStore}`,
  );

  // ---- T-SEC-7: error messages do not echo the key ----
  const errWithKey = `Google rejected this API key (${FAKE_GEMINI}) — check it and try again. Tail ${FAKE_GEMINI.slice(-8)}.`;
  const cleaned = libs.stripKeySubstrings(errWithKey, [FAKE_GEMINI]);
  const tailLeak = cleaned.includes(FAKE_GEMINI) || cleaned.includes(FAKE_GEMINI.slice(-8));
  const sanitized = libs.sanitizeProviderError(`Provider rejected ${FAKE_MISTRAL}`, [FAKE_MISTRAL]);
  record(
    "T-SEC-7",
    !tailLeak && !sanitized.includes(FAKE_MISTRAL) && !sanitized.includes(FAKE_MISTRAL.slice(-8)) ? "PASS" : "FAIL",
    !tailLeak
      ? "Stripped error contains neither the full fake key nor its last 8 chars."
      : `Leak in stripped error: ${cleaned.slice(0, 120)}`,
  );

  // ---- T-SEC-8: removed key is never used again ----
  const mem = libs.createMemoryStorage();
  const saved = libs.saveKey("gemini", FAKE_GEMINI, mem);
  const presentBefore = libs.getActiveKey("gemini", mem) === FAKE_GEMINI;
  libs.removeKey("gemini", saved.ok ? saved.id ?? null : null, mem);
  const poolAfter = libs.readKeyPool("gemini", mem);
  const activeAfter = libs.getActiveKey("gemini", mem);
  const statusAfter = libs.getKeyStatus("gemini", mem);
  // "Don't store" session key: remove deletes the session copy too.
  libs.setDontStore("gemini", true, mem);
  libs.saveKey("gemini", FAKE_GEMINI_2, mem);
  const sessionPresent = libs.getActiveKey("gemini", mem) === FAKE_GEMINI_2;
  libs.removeKey("gemini", null, mem);
  const sessionGone = libs.getActiveKey("gemini", mem) === null;
  const masked = libs.maskKeyLast4(FAKE_GEMINI);
  const maskLeaks = masked.includes(FAKE_GEMINI) || masked.length > 12;
  record(
    "T-SEC-8",
    saved.ok && presentBefore && poolAfter.keys.length === 0 && activeAfter === null && statusAfter.status === "untested" && sessionPresent && sessionGone && !maskLeaks
      ? "PASS"
      : "FAIL",
    `saved=${saved.ok}, present-before-remove=${presentBefore}, pool-after=${poolAfter.keys.length}, active-after=${activeAfter}, status-after=${statusAfter.status}, session-present=${sessionPresent}, session-gone-after-remove=${sessionGone}, masked="${masked}" (last-4 only).`,
  );

  // ---- CH-45 store checks: shape validation + duplicates ----
  const mem2 = libs.createMemoryStorage();
  const badShape = libs.saveKey("gemini", "not-a-key", mem2);
  libs.saveKey("gemini", FAKE_GEMINI, mem2);
  const dup = libs.saveKey("gemini", FAKE_GEMINI, mem2);
  const last4 = libs.keyLast4(FAKE_GEMINI);
  record(
    "CH-45-A",
    !badShape.ok && !dup.ok && last4 === FAKE_GEMINI.slice(-4) ? "PASS" : "FAIL",
    `bad gemini shape refused=${!badShape.ok}, duplicate refused=${!dup.ok}, last4="${last4}".`,
  );

  // ---- CH-42 bulk import: duplicates skipped, per-line report ----
  const mem3 = libs.createMemoryStorage();
  libs.saveKey("gemini", FAKE_GEMINI, mem3);
  const imported = libs.bulkImportGeminiKeys([FAKE_GEMINI, FAKE_GEMINI_2, "not-a-key", "", FAKE_GEMINI_2].join("\n"), mem3);
  const pool3 = libs.readKeyPool("gemini", mem3);
  record(
    "CH-42-A",
    imported.added === 1 && imported.duplicates === 2 && imported.invalid === 1 && pool3.keys.length === 2 ? "PASS" : "FAIL",
    `added=${imported.added}, duplicates=${imported.duplicates}, invalid=${imported.invalid}, pool-size=${pool3.keys.length} (expected 1/2/1/2).`,
  );

  // ---- CH-45 migration prompt state ----
  const mem4 = libs.createMemoryStorage();
  const noneBefore = libs.getMigrationPromptState(mem4);
  libs.saveKey("gemini", FAKE_GEMINI, mem4);
  const pendingAfter = libs.getMigrationPromptState(mem4);
  libs.dismissMigrationPrompt(mem4);
  const dismissedAfter = libs.getMigrationPromptState(mem4);
  record(
    "CH-45-B",
    noneBefore === "none" && pendingAfter === "pending" && dismissedAfter === "dismissed" ? "PASS" : "FAIL",
    `no-key=${noneBefore}, with-local-key=${pendingAfter}, after-dismiss=${dismissedAfter}.`,
  );

  // ---- Legacy cleanup (owner, 2026-12-17): deleted providers' stored
  // keys are removed from the browser, Gemini untouched ----
  const mem5 = libs.createMemoryStorage();
  mem5.setItem("itcs_mistral_api_keys", JSON.stringify({ keys: [{ id: "m1", key: FAKE_MISTRAL }], activeId: "m1" }));
  mem5.setItem("itcs_openai_api_key", FAKE_OPENAI);
  mem5.setItem("itcs_active_provider", "mistral");
  mem5.setItem("itcs_api_key_status", JSON.stringify({ gemini: { status: "connected" }, mistral: { status: "connected" }, openai: { status: "failed" } }));
  libs.saveKey("gemini", FAKE_GEMINI, mem5);
  libs.cleanupLegacyProviderKeys(mem5);
  const legacyGone =
    mem5.getItem("itcs_mistral_api_keys") === null &&
    mem5.getItem("itcs_openai_api_key") === null &&
    mem5.getItem("itcs_active_provider") === null;
  const statusClean = !mem5.getItem("itcs_api_key_status")?.includes("mistral") && !mem5.getItem("itcs_api_key_status")?.includes("openai");
  const geminiKept = libs.getActiveKey("gemini", mem5) === FAKE_GEMINI;
  record(
    "LEGACY-CLEANUP",
    legacyGone && statusClean && geminiKept ? "PASS" : "FAIL",
    `mistral/openai/provider entries removed=${legacyGone}, status entries stripped=${statusClean}, gemini key kept=${geminiKept}.`,
  );

  // ---- Static half of T-SEC-6: no ?key= transmission in src/ ----
  // Comment lines are ignored — explanatory comments name the removed
  // vector; only live code (a fetch URL carrying ?key=) counts.
  const srcFiles = walkFiles(path.join(REPO, "src"), [], /\.(ts|tsx)$/);
  const keyParamHits = srcFiles.filter((f) => {
    const code = readFileSync(f, "utf8")
      .split("\n")
      .filter((line) => {
        const t = line.trim();
        return !t.startsWith("//") && !t.startsWith("*") && !t.startsWith("/*");
      })
      .join("\n");
    return code.includes("?key=");
  });
  record(
    "T-SEC-6-static",
    keyParamHits.length === 0 ? "PASS" : "FAIL",
    keyParamHits.length === 0
      ? "0 `?key=` occurrences in src/ (Gemini key now sent as x-goog-api-key header; proxy path never carries a key)."
      : `?key= still present in: ${keyParamHits.map((f) => path.relative(REPO, f)).join(", ")}`,
  );

  // ---- Gate 2-dependent tests: written, SKIPPED, never faked ----
  record("T-SEC-1", "SKIP", "PENDING Gate 2 (SQL A5) — contributor_api_keys table not created; RLS isolation needs the live table + two test accounts.");
  record("T-SEC-2", "SKIP", "PENDING Gate 2 (SQL A5) — UPDATE/DELETE on another contributor's row needs the live table.");
  record("T-SEC-5", "SKIP", "PENDING Gate 2 (deploy A6) — no provider-proxy function logs exist until the function is deployed.");
  record("T-SEC-6", "SKIP", "PENDING Gate 2 (deploy A6) — browser→proxy Network-tab check needs the deployed proxy; static half covered by T-SEC-6-static above.");
  record("T-SEC-9", "SKIP", "PENDING Gate 2 (deploy A6) — no-JWT 401 / free-plan 403 / wrong-provider 401 need the deployed proxy.");
  // T-SEC-10 RUNS NOW (Gate 2, A7): the fallback removal is done in
  // code (CH-54–CH-57), so the grep is a real check, not a skip. The
  // Edge Function deletion (CH-58/A8) is still deferred per the
  // migration plan — the function stays deployed-but-unreachable —
  // so this grep covers src/ + scripts/ only, not supabase/.
  {
    const fallbackHits: string[] = [];
    const srcFiles = walkFiles(path.join(REPO, "src"), [], /\.(ts|tsx)$/);
    const scriptFiles = walkFiles(path.join(REPO, "scripts"), [], /\.(ts|tsx)$/).filter(
      // This file itself holds the grep pattern literals, so it would
      // self-match — the checker is not the checked code.
      (f) => path.basename(f) !== "test-key-isolation.ts",
    );
    for (const file of [...srcFiles, ...scriptFiles]) {
      const text = readFileSync(file, "utf8");
      if (/geminiFallback|callAdminGeminiFallback/.test(text)) {
        fallbackHits.push(path.relative(REPO, file));
      }
    }
    record(
      "T-SEC-10",
      fallbackHits.length === 0 ? "PASS" : "FAIL",
      fallbackHits.length === 0
        ? `0 hits for geminiFallback / callAdminGeminiFallback across ${srcFiles.length + scriptFiles.length} src+scripts files (CH-54–CH-57 done; CH-58 Edge Function deletion still deferred per A8).`
        : `fallback code still present in: ${fallbackHits.join(", ")}`,
    );
  }
  record("T-SEC-11", "SKIP", "PENDING Gate 2 (SQL A5 + deploy A6) — per-user key attribution in the proxy needs the live table + deployed function.");
  record("T-SEC-12", "SKIP", "PENDING Gate 2 (deploy A6) — 30/min per-user rate cap needs the deployed proxy + usage table.");

  const passed = results.filter((r) => r.status === "PASS").length;
  const failed = results.filter((r) => r.status === "FAIL").length;
  const skipped = results.filter((r) => r.status === "SKIP").length;
  console.log(`\n${passed} passed, ${failed} failed, ${skipped} skipped (all skips are Gate 2-gated, see markers above).`);
  return failed === 0 ? 0 : 1;
}

process.exitCode = await main();
