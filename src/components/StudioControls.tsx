"use client";

import { useCallback, useEffect, useState } from "react";
import {
  getKeyStatus,
  keyLast4,
  maskKeyLast4,
  readKeyPool,
  removeKey,
  saveKey,
  setActiveKey,
  setKeyStatus,
  type ApiProvider,
  type KeyStatus,
} from "@/lib/apiKeyStore";
import { bulkImportGeminiKeys, type KeyImportResult } from "@/lib/keyImport";
import { callGeminiWithPool } from "@/lib/gemini";
import { callMistralWithPool } from "@/lib/mistral";
import { callOpenAiWithRetry } from "@/lib/openai";
import { sanitizeProviderError } from "@/lib/providerProxy";
import { PROVIDER_STORAGE, type AiProvider } from "@/lib/mistral";
import { PLATFORMS, getPlatform, type Platform, type PlatformId } from "@/lib/platforms";
import { useLanguage } from "@/lib/language";

/** Test prompt for Test Connection — same as the dashboard panel. */
const TEST_INSTRUCTION = "Reply with the single word OK and nothing else.";

/* ---- Shared Gemini API key pool (one pool for the whole page, both tabs) ---- */

export type GeminiKey = { id: string; key: string };

/** The shared key-pool shape. Both providers have it; only Gemini adds bulk import. */
export type KeyPoolState = {
  keys: GeminiKey[];
  activeId: string | null;
  activeKey: string | null;
  keySaved: boolean;
  /** Adds a key; returns an error message or null. */
  addKey: (key: string) => string | null;
  removeKey: (id: string) => void;
  setActive: (id: string) => void;
};

export type GeminiKeyState = KeyPoolState & {
  /** Bulk-adds keys from a .txt file's contents (one key per line);
   * returns how many were added, skipped as duplicates, or ignored. */
  addKeys: (text: string) => KeyImportResult;
};

/**
 * CH-38 (Gate 1 / P5): both key pools now read through apiKeyStore —
 * the single source of truth. The hooks keep exactly the same return
 * shape as before, so every caller (MotionStudio, ImageToPrompt,
 * ImageToMotionStudio, IpRiskDemo) works unchanged; only the storage
 * behind them moved. No hook here touches localStorage directly any
 * more, and no key value is ever logged.
 */
function useProviderPool(provider: "gemini" | "mistral"): KeyPoolState {
  const [keys, setKeys] = useState<GeminiKey[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);

  const reload = useCallback(() => {
    const pool = readKeyPool(provider);
    setKeys(pool.keys);
    setActiveId(pool.activeId);
  }, [provider]);

  useEffect(() => {
    reload();
  }, [reload]);

  const addKey = useCallback(
    (raw: string): string | null => {
      const result = saveKey(provider, raw);
      if (!result.ok) return result.error;
      reload();
      return null;
    },
    [provider, reload],
  );

  const removeKeyEntry = useCallback(
    (id: string) => {
      removeKey(provider, id);
      reload();
    },
    [provider, reload],
  );

  const setActiveEntry = useCallback(
    (id: string) => {
      setActiveKey(provider, id);
      reload();
    },
    [provider, reload],
  );

  const activeKey = keys.find((k) => k.id === activeId)?.key ?? null;
  return { keys, activeId, activeKey, keySaved: keys.length > 0, addKey, removeKey: removeKeyEntry, setActive: setActiveEntry };
}

export function useGeminiKey(): GeminiKeyState {
  const pool = useProviderPool("gemini");

  /** Bulk-adds keys from a .txt file's contents (one key per line).
   * The bulk-add UI itself lives in the Dashboard API Key Settings
   * section (CH-42); this stays only so existing callers keep
   * working. Imported keys join the same store pool as manually
   * added keys. */
  const addKeys = useCallback(
    (text: string): KeyImportResult => bulkImportGeminiKeys(text),
    [],
  );

  return { ...pool, addKeys };
}

/** The Mistral key pool has exactly the same shape as the Gemini pool. */
export type MistralKeyState = KeyPoolState;

export function useMistralKey(): MistralKeyState {
  return useProviderPool("mistral");
}

/**
 * The selected AI provider (Gemini / Mistral), persisted in the
 * browser. The key-setup modal's tabs are the selector: clicking a
 * tab selects that provider for generation in Metadata + Prompts.
 * Defaults to Gemini, so existing Gemini users see no change.
 */
export function useActiveProvider(): {
  provider: AiProvider;
  setProvider: (p: AiProvider) => void;
} {
  const [provider, setProviderState] = useState<AiProvider>(() => {
    try {
      const raw = window.localStorage.getItem(PROVIDER_STORAGE);
      if (raw === "mistral" || raw === "gemini") return raw;
    } catch {
      // Storage unavailable — default to Gemini.
    }
    return "gemini";
  });
  const setProvider = (p: AiProvider) => {
    setProviderState(p);
    try {
      window.localStorage.setItem(PROVIDER_STORAGE, p);
    } catch {
      // Storage unavailable — the choice still works for this session.
    }
  };
  return { provider, setProvider };
}

/* ---- Gemini API setup popup (opens from the badge) ---- */

/**
 * CH-38 (Gate 1 / P5): the key modal reads through apiKeyStore — the
 * single source of truth — so it shares the Dashboard API Key
 * Settings pool exactly. Owner, 2026-12-08: keys are added, tested
 * and removed INLINE here, on the same page — the modal never
 * navigates to the dashboard. A small secondary link to
 * /dashboard#api-key-settings stays at the bottom for the full
 * panel (TXT import lives there, CH-42), never as the primary path.
 */
export function GeminiKeyModal({
  gemini,
  mistral,
  provider,
  onProviderChange,
  open,
  onClose,
}: {
  gemini: GeminiKeyState;
  mistral: MistralKeyState;
  provider: AiProvider;
  onProviderChange: (p: AiProvider) => void;
  open: boolean;
  onClose: () => void;
}) {
  const { t } = useLanguage();
  const [openAiStatus, setOpenAiStatus] = useState<KeyStatus | null>(null);
  const [openAiLast4, setOpenAiLast4] = useState<string | null>(null);
  const [inputs, setInputs] = useState<Record<ApiProvider, string>>({ gemini: "", mistral: "", openai: "" });
  const [errors, setErrors] = useState<Record<ApiProvider, string>>({ gemini: "", mistral: "", openai: "" });
  const [testing, setTesting] = useState<Record<ApiProvider, boolean>>({ gemini: false, mistral: false, openai: false });

  const refreshOpenAi = useCallback(() => {
    const pool = readKeyPool("openai");
    setOpenAiLast4(pool.keys[0] ? keyLast4(pool.keys[0].key) : null);
    setOpenAiStatus(getKeyStatus("openai"));
  }, []);

  useEffect(() => {
    if (!open) return;
    refreshOpenAi();
  }, [open, refreshOpenAi]);

  /** Test Connection for one provider with its Active key — the same test the dashboard panel runs. */
  const testProvider = useCallback(
    async (providerId: ApiProvider, keyOverride?: string) => {
      const pool = readKeyPool(providerId);
      const key = keyOverride ?? pool.keys.find((k) => k.id === pool.activeId)?.key ?? pool.keys[0]?.key ?? null;
      if (!key) {
        setErrors((e) => ({ ...e, [providerId]: t("dash.noKeyYet") }));
        return;
      }
      setTesting((prev) => ({ ...prev, [providerId]: true }));
      setErrors((e) => ({ ...e, [providerId]: "" }));
      try {
        if (providerId === "gemini") {
          await callGeminiWithPool([{ id: "test", key }], "test", TEST_INSTRUCTION, null);
        } else if (providerId === "mistral") {
          await callMistralWithPool([{ id: "test", key }], "test", TEST_INSTRUCTION, null);
        } else {
          await callOpenAiWithRetry(key, TEST_INSTRUCTION, null);
        }
        const s = getKeyStatus(providerId);
        setKeyStatus(providerId, { ...s, status: "connected", lastTestedAt: new Date().toISOString(), lastError: null });
      } catch (e) {
        const raw = e instanceof Error ? e.message : t("dash.testUnreachable");
        // Strip any key substring from the stored error (T-SEC-7).
        const clean = sanitizeProviderError(raw, [key, keyLast4(key)]);
        const s = getKeyStatus(providerId);
        setKeyStatus(providerId, { ...s, status: "failed", lastTestedAt: new Date().toISOString(), lastError: clean });
        setErrors((prev) => ({ ...prev, [providerId]: clean }));
      } finally {
        setTesting((prev) => ({ ...prev, [providerId]: false }));
        refreshOpenAi();
      }
    },
    [refreshOpenAi, t],
  );

  /** Save (paste → auto Test Connection, same as the dashboard panel). Writes to the same key pool, so the dashboard panel shows it too. */
  const saveProvider = async (providerId: ApiProvider) => {
    const raw = inputs[providerId] ?? "";
    let error: string | null = null;
    if (providerId === "gemini") error = gemini.addKey(raw);
    else if (providerId === "mistral") error = mistral.addKey(raw);
    else {
      const result = saveKey("openai", raw);
      if (!result.ok) error = result.error;
      else refreshOpenAi();
    }
    if (error) {
      const message = error;
      setErrors((e) => ({ ...e, [providerId]: message }));
      return;
    }
    setInputs((i) => ({ ...i, [providerId]: "" }));
    setErrors((e) => ({ ...e, [providerId]: "" }));
    await testProvider(providerId, raw.trim());
  };

  /** Remove the Active key for one provider (same store as the dashboard panel). */
  const removeProviderKey = (providerId: ApiProvider) => {
    if (providerId === "gemini") {
      const id = gemini.activeId ?? gemini.keys[0]?.id ?? null;
      if (id) gemini.removeKey(id);
    } else if (providerId === "mistral") {
      const id = mistral.activeId ?? mistral.keys[0]?.id ?? null;
      if (id) mistral.removeKey(id);
    } else {
      removeKey("openai");
      refreshOpenAi();
    }
  };

  if (!open) return null;

  const rows: { id: ApiProvider; label: string; saved: number; masked: string | null; status: KeyStatus["status"]; lastError: string | null }[] = [
    {
      id: "gemini",
      label: "Gemini",
      saved: gemini.keys.length,
      masked: gemini.keys.find((k) => k.id === gemini.activeId)?.key
        ? maskKeyLast4(gemini.keys.find((k) => k.id === gemini.activeId)!.key)
        : null,
      status: getKeyStatus("gemini").status,
      lastError: getKeyStatus("gemini").lastError,
    },
    {
      id: "mistral",
      label: "Mistral",
      saved: mistral.keys.length,
      masked: mistral.keys.find((k) => k.id === mistral.activeId)?.key
        ? maskKeyLast4(mistral.keys.find((k) => k.id === mistral.activeId)!.key)
        : null,
      status: getKeyStatus("mistral").status,
      lastError: getKeyStatus("mistral").lastError,
    },
    {
      id: "openai",
      label: "OpenAI (ChatGPT)",
      saved: openAiLast4 ? 1 : 0,
      masked: openAiLast4 ? `…••••${openAiLast4}` : null,
      status: openAiStatus?.status ?? "untested",
      lastError: openAiStatus?.lastError ?? null,
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={t("meta.modalAria")}
    >
      <div
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-700 bg-slate text-slate-100 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
          <p className="text-sm font-semibold text-white">{t("meta.modalTitle")}</p>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("common.close")}
            className="rounded-full border border-slate-700 px-3 py-1 text-sm text-slate-300 hover:bg-slate-800"
          >
            ✕
          </button>
        </div>

        <div className="px-5 py-4">
          <p className="text-sm text-slate-400">{t("meta.modalDesc")}</p>

          <div className="mt-4 space-y-3">
            {rows.map((row) => (
              <div key={row.id} className="rounded-xl border border-slate-700 bg-slate px-3 py-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-200">{row.label}</span>
                  {row.masked ? (
                    <span className="font-mono text-sm text-slate-300">{row.masked}</span>
                  ) : (
                    <span className="text-sm text-slate-500">{t("meta.noKeySaved")}</span>
                  )}
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${
                      row.status === "connected"
                        ? "bg-emerald-400/20 text-emerald-300"
                        : row.status === "failed"
                          ? "bg-red-400/20 text-red-300"
                          : "bg-slate-800 text-slate-400"
                    }`}
                  >
                    {row.status === "connected" ? t("meta.statusConnected") : row.status === "failed" ? t("meta.statusFailed") : row.saved > 0 ? t("meta.statusNotTested") : t("meta.statusNoKey")}
                  </span>
                </div>
                <div className="mt-2 flex gap-2">
                  <input
                    type="password"
                    value={inputs[row.id]}
                    onChange={(e) => setInputs((i) => ({ ...i, [row.id]: e.target.value }))}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") void saveProvider(row.id);
                    }}
                    placeholder={t(row.id === "gemini" ? "dash.keyPlaceholderGemini" : row.id === "mistral" ? "dash.keyPlaceholderMistral" : "dash.keyPlaceholderOpenai")}
                    autoComplete="off"
                    aria-label={t("dash.addKeyAria", { provider: row.label })}
                    className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500"
                  />
                  <button
                    type="button"
                    onClick={() => void saveProvider(row.id)}
                    className="shrink-0 rounded-lg bg-cyan px-3 py-2 text-sm font-semibold text-white hover:bg-cyan-dark"
                  >
                    {row.saved > 0 ? t("dash.updateKey") : t("dash.saveKey")}
                  </button>
                  <button
                    type="button"
                    onClick={() => void testProvider(row.id)}
                    disabled={row.saved === 0 || testing[row.id]}
                    className="shrink-0 rounded-lg border border-slate-700 px-3 py-2 text-sm font-semibold text-slate-300 hover:bg-slate-800 disabled:opacity-50"
                  >
                    {testing[row.id] ? t("dash.testing") : t("dash.testConnection")}
                  </button>
                  {row.saved > 0 && (
                    <button
                      type="button"
                      onClick={() => removeProviderKey(row.id)}
                      aria-label={t("dash.removeKeyAria", { provider: row.label })}
                      title={t("dash.removeKeyTitle")}
                      className="shrink-0 rounded-lg border border-slate-700 px-3 py-2 text-sm font-semibold text-red-400 hover:bg-red-400/10"
                    >
                      {t("dash.removeKey")}
                    </button>
                  )}
                </div>
                {errors[row.id] && <p className="mt-2 text-xs font-medium text-red-400">{errors[row.id]}</p>}
                {row.lastError && row.status === "failed" && !errors[row.id] && (
                  <p className="mt-2 text-xs font-medium text-red-400">{t("dash.lastTestFailed", { error: row.lastError })}</p>
                )}
              </div>
            ))}
          </div>

          <div className="mt-4 flex gap-1 rounded-xl border border-slate-700 bg-slate p-1" role="tablist" aria-label="AI provider">
            <button
              type="button"
              role="tab"
              aria-selected={provider === "gemini"}
              onClick={() => onProviderChange("gemini")}
              className={`flex-1 rounded-lg px-4 py-2 text-sm font-semibold ${
                provider === "gemini" ? "bg-cyan text-white" : "text-slate-300 hover:bg-slate-800"
              }`}
            >
              Gemini
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={provider === "mistral"}
              onClick={() => onProviderChange("mistral")}
              className={`flex-1 rounded-lg px-4 py-2 text-sm font-semibold ${
                provider === "mistral" ? "bg-cyan text-white" : "text-slate-300 hover:bg-slate-800"
              }`}
            >
              Mistral
            </button>
          </div>
          <p className="mt-2 text-xs text-slate-500">{t("meta.providerNote")}</p>

          <p className="mt-4 text-center text-xs text-slate-500">
            <a href="/dashboard#api-key-settings" className="font-semibold text-cyan hover:underline">
              {t("meta.manageKeys")}
            </a>
          </p>
          <p className="mt-2 text-xs leading-relaxed text-slate-500">{t("meta.bulkImportNote")}</p>

          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-800 pt-4">
            <p className="text-xs text-slate-400">{t("meta.needHelp")}</p>
            <a
              href="https://wa.me/8801778742446"
              target="_blank"
              rel="noreferrer"
              className="rounded-lg border border-emerald-400/60 px-3 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-400/10"
            >
              {t("meta.whatsappHelp")}
            </a>
            <button
              type="button"
              onClick={onClose}
              className="ml-auto rounded-xl border border-slate-700 px-4 py-2 text-sm font-semibold text-slate-300 hover:bg-slate-800"
            >
              {t("common.close")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/** The badge in the controls panel — opens the AI API setup popup.
 * It follows the selected provider: "Gemini Ready ✓" / "Set Gemini
 * key" for Gemini, "Mistral Ready ✓" / "Set Mistral key" for Mistral. */
export function GeminiKeyBadge({
  gemini,
  mistral,
  provider,
  onProviderChange,
}: {
  gemini: GeminiKeyState;
  mistral: MistralKeyState;
  provider: AiProvider;
  onProviderChange: (p: AiProvider) => void;
}) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const pool = provider === "mistral" ? mistral : gemini;
  const label = provider === "mistral" ? "Mistral" : "Gemini";
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={
          pool.keySaved
            ? "rounded-full border border-emerald-400/50 bg-emerald-400/10 px-3 py-1 text-xs font-semibold text-emerald-300"
            : "rounded-full border border-slate-700 px-3 py-1 text-xs font-semibold text-slate-400 hover:bg-slate-800"
        }
      >
        {pool.keySaved ? t("meta.keyReady", { label }) : t("meta.setKey", { label })}
      </button>
      <GeminiKeyModal gemini={gemini} mistral={mistral} provider={provider} onProviderChange={onProviderChange} open={open} onClose={() => setOpen(false)} />
    </>
  );
}

/* ---- Toggle switch ---- */

export function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2">
      <span className="text-sm text-slate-200">{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${checked ? "bg-cyan" : "bg-slate-600"}`}
      >
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all ${checked ? "left-[22px]" : "left-0.5"}`} />
      </button>
    </div>
  );
}

/* ---- Metadata / Prompts tabs (left panel, as in the sample) ---- */

export function StudioTabs({
  active,
  onSelect,
  gemini,
  mistral,
  provider,
  onProviderChange,
}: {
  active: "metadata" | "prompt";
  onSelect: (t: "metadata" | "prompt") => void;
  gemini: GeminiKeyState;
  mistral: MistralKeyState;
  provider: AiProvider;
  onProviderChange: (p: AiProvider) => void;
}) {
  const { t } = useLanguage();
  const miniTab = (isActive: boolean) =>
    `rounded-lg px-4 py-2 text-sm font-semibold ${isActive ? "bg-cyan text-white" : "bg-slate-800 text-slate-300 hover:bg-slate-700"}`;
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <button type="button" onClick={() => onSelect("metadata")} className={miniTab(active === "metadata")}>
        {t("meta.tabMetadata")}
      </button>
      <button type="button" onClick={() => onSelect("prompt")} className={miniTab(active === "prompt")}>
        {t("meta.tabPrompts")}
      </button>
      <GeminiKeyBadge gemini={gemini} mistral={mistral} provider={provider} onProviderChange={onProviderChange} />
    </div>
  );
}

/* ---- Platform mode switcher (logo tiles, owner's screenshot 2026-11-30) ---- */
function PlatformLogo({ logo }: { logo: Platform["logo"] }) {
  if (logo.kind === "sparkle") {
    return (
      <svg viewBox="0 0 24 24" className="h-6 w-6" fill="#00ADF1" aria-hidden="true">
        <path d="M12 2.5 13.9 9.1 20.5 11 13.9 12.9 12 19.5 10.1 12.9 3.5 11 10.1 9.1Z" />
      </svg>
    );
  }
  if (logo.kind === "adobe") {
    return (
      <span className="flex h-7 w-7 items-center justify-center rounded-md bg-black text-[13px] font-black leading-none text-white">
        St
      </span>
    );
  }
  if (logo.kind === "letter") {
    return (
      <span
        className="flex h-7 w-7 items-center justify-center rounded-full text-base font-black leading-none text-white"
        style={{ backgroundColor: logo.bg }}
      >
        {logo.letter}
      </span>
    );
  }
  if (logo.kind === "circle") {
    return (
      <span
        className="flex h-7 w-7 items-center justify-center rounded-full"
        style={{ backgroundColor: logo.bg }}
      >
        <svg viewBox="0 0 24 24" className="h-6 w-6" fill={logo.fg} aria-hidden="true">
          <path d={logo.path} />
        </svg>
      </span>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className="h-7 w-7" fill={logo.color} aria-hidden="true">
      <path d={logo.path} />
    </svg>
  );
}

export function PlatformSelector({
  platform,
  onSelect,
}: {
  platform: PlatformId;
  onSelect: (id: PlatformId) => void;
}) {
  const { t } = useLanguage();
  return (
    <div className="mt-4">
      <p className="text-sm text-slate-200">{t("meta.selectPlatform")}</p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {PLATFORMS.map((p) => {
          const selected = platform === p.id;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => onSelect(p.id)}
              title={p.name}
              aria-label={p.name}
              aria-pressed={selected}
              className={`relative flex h-9 w-9 items-center justify-center rounded-xl border-2 transition ${
                selected
                  ? "border-cyan"
                  : p.id === "general"
                    ? "border-slate-700 hover:border-slate-500"
                    : "border-slate-200 hover:border-slate-400"
              } ${p.id === "general" ? "bg-slate" : "bg-white shadow-sm"}`}
            >
              {selected && (
                <span className="absolute -top-2 left-1/2 z-10 flex h-5 w-5 -translate-x-1/2 items-center justify-center rounded-md bg-cyan text-slate">
                  <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M4 12.5 9.5 18 20 6.5" />
                  </svg>
                </span>
              )}
              <PlatformLogo logo={p.logo} />
            </button>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Platform-specific settings box. Every platform shows its own rules note;
 * Freepik additionally shows its "AI Generated" toggle.
 */
export function PlatformSettings({
  platform,
  aiGenerated,
  onAiGeneratedChange,
}: {
  platform: PlatformId;
  aiGenerated: boolean;
  onAiGeneratedChange: (v: boolean) => void;
}) {
  const { t } = useLanguage();
  const p = getPlatform(platform);
  return (
    <div className="mt-3 rounded-xl border border-slate-800 bg-slate p-4">
      {platform === "freepik" ? (
        <>
          <p className="text-xs font-semibold text-slate-300">{t("meta.freepikSettings")}</p>
          <Toggle label={t("meta.aiGenerated")} checked={aiGenerated} onChange={onAiGeneratedChange} />
          <p className="text-xs text-slate-500">{t("meta.aiGeneratedNote")}</p>
          <p className="mt-2 text-xs leading-relaxed text-slate-400">{p.note}</p>
        </>
      ) : (
        <>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">{t("meta.platformMode", { name: p.name })}</p>
          <p className="mt-1 text-xs leading-relaxed text-slate-400">{p.note}</p>
        </>
      )}
    </div>
  );
}
