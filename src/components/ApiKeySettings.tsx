"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  PROVIDER_IDS,
  PROVIDER_LABELS,
  getKeyStatus,
  getMigrationPromptState,
  dismissMigrationPrompt,
  keyLast4,
  maskKeyLast4,
  readKeyPool,
  removeKey,
  saveKey,
  setActiveKey,
  setDontStore,
  setKeyStatus,
  type ApiProvider,
  type KeyPool,
  type KeyStatus,
} from "@/lib/apiKeyStore";
import { bulkImportGeminiKeys, type KeyImportResult } from "@/lib/keyImport";
import { sanitizeProviderError } from "@/lib/providerProxy";
import { callGeminiWithPool } from "@/lib/gemini";
import { callMistralWithPool } from "@/lib/mistral";
import { callOpenAiWithRetry } from "@/lib/openai";

/**
 * Dashboard "API Key Settings" (CH-10, CH-45; Gate 1 / P5).
 *
 * Three provider rows (Gemini / Mistral / OpenAI): add / test /
 * change / remove, masked key ("…••••" + last 4), Test Connection,
 * provider usage/billing links, TXT import (Gemini), migration
 * prompt. Renders only key_last4 — never a full key.
 *
 * LIFECYCLE (CH-45)
 * - Paste → auto Test Connection; "Connected" only after a test
 *   succeeds. A failing key is stored as Failed with the provider's
 *   real error, never shown as working.
 * - Update overwrites the old key (never retained); remove deletes
 *   the stored entry in the same action (no soft-delete, no grace
 *   period; no new call may start with it).
 * - Status + last-tested timestamp per row; "don't store my key"
 *   per-provider preference (session-only).
 *
 * INTERIM LABEL — keys are stored in this browser only, not
 * encrypted (localStorage interim, CH-08). Encrypted server storage
 * is pending Gate 2 (A9/A18); the migration prompt says so honestly
 * and its action stays disabled until then.
 */

const TEST_INSTRUCTION = "Reply with the single word OK and nothing else.";

const PROVIDER_LINKS: Record<ApiProvider, { keys: { label: string; href: string }; usage: { label: string; href: string } }> = {
  gemini: {
    keys: { label: "Get a free Gemini key — Google AI Studio", href: "https://aistudio.google.com/app/apikey" },
    usage: { label: "Usage & quotas — Google Cloud Console", href: "https://console.cloud.google.com/apis/api/generativelanguage.googleapis.com/quotas" },
  },
  mistral: {
    keys: { label: "Get a Mistral key — Mistral Console", href: "https://console.mistral.ai/api-keys" },
    usage: { label: "Usage & billing — Mistral Console", href: "https://console.mistral.ai/billing" },
  },
  openai: {
    keys: { label: "Get an OpenAI key — platform.openai.com", href: "https://platform.openai.com/api-keys" },
    usage: { label: "Usage & billing — OpenAI", href: "https://platform.openai.com/account/billing" },
  },
};

const PROVIDER_NOTES: Partial<Record<ApiProvider, string>> = {
  openai: "ChatGPT/OpenAI API access is not free — your OpenAI account needs API credits (billing). A free ChatGPT account alone does not include API access.",
  gemini: "Gemini keys are free from Google AI Studio. Add a second key so generation can switch keys if one hits its quota.",
  mistral: "Mistral keys come from Mistral Console. Add a second key so generation can switch keys if one hits its quota.",
};

function statusBadge(status: KeyStatus["status"]): { text: string; className: string } {
  if (status === "connected") return { text: "Connected ✓", className: "bg-emerald-100 text-emerald-700" };
  if (status === "failed") return { text: "Failed", className: "bg-red-100 text-red-700" };
  return { text: "Not tested", className: "bg-slate-100 text-slate-600" };
}

export default function ApiKeySettings() {
  const [pools, setPools] = useState<Record<ApiProvider, KeyPool>>({
    gemini: { keys: [], activeId: null },
    mistral: { keys: [], activeId: null },
    openai: { keys: [], activeId: null },
  });
  const [statuses, setStatuses] = useState<Record<ApiProvider, KeyStatus>>({
    gemini: { status: "untested", lastTestedAt: null, lastError: null, dontStore: false },
    mistral: { status: "untested", lastTestedAt: null, lastError: null, dontStore: false },
    openai: { status: "untested", lastTestedAt: null, lastError: null, dontStore: false },
  });
  const [inputs, setInputs] = useState<Record<ApiProvider, string>>({ gemini: "", mistral: "", openai: "" });
  const [errors, setErrors] = useState<Record<ApiProvider, string>>({ gemini: "", mistral: "", openai: "" });
  const [testing, setTesting] = useState<Record<ApiProvider, boolean>>({ gemini: false, mistral: false, openai: false });
  const [migration, setMigration] = useState<"none" | "pending" | "dismissed">("none");
  const [importResult, setImportResult] = useState<KeyImportResult | null>(null);
  const [importError, setImportError] = useState("");
  // Collapsible (owner, 2026-12-07): one click on the heading opens the
  // box, one click closes it. Starts closed; a #api-key-settings deep
  // link (from IpRiskDemo / StudioControls) opens it automatically.
  const [open, setOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const refresh = useCallback(() => {
    const nextPools = {} as Record<ApiProvider, KeyPool>;
    const nextStatuses = {} as Record<ApiProvider, KeyStatus>;
    for (const p of PROVIDER_IDS) {
      nextPools[p] = readKeyPool(p);
      nextStatuses[p] = getKeyStatus(p);
    }
    setPools(nextPools);
    setStatuses(nextStatuses);
    setMigration(getMigrationPromptState());
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    if (typeof window !== "undefined" && window.location.hash === "#api-key-settings") setOpen(true);
  }, []);

  /** Test Connection for one provider with its Active key. Sets Connected only on success; Failed + the provider's real error otherwise. */
  const testConnection = useCallback(
    async (provider: ApiProvider, keyOverride?: string) => {
      const pool = readKeyPool(provider);
      const key = keyOverride ?? pool.keys.find((k) => k.id === pool.activeId)?.key ?? pool.keys[0]?.key ?? null;
      if (!key) {
        setErrors((e) => ({ ...e, [provider]: "No key saved yet — paste one above first." }));
        return;
      }
      setTesting((t) => ({ ...t, [provider]: true }));
      setErrors((e) => ({ ...e, [provider]: "" }));
      try {
        if (provider === "gemini") {
          await callGeminiWithPool([{ id: "test", key }], "test", TEST_INSTRUCTION, null);
        } else if (provider === "mistral") {
          await callMistralWithPool([{ id: "test", key }], "test", TEST_INSTRUCTION, null);
        } else {
          await callOpenAiWithRetry(key, TEST_INSTRUCTION, null);
        }
        const s = getKeyStatus(provider);
        setKeyStatus(provider, { ...s, status: "connected", lastTestedAt: new Date().toISOString(), lastError: null });
      } catch (e) {
        const raw = e instanceof Error ? e.message : "The test could not reach the provider. Try again.";
        // Strip any key substring from the stored error (T-SEC-7).
        const clean = sanitizeProviderError(raw, [key, keyLast4(key)]);
        const s = getKeyStatus(provider);
        setKeyStatus(provider, { ...s, status: "failed", lastTestedAt: new Date().toISOString(), lastError: clean });
        setErrors((prev) => ({ ...prev, [provider]: clean }));
      } finally {
        setTesting((t) => ({ ...t, [provider]: false }));
        refresh();
      }
    },
    [refresh],
  );

  /** Save (paste → auto Test Connection, CH-45). */
  const save = async (provider: ApiProvider) => {
    const raw = inputs[provider] ?? "";
    const result = saveKey(provider, raw);
    if (!result.ok) {
      setErrors((e) => ({ ...e, [provider]: result.error }));
      return;
    }
    setInputs((i) => ({ ...i, [provider]: "" }));
    setErrors((e) => ({ ...e, [provider]: "" }));
    refresh();
    await testConnection(provider, raw.trim());
  };

  const remove = (provider: ApiProvider, id: string | null) => {
    removeKey(provider, id);
    refresh();
  };

  const importKeysFromFile = (file: File | undefined | null) => {
    if (!file) return;
    const reader = new FileReader();
    const clearPicker = () => {
      if (fileInputRef.current) fileInputRef.current.value = "";
    };
    reader.onload = () => {
      try {
        const text = typeof reader.result === "string" ? reader.result : "";
        setImportResult(bulkImportGeminiKeys(text));
        setImportError("");
      } catch {
        setImportError("Could not read that file — try again.");
        setImportResult(null);
      }
      clearPicker();
      refresh();
    };
    reader.onerror = () => {
      setImportError("Could not read that file — try again.");
      setImportResult(null);
      clearPicker();
    };
    reader.readAsText(file);
  };

  const connectedCount = PROVIDER_IDS.filter((p) => statuses[p].status === "connected").length;

  return (
    <section id="api-key-settings" aria-label="API Key Settings" className="mt-6 rounded-xl border border-slate-200 bg-white px-4 py-4 shadow-sm">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls="api-key-settings-body"
        title={open ? "Click to close the API key box" : "Click to open the API key box"}
        className="flex w-full items-center justify-between gap-3 text-left"
      >
        <span>
          <span className="block text-xl font-bold text-navy">API Key Settings — your own keys</span>
          <span className="mt-1 block text-sm text-slate-600">
            {connectedCount} of 3 services connected. Each contributor uses only their own key — the owner&apos;s key is never shared.
          </span>
        </span>
        <span aria-hidden="true" className="shrink-0 text-2xl font-bold leading-none text-navy">
          {open ? "▾" : "▸"}
        </span>
      </button>
      {open && (
        <div id="api-key-settings-body">
      <p className="mt-3 text-xs text-slate-500">
        Stored in this browser only — not encrypted. Encrypted server storage is coming after the next approval (Gate 2); until then
        your keys live only in this browser.
      </p>

      {migration === "pending" && (
        <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3">
          <p className="text-sm font-semibold text-navy">Move your keys to encrypted storage — coming soon</p>
          <p className="mt-1 text-sm text-slate-600">
            Your keys are stored in this browser only right now. When encrypted server storage is ready, you will be able to test
            each key, move it to the encrypted store, and delete the browser copy here.
          </p>
          <button
            type="button"
            disabled
            title="Pending Gate 2 — encrypted server storage (A9/A18)"
            className="mt-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-400"
          >
            Migrate to encrypted storage (pending Gate 2)
          </button>
          <button
            type="button"
            onClick={() => {
              dismissMigrationPrompt();
              refresh();
            }}
            className="ml-2 text-sm font-semibold text-slate-600 hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="mt-4 space-y-4">
        {PROVIDER_IDS.map((provider) => {
          const pool = pools[provider];
          const status = statuses[provider];
          const badge = statusBadge(status.status);
          const active = pool.keys.find((k) => k.id === pool.activeId) ?? pool.keys[0] ?? null;
          return (
            <div key={provider} className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-semibold text-navy">{PROVIDER_LABELS[provider]}</p>
                <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${badge.className}`}>{badge.text}</span>
                {active && (
                  <span className="font-mono text-sm text-slate-600" title="Masked key — only the last 4 characters are shown">
                    {maskKeyLast4(active.key)}
                  </span>
                )}
                {status.lastTestedAt && (
                  <span className="text-xs text-slate-500">
                    Last tested {new Date(status.lastTestedAt).toLocaleString()}
                  </span>
                )}
              </div>

              {PROVIDER_NOTES[provider] && <p className="mt-1 text-xs text-slate-500">{PROVIDER_NOTES[provider]}</p>}

              {pool.keys.length > 0 && (
                <ul className="mt-3 space-y-2">
                  {pool.keys.map((k) => (
                    <li
                      key={k.id}
                      className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 ${
                        k.id === pool.activeId ? "border-emerald-400/60 bg-emerald-50" : "border-slate-200"
                      }`}
                      onClick={() => {
                        setActiveKey(provider, k.id);
                        refresh();
                      }}
                      title="Click to make this key Active"
                    >
                      <span className="min-w-0 flex-1 truncate font-mono text-sm text-slate-700">{maskKeyLast4(k.key)}</span>
                      {k.id === pool.activeId && <span className="shrink-0 text-xs font-semibold text-emerald-600">✓ Active</span>}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          remove(provider, k.id);
                        }}
                        aria-label={`Remove this ${PROVIDER_LABELS[provider]} key`}
                        title="Remove key"
                        className="rounded-lg border border-slate-300 px-2 py-1 text-xs font-semibold text-red-600 hover:bg-red-50"
                      >
                        Remove
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {pool.keys.length === 0 && (
                <p className="mt-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-500">
                  No {PROVIDER_LABELS[provider]} key saved yet.
                </p>
              )}

              <div className="mt-3 flex gap-2">
                <input
                  type="password"
                  value={inputs[provider]}
                  onChange={(e) => setInputs((i) => ({ ...i, [provider]: e.target.value }))}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") void save(provider);
                  }}
                  placeholder={
                    provider === "gemini"
                      ? "AIza… or AQ.… — paste a Gemini API key"
                      : provider === "mistral"
                        ? "Paste a Mistral API key"
                        : "sk-… — paste your OpenAI API key"
                  }
                  autoComplete="off"
                  aria-label={`Add a ${PROVIDER_LABELS[provider]} API key`}
                  className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700 placeholder:text-slate-400"
                />
                <button
                  type="button"
                  onClick={() => void save(provider)}
                  className="shrink-0 rounded-lg bg-cyan px-4 py-2 text-sm font-semibold text-white hover:bg-cyan-dark"
                >
                  {pool.keys.length > 0 ? "Update key" : "Save key"}
                </button>
                <button
                  type="button"
                  onClick={() => void testConnection(provider)}
                  disabled={!active || testing[provider]}
                  className="shrink-0 rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  {testing[provider] ? "Testing…" : "Test Connection"}
                </button>
              </div>
              {errors[provider] && <p className="mt-2 text-xs font-medium text-red-600">{errors[provider]}</p>}
              {status.lastError && status.status === "failed" && !errors[provider] && (
                <p className="mt-2 text-xs font-medium text-red-600">Last test failed: {status.lastError}</p>
              )}

              <label className="mt-3 flex items-center gap-2 text-xs text-slate-600">
                <input
                  type="checkbox"
                  checked={status.dontStore}
                  onChange={(e) => {
                    setDontStore(provider, e.target.checked);
                    refresh();
                  }}
                />
                Don&apos;t store my {PROVIDER_LABELS[provider]} key — keep it for this session only
              </label>

              <div className="mt-3 flex flex-wrap gap-3 text-xs">
                <a href={PROVIDER_LINKS[provider].keys.href} target="_blank" rel="noreferrer" className="font-semibold text-cyan-dark hover:underline">
                  {PROVIDER_LINKS[provider].keys.label} ↗
                </a>
                <a href={PROVIDER_LINKS[provider].usage.href} target="_blank" rel="noreferrer" className="font-semibold text-cyan-dark hover:underline">
                  {PROVIDER_LINKS[provider].usage.label} ↗
                </a>
              </div>

              {provider === "gemini" && (
                <div className="mt-3 border-t border-slate-200 pt-3">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".txt,text/plain"
                    className="hidden"
                    aria-label="Import Gemini API keys from a .txt file"
                    onChange={(e) => importKeysFromFile(e.target.files?.[0])}
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    ⭳ Import keys from .txt file
                  </button>
                  <p className="mt-1 text-xs text-slate-500">
                    One key per line. The file is read in this browser only and never uploaded. Keys already saved are skipped.
                  </p>
                  {importResult && (
                    <p className={`mt-2 text-xs font-medium ${importResult.added > 0 ? "text-emerald-600" : "text-slate-500"}`}>
                      {importResult.added > 0 ? `Added ${importResult.added} key${importResult.added === 1 ? "" : "s"} ✓` : "No new keys added."}
                      {importResult.duplicates > 0 && ` ${importResult.duplicates} duplicate${importResult.duplicates === 1 ? "" : "s"} skipped.`}
                      {importResult.invalid > 0 && ` ${importResult.invalid} invalid line${importResult.invalid === 1 ? "" : "s"} ignored.`}
                    </p>
                  )}
                  {importError && <p className="mt-2 text-xs font-medium text-red-600">{importError}</p>}
                </div>
              )}
            </div>
          );
        })}
      </div>
        </div>
      )}
    </section>
  );
}
