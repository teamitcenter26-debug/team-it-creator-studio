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
  type KeyStatus,
} from "@/lib/apiKeyStore";
import { bulkImportGeminiKeys, type KeyImportResult } from "@/lib/keyImport";
import { PROVIDER_STORAGE, type AiProvider } from "@/lib/mistral";
import { PLATFORMS, getPlatform, type Platform, type PlatformId } from "@/lib/platforms";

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
 * CH-38 (Gate 1 / P5): the key modal is now a VIEW onto the Dashboard
 * API Key Settings section — it no longer manages keys itself. It
 * shows each provider's status + masked key (last 4 only) and links
 * to /dashboard#api-key-settings, where keys are added, tested,
 * changed and removed. TXT import lives there too (CH-42), not here.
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
  const [openAiStatus, setOpenAiStatus] = useState<KeyStatus | null>(null);
  const [openAiLast4, setOpenAiLast4] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const pool = readKeyPool("openai");
    setOpenAiLast4(pool.keys[0] ? keyLast4(pool.keys[0].key) : null);
    setOpenAiStatus(getKeyStatus("openai"));
  }, [open ]);

  if (!open) return null;

  const rows: { label: string; saved: number; masked: string | null; status: KeyStatus["status"] }[] = [
    {
      label: "Gemini",
      saved: gemini.keys.length,
      masked: gemini.keys.find((k) => k.id === gemini.activeId)?.key
        ? maskKeyLast4(gemini.keys.find((k) => k.id === gemini.activeId)!.key)
        : null,
      status: getKeyStatus("gemini").status,
    },
    {
      label: "Mistral",
      saved: mistral.keys.length,
      masked: mistral.keys.find((k) => k.id === mistral.activeId)?.key
        ? maskKeyLast4(mistral.keys.find((k) => k.id === mistral.activeId)!.key)
        : null,
      status: getKeyStatus("mistral").status,
    },
    {
      label: "OpenAI (ChatGPT)",
      saved: openAiLast4 ? 1 : 0,
      masked: openAiLast4 ? `…••••${openAiLast4}` : null,
      status: openAiStatus?.status ?? "untested",
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="AI API setup"
    >
      <div
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-700 bg-slate text-slate-100 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
          <p className="text-sm font-semibold text-white">Your AI API keys</p>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-full border border-slate-700 px-3 py-1 text-sm text-slate-300 hover:bg-slate-800"
          >
            ✕
          </button>
        </div>

        <div className="px-5 py-4">
          <p className="text-sm text-slate-400">
            Your keys are managed in one place now — Dashboard → API Key Settings. Add, test, change or remove them there;
            every studio reads the same keys. Keys are stored in this browser only — not encrypted.
          </p>

          <div className="mt-4 space-y-2">
            {rows.map((row) => (
              <div key={row.label} className="flex items-center justify-between gap-2 rounded-xl border border-slate-700 bg-slate px-3 py-2">
                <span className="text-sm font-semibold text-slate-200">{row.label}</span>
                {row.masked ? (
                  <span className="font-mono text-sm text-slate-300">{row.masked}</span>
                ) : (
                  <span className="text-sm text-slate-500">No key saved</span>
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
                  {row.status === "connected" ? "Connected ✓" : row.status === "failed" ? "Failed" : row.saved > 0 ? "Not tested" : "No key"}
                </span>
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
          <p className="mt-2 text-xs text-slate-500">
            The tab above selects the provider used for generation in Metadata + Prompts.
          </p>

          <a
            href="/dashboard#api-key-settings"
            className="mt-4 block rounded-xl border border-cyan/60 px-4 py-3 text-center text-sm font-semibold text-cyan hover:bg-cyan/10"
          >
            Manage keys in Dashboard → API Key Settings
          </a>
          <p className="mt-2 text-xs leading-relaxed text-slate-500">
            That section also imports several Gemini keys at once from a .txt file (one key per line) — the import no longer lives
            in this dialog.
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-800 pt-4">
            <p className="text-xs text-slate-400">Need help creating an API key?</p>
            <a
              href="https://wa.me/8801778742446"
              target="_blank"
              rel="noreferrer"
              className="rounded-lg border border-emerald-400/60 px-3 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-400/10"
            >
              WhatsApp Help
            </a>
            <button
              type="button"
              onClick={onClose}
              className="ml-auto rounded-xl border border-slate-700 px-4 py-2 text-sm font-semibold text-slate-300 hover:bg-slate-800"
            >
              Close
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
        {pool.keySaved ? `${label} Ready ✓` : `Set ${label} key`}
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
  const miniTab = (isActive: boolean) =>
    `rounded-lg px-4 py-2 text-sm font-semibold ${isActive ? "bg-cyan text-white" : "bg-slate-800 text-slate-300 hover:bg-slate-700"}`;
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <button type="button" onClick={() => onSelect("metadata")} className={miniTab(active === "metadata")}>
        Metadata
      </button>
      <button type="button" onClick={() => onSelect("prompt")} className={miniTab(active === "prompt")}>
        Prompts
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
  return (
    <div className="mt-4">
      <p className="text-sm text-slate-200">Select Platform</p>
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
  const p = getPlatform(platform);
  return (
    <div className="mt-3 rounded-xl border border-slate-800 bg-slate p-4">
      {platform === "freepik" ? (
        <>
          <p className="text-xs font-semibold text-slate-300">Freepik Settings</p>
          <Toggle label="AI Generated" checked={aiGenerated} onChange={onAiGeneratedChange} />
          <p className="text-xs text-slate-500">When on, generated titles start with &ldquo;AI Generated&rdquo;.</p>
          <p className="mt-2 text-xs leading-relaxed text-slate-400">{p.note}</p>
        </>
      ) : (
        <>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">{p.name} mode</p>
          <p className="mt-1 text-xs leading-relaxed text-slate-400">{p.note}</p>
        </>
      )}
    </div>
  );
}
