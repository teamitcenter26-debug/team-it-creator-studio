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
import { useLanguage } from "@/lib/language";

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

const PROVIDER_LINKS: Record<ApiProvider, { keys: string; usage: string }> = {
  gemini: {
    keys: "https://aistudio.google.com/app/apikey",
    usage: "https://console.cloud.google.com/apis/api/generativelanguage.googleapis.com/quotas",
  },
  mistral: {
    keys: "https://console.mistral.ai/api-keys",
    usage: "https://console.mistral.ai/billing",
  },
  openai: {
    keys: "https://platform.openai.com/api-keys",
    usage: "https://platform.openai.com/account/billing",
  },
};

function providerNoteKey(provider: ApiProvider): string {
  if (provider === "openai") return "dash.noteOpenai";
  if (provider === "gemini") return "dash.noteGemini";
  return "dash.noteMistral";
}

function providerLinkLabelKey(provider: ApiProvider, kind: "keys" | "usage"): string {
  if (kind === "keys") {
    if (provider === "gemini") return "dash.getKeyGemini";
    if (provider === "mistral") return "dash.getKeyMistral";
    return "dash.getKeyOpenai";
  }
  if (provider === "gemini") return "dash.usageGemini";
  if (provider === "mistral") return "dash.usageMistral";
  return "dash.usageOpenai";
}

function keyPlaceholderKey(provider: ApiProvider): string {
  if (provider === "gemini") return "dash.keyPlaceholderGemini";
  if (provider === "mistral") return "dash.keyPlaceholderMistral";
  return "dash.keyPlaceholderOpenai";
}

function statusBadge(status: KeyStatus["status"], t: (key: string) => string): { text: string; className: string } {
  if (status === "connected") return { text: t("dash.keyConnected"), className: "bg-emerald-100 text-emerald-700" };
  if (status === "failed") return { text: t("dash.keyFailed"), className: "bg-red-100 text-red-700" };
  return { text: t("dash.keyNotTested"), className: "bg-slate-100 text-slate-600" };
}

export default function ApiKeySettings() {
  const { t } = useLanguage();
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
        setErrors((e) => ({ ...e, [provider]: t("dash.noKeyYet") }));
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
        const raw = e instanceof Error ? e.message : t("dash.testUnreachable");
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
    [refresh, t],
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
        setImportError(t("dash.importReadFailed"));
        setImportResult(null);
      }
      clearPicker();
      refresh();
    };
    reader.onerror = () => {
      setImportError(t("dash.importReadFailed"));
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
        title={open ? t("dash.apiKeysCloseTitle") : t("dash.apiKeysOpenTitle")}
        className="flex w-full items-center justify-between gap-3 text-left"
      >
        <span>
          <span className="block text-xl font-bold text-navy">{t("dash.apiKeysTitle")}</span>
          <span className="mt-1 block text-sm text-slate-600">
            {t("dash.apiKeysSubtitle", { count: connectedCount })}
          </span>
        </span>
        <span aria-hidden="true" className="shrink-0 text-2xl font-bold leading-none text-navy">
          {open ? "▾" : "▸"}
        </span>
      </button>
      {open && (
        <div id="api-key-settings-body">
      <p className="mt-3 text-xs text-slate-500">
        {t("dash.apiKeysStoredNote")}
      </p>

      {migration === "pending" && (
        <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3">
          <p className="text-sm font-semibold text-navy">{t("dash.migrateTitle")}</p>
          <p className="mt-1 text-sm text-slate-600">
            {t("dash.migrateDesc")}
          </p>
          <button
            type="button"
            disabled
            title={t("dash.migrateBtnTitle")}
            className="mt-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-400"
          >
            {t("dash.migrateBtn")}
          </button>
          <button
            type="button"
            onClick={() => {
              dismissMigrationPrompt();
              refresh();
            }}
            className="ml-2 text-sm font-semibold text-slate-600 hover:underline"
          >
            {t("dash.dismiss")}
          </button>
        </div>
      )}

      <div className="mt-4 space-y-4">
        {PROVIDER_IDS.map((provider) => {
          const pool = pools[provider];
          const status = statuses[provider];
          const badge = statusBadge(status.status, t);
          const active = pool.keys.find((k) => k.id === pool.activeId) ?? pool.keys[0] ?? null;
          return (
            <div key={provider} className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-semibold text-navy">{PROVIDER_LABELS[provider]}</p>
                <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${badge.className}`}>{badge.text}</span>
                {active && (
                  <span className="font-mono text-sm text-slate-600" title={t("dash.maskedKeyTitle")}>
                    {maskKeyLast4(active.key)}
                  </span>
                )}
                {status.lastTestedAt && (
                  <span className="text-xs text-slate-500">
                    {t("dash.lastTested", { date: new Date(status.lastTestedAt).toLocaleString() })}
                  </span>
                )}
              </div>

              <p className="mt-1 text-xs text-slate-500">{t(providerNoteKey(provider))}</p>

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
                      title={t("dash.makeActiveTitle")}
                    >
                      <span className="min-w-0 flex-1 truncate font-mono text-sm text-slate-700">{maskKeyLast4(k.key)}</span>
                      {k.id === pool.activeId && <span className="shrink-0 text-xs font-semibold text-emerald-600">{t("dash.activeBadge")}</span>}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          remove(provider, k.id);
                        }}
                        aria-label={t("dash.removeKeyAria", { provider: PROVIDER_LABELS[provider] })}
                        title={t("dash.removeKeyTitle")}
                        className="rounded-lg border border-slate-300 px-2 py-1 text-xs font-semibold text-red-600 hover:bg-red-50"
                      >
                        {t("dash.removeKey")}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {pool.keys.length === 0 && (
                <p className="mt-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-500">
                  {t("dash.noKeySaved", { provider: PROVIDER_LABELS[provider] })}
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
                  placeholder={t(keyPlaceholderKey(provider))}
                  autoComplete="off"
                  aria-label={t("dash.addKeyAria", { provider: PROVIDER_LABELS[provider] })}
                  className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700 placeholder:text-slate-400"
                />
                <button
                  type="button"
                  onClick={() => void save(provider)}
                  className="shrink-0 rounded-lg bg-cyan px-4 py-2 text-sm font-semibold text-white hover:bg-cyan-dark"
                >
                  {pool.keys.length > 0 ? t("dash.updateKey") : t("dash.saveKey")}
                </button>
                <button
                  type="button"
                  onClick={() => void testConnection(provider)}
                  disabled={!active || testing[provider]}
                  className="shrink-0 rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  {testing[provider] ? t("dash.testing") : t("dash.testConnection")}
                </button>
              </div>
              {errors[provider] && <p className="mt-2 text-xs font-medium text-red-600">{errors[provider]}</p>}
              {status.lastError && status.status === "failed" && !errors[provider] && (
                <p className="mt-2 text-xs font-medium text-red-600">{t("dash.lastTestFailed", { error: status.lastError })}</p>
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
                {t("dash.dontStore", { provider: PROVIDER_LABELS[provider] })}
              </label>

              <div className="mt-3 flex flex-wrap gap-3 text-xs">
                <a href={PROVIDER_LINKS[provider].keys} target="_blank" rel="noreferrer" className="font-semibold text-cyan-dark hover:underline">
                  {t(providerLinkLabelKey(provider, "keys"))} ↗
                </a>
                <a href={PROVIDER_LINKS[provider].usage} target="_blank" rel="noreferrer" className="font-semibold text-cyan-dark hover:underline">
                  {t(providerLinkLabelKey(provider, "usage"))} ↗
                </a>
              </div>

              {provider === "gemini" && (
                <div className="mt-3 border-t border-slate-200 pt-3">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".txt,text/plain"
                    className="hidden"
                    aria-label={t("dash.importKeysAria")}
                    onChange={(e) => importKeysFromFile(e.target.files?.[0])}
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    {t("dash.importKeys")}
                  </button>
                  <p className="mt-1 text-xs text-slate-500">
                    {t("dash.importNote")}
                  </p>
                  {importResult && (
                    <p className={`mt-2 text-xs font-medium ${importResult.added > 0 ? "text-emerald-600" : "text-slate-500"}`}>
                      {importResult.added > 0 ? (importResult.added === 1 ? t("dash.importAddedOne") : t("dash.importAddedMany", { count: importResult.added })) : t("dash.importNone")}
                      {importResult.duplicates > 0 && ` ${importResult.duplicates === 1 ? t("dash.importDuplicateOne") : t("dash.importDuplicates", { count: importResult.duplicates })}`}
                      {importResult.invalid > 0 && ` ${importResult.invalid === 1 ? t("dash.importInvalidOne") : t("dash.importInvalid", { count: importResult.invalid })}`}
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
