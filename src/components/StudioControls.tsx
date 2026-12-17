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
  type KeyStatus,
} from "@/lib/apiKeyStore";
import { bulkImportGeminiKeys, type KeyImportResult } from "@/lib/keyImport";
import { callGeminiWithPool } from "@/lib/gemini";
import { sanitizeProviderError } from "@/lib/providerProxy";
import { PLATFORMS, getPlatform, type Platform, type PlatformId } from "@/lib/platforms";
import { useLanguage } from "@/lib/language";

/** Test prompt for Test Connection — same as the dashboard panel. */
const TEST_INSTRUCTION = "Reply with the single word OK and nothing else.";

/* ---- Shared Gemini API key pool (one pool for the whole page, both tabs) ---- */

export type GeminiKey = { id: string; key: string };

/** The shared key-pool shape (Gemini is the only provider — owner, 2026-12-17). */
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
 * CH-38 (Gate 1 / P5): the key pool reads through apiKeyStore — the
 * single source of truth. The hook keeps exactly the same return
 * shape as before, so every caller (MotionStudio, ImageToPrompt,
 * ImageToMotionStudio, IpRiskDemo) works unchanged. No hook here
 * touches localStorage directly, and no key value is ever logged.
 * Gemini is the only provider (owner, 2026-12-17 — the Mistral and
 * OpenAI/ChatGPT providers were deleted entirely).
 */
function useGeminiPool(): KeyPoolState {
  const [keys, setKeys] = useState<GeminiKey[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);

  const reload = useCallback(() => {
    const pool = readKeyPool("gemini");
    setKeys(pool.keys);
    setActiveId(pool.activeId);
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  const addKey = useCallback(
    (raw: string): string | null => {
      const result = saveKey("gemini", raw);
      if (!result.ok) return result.error;
      reload();
      return null;
    },
    [reload],
  );

  const removeKeyEntry = useCallback(
    (id: string) => {
      removeKey("gemini", id);
      reload();
    },
    [reload],
  );

  const setActiveEntry = useCallback(
    (id: string) => {
      setActiveKey("gemini", id);
      reload();
    },
    [reload],
  );

  const activeKey = keys.find((k) => k.id === activeId)?.key ?? null;
  return { keys, activeId, activeKey, keySaved: keys.length > 0, addKey, removeKey: removeKeyEntry, setActive: setActiveEntry };
}

export function useGeminiKey(): GeminiKeyState {
  const pool = useGeminiPool();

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
  open,
  onClose,
}: {
  gemini: GeminiKeyState;
  open: boolean;
  onClose: () => void;
}) {
  const { t } = useLanguage();
  const [input, setInput] = useState("");
  const [error, setError] = useState("");
  const [testing, setTesting] = useState(false);
  const [status, setStatus] = useState<KeyStatus | null>(null);

  const refreshStatus = useCallback(() => {
    setStatus(getKeyStatus("gemini"));
  }, []);

  useEffect(() => {
    if (!open) return;
    refreshStatus();
  }, [open, refreshStatus]);

  /** Test Connection with the Active Gemini key — the same test the dashboard panel runs. */
  const testKey = useCallback(
    async (keyOverride?: string) => {
      const pool = readKeyPool("gemini");
      const key = keyOverride ?? pool.keys.find((k) => k.id === pool.activeId)?.key ?? pool.keys[0]?.key ?? null;
      if (!key) {
        setError(t("dash.noKeyYet"));
        return;
      }
      setTesting(true);
      setError("");
      try {
        await callGeminiWithPool([{ id: "test", key }], "test", TEST_INSTRUCTION, null);
        const s = getKeyStatus("gemini");
        setKeyStatus("gemini", { ...s, status: "connected", lastTestedAt: new Date().toISOString(), lastError: null });
      } catch (e) {
        const raw = e instanceof Error ? e.message : t("dash.testUnreachable");
        // Strip any key substring from the stored error (T-SEC-7).
        const clean = sanitizeProviderError(raw, [key, keyLast4(key)]);
        const s = getKeyStatus("gemini");
        setKeyStatus("gemini", { ...s, status: "failed", lastTestedAt: new Date().toISOString(), lastError: clean });
        setError(clean);
      } finally {
        setTesting(false);
        refreshStatus();
      }
    },
    [refreshStatus, t],
  );

  /** Save (paste → auto Test Connection, same as the dashboard panel). Writes to the same key pool, so the dashboard panel shows it too. */
  const save = async () => {
    const err = gemini.addKey(input);
    if (err) {
      setError(err);
      return;
    }
    const raw = input.trim();
    setInput("");
    setError("");
    await testKey(raw);
  };

  /** Remove the Active Gemini key (same store as the dashboard panel). */
  const removeActiveKey = () => {
    const id = gemini.activeId ?? gemini.keys[0]?.id ?? null;
    if (id) gemini.removeKey(id);
    refreshStatus();
  };

  if (!open) return null;

  const active = gemini.keys.find((k) => k.id === gemini.activeId) ?? gemini.keys[0] ?? null;
  const masked = active ? maskKeyLast4(active.key) : null;
  const statusValue = status?.status ?? "untested";
  const lastError = status?.lastError ?? null;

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

          <div className="mt-4 rounded-xl border border-slate-700 bg-slate px-3 py-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-slate-200">Gemini</span>
              {masked ? (
                <span className="font-mono text-sm text-slate-300">{masked}</span>
              ) : (
                <span className="text-sm text-slate-500">{t("meta.noKeySaved")}</span>
              )}
              <span
                className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${
                  statusValue === "connected"
                    ? "bg-emerald-400/20 text-emerald-300"
                    : statusValue === "failed"
                      ? "bg-red-400/20 text-red-300"
                      : "bg-slate-800 text-slate-400"
                }`}
              >
                {statusValue === "connected" ? t("meta.statusConnected") : statusValue === "failed" ? t("meta.statusFailed") : gemini.keys.length > 0 ? t("meta.statusNotTested") : t("meta.statusNoKey")}
              </span>
            </div>
            <div className="mt-2 flex gap-2">
              <input
                type="password"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") void save();
                }}
                placeholder={t("dash.keyPlaceholderGemini")}
                autoComplete="off"
                aria-label={t("dash.addKeyAria", { provider: "Gemini" })}
                className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500"
              />
              <button
                type="button"
                onClick={() => void save()}
                className="shrink-0 rounded-lg bg-cyan px-3 py-2 text-sm font-semibold text-white hover:bg-cyan-dark"
              >
                {gemini.keys.length > 0 ? t("dash.updateKey") : t("dash.saveKey")}
              </button>
              <button
                type="button"
                onClick={() => void testKey()}
                disabled={gemini.keys.length === 0 || testing}
                className="shrink-0 rounded-lg border border-slate-700 px-3 py-2 text-sm font-semibold text-slate-300 hover:bg-slate-800 disabled:opacity-50"
              >
                {testing ? t("dash.testing") : t("dash.testConnection")}
              </button>
              {gemini.keys.length > 0 && (
                <button
                  type="button"
                  onClick={removeActiveKey}
                  aria-label={t("dash.removeKeyAria", { provider: "Gemini" })}
                  title={t("dash.removeKeyTitle")}
                  className="shrink-0 rounded-lg border border-slate-700 px-3 py-2 text-sm font-semibold text-red-400 hover:bg-red-400/10"
                >
                  {t("dash.removeKey")}
                </button>
              )}
            </div>
            {error && <p className="mt-2 text-xs font-medium text-red-400">{error}</p>}
            {lastError && statusValue === "failed" && !error && (
              <p className="mt-2 text-xs font-medium text-red-400">{t("dash.lastTestFailed", { error: lastError })}</p>
            )}
          </div>

          <p className="mt-4 text-center text-xs text-slate-500">
            <a href="/dashboard#api-key-settings" className="font-semibold text-cyan hover:underline">
              {t("meta.manageKeys")}
            </a>
          </p>
          <p className="mt-2 text-xs leading-relaxed text-slate-500">{t("meta.bulkImportNote")}</p>

          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-800 pt-4">
            <p className="text-xs text-slate-400">{t("meta.needHelp")}</p>
            <a
              href="https://wa.me/8801618422240"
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

/** The badge in the controls panel — opens the Gemini API setup popup:
 * "Gemini Ready ✓" when a key is saved, "Set Gemini key" otherwise. */
export function GeminiKeyBadge({
  gemini,
}: {
  gemini: GeminiKeyState;
}) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const pool = gemini;
  const label = "Gemini";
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
      <GeminiKeyModal gemini={gemini} open={open} onClose={() => setOpen(false)} />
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
}: {
  active: "metadata" | "prompt";
  onSelect: (t: "metadata" | "prompt") => void;
  gemini: GeminiKeyState;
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
      <GeminiKeyBadge gemini={gemini} />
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
