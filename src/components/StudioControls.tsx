"use client";

import { useEffect, useRef, useState } from "react";
import { KEYS_STORAGE, KEY_STORAGE, maskKey } from "@/lib/gemini";
import { mergeKeyImport, type KeyImportResult } from "@/lib/keyImport";
import { MISTRAL_KEYS_STORAGE, PROVIDER_STORAGE, type AiProvider } from "@/lib/mistral";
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

function newKeyId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function useGeminiKey(): GeminiKeyState {
  const [keys, setKeys] = useState<GeminiKey[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);

  const persist = (next: GeminiKey[], nextActive: string | null) => {
    try {
      window.localStorage.setItem(KEYS_STORAGE, JSON.stringify({ keys: next, activeId: nextActive }));
    } catch {
      // Storage unavailable — keys still work for this session.
    }
  };

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(KEYS_STORAGE);
      if (raw) {
        const parsed = JSON.parse(raw) as { keys?: GeminiKey[]; activeId?: string | null };
        const list = Array.isArray(parsed.keys)
          ? parsed.keys.filter((k) => k && typeof k.key === "string" && k.key.trim())
          : [];
        if (list.length > 0) {
          setKeys(list);
          setActiveId(parsed.activeId && list.some((k) => k.id === parsed.activeId) ? parsed.activeId : list[0]!.id);
          return;
        }
      }
      // One-time migration from the old single-key storage.
      const old = window.localStorage.getItem(KEY_STORAGE);
      if (old && old.trim()) {
        const migrated = [{ id: newKeyId(), key: old.trim() }];
        setKeys(migrated);
        setActiveId(migrated[0]!.id);
        persist(migrated, migrated[0]!.id);
        window.localStorage.removeItem(KEY_STORAGE);
      }
    } catch {
      // Corrupt storage — start with no keys.
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const addKey = (raw: string): string | null => {
    const key = raw.trim();
    if (!key) return "Paste a Gemini API key first — get one free from Google AI Studio.";
    if (keys.some((k) => k.key === key)) return "That key is already saved.";
    const next = [...keys, { id: newKeyId(), key }];
    const nextActive = activeId ?? next[0]!.id;
    setKeys(next);
    setActiveId(nextActive);
    persist(next, nextActive);
    return null;
  };

  /**
   * Bulk-adds keys from a .txt file's contents. Imported keys join the
   * same pool (same storage, same Active-key behaviour, same rotation)
   * as manually added keys — so they persist across logout → login
   * exactly like manual keys. One persist for the whole batch.
   */
  const addKeys = (text: string): KeyImportResult => {
    const result = mergeKeyImport(
      keys.map((k) => k.key),
      text,
    );
    if (result.fresh.length === 0) return result;
    const next = [...keys, ...result.fresh.map((key) => ({ id: newKeyId(), key }))];
    const nextActive = activeId ?? next[0]!.id;
    setKeys(next);
    setActiveId(nextActive);
    persist(next, nextActive);
    return result;
  };

  const removeKey = (id: string) => {
    const next = keys.filter((k) => k.id !== id);
    const nextActive = id === activeId ? (next[0]?.id ?? null) : activeId;
    setKeys(next);
    setActiveId(nextActive);
    persist(next, nextActive);
  };

  const setActive = (id: string) => {
    if (!keys.some((k) => k.id === id)) return;
    setActiveId(id);
    persist(keys, id);
  };

  const activeKey = keys.find((k) => k.id === activeId)?.key ?? null;
  return { keys, activeId, activeKey, keySaved: keys.length > 0, addKey, addKeys, removeKey, setActive };
}

/** The Mistral key pool has exactly the same shape as the Gemini pool. */
export type MistralKeyState = KeyPoolState;

export function useMistralKey(): MistralKeyState {
  const [keys, setKeys] = useState<GeminiKey[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);

  const persist = (next: GeminiKey[], nextActive: string | null) => {
    try {
      window.localStorage.setItem(MISTRAL_KEYS_STORAGE, JSON.stringify({ keys: next, activeId: nextActive }));
    } catch {
      // Storage unavailable — keys still work for this session.
    }
  };

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(MISTRAL_KEYS_STORAGE);
      if (raw) {
        const parsed = JSON.parse(raw) as { keys?: GeminiKey[]; activeId?: string | null };
        const list = Array.isArray(parsed.keys)
          ? parsed.keys.filter((k) => k && typeof k.key === "string" && k.key.trim())
          : [];
        if (list.length > 0) {
          setKeys(list);
          setActiveId(parsed.activeId && list.some((k) => k.id === parsed.activeId) ? parsed.activeId : list[0]!.id);
        }
      }
    } catch {
      // Corrupt storage — start with no keys.
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const addKey = (raw: string): string | null => {
    const key = raw.trim();
    if (!key) return "Paste a Mistral API key first — get one free from Mistral Console.";
    if (keys.some((k) => k.key === key)) return "That key is already saved.";
    const next = [...keys, { id: newKeyId(), key }];
    const nextActive = activeId ?? next[0]!.id;
    setKeys(next);
    setActiveId(nextActive);
    persist(next, nextActive);
    return null;
  };

  const removeKey = (id: string) => {
    const next = keys.filter((k) => k.id !== id);
    const nextActive = id === activeId ? (next[0]?.id ?? null) : activeId;
    setKeys(next);
    setActiveId(nextActive);
    persist(next, nextActive);
  };

  const setActive = (id: string) => {
    if (!keys.some((k) => k.id === id)) return;
    setActiveId(id);
    persist(keys, id);
  };

  const activeKey = keys.find((k) => k.id === activeId)?.key ?? null;
  return { keys, activeId, activeKey, keySaved: keys.length > 0, addKey, removeKey, setActive };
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

function EyeIcon({ off }: { off?: boolean }) {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
      <circle cx="12" cy="12" r="3" />
      {off && <path strokeLinecap="round" d="M4 4l16 16" />}
    </svg>
  );
}

function CopyIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      <rect x="9" y="9" width="12" height="12" rx="2" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M5 15V5a2 2 0 0 1 2-2h10" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
    </svg>
  );
}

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
  const [newKey, setNewKey] = useState("");
  const [newKeyError, setNewKeyError] = useState("");
  const [visibleIds, setVisibleIds] = useState<string[]>([]);
  const [copiedId, setCopiedId] = useState("");
  const [showHowTo, setShowHowTo] = useState(false);
  const [importResult, setImportResult] = useState<KeyImportResult | null>(null);
  const [importError, setImportError] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!open) return null;

  /** Switching tabs clears a half-typed key — the two pools are separate. */
  const switchProvider = (p: AiProvider) => {
    onProviderChange(p);
    setNewKey("");
    setNewKeyError("");
    setImportResult(null);
    setImportError("");
  };

  const saveNewKey = (pool: KeyPoolState) => {
    const err = pool.addKey(newKey);
    if (err) {
      setNewKeyError(err);
      return;
    }
    setNewKey("");
    setNewKeyError("");
    setImportResult(null);
    setImportError("");
  };

  /**
   * Reads a .txt file client-side (FileReader — the file is never
   * uploaded anywhere) and imports its keys into the Gemini pool.
   * Imported keys persist exactly like manually added keys.
   */
  const importKeysFromFile = (file: File | undefined | null) => {
    if (!file) return;
    const reader = new FileReader();
    const clearPicker = () => {
      if (fileInputRef.current) fileInputRef.current.value = "";
    };
    reader.onload = () => {
      try {
        const text = typeof reader.result === "string" ? reader.result : "";
        setImportResult(gemini.addKeys(text));
        setImportError("");
      } catch {
        setImportError("Could not read that file — try again.");
        setImportResult(null);
      }
      clearPicker();
    };
    reader.onerror = () => {
      setImportError("Could not read that file — try again.");
      setImportResult(null);
      clearPicker();
    };
    reader.readAsText(file);
  };

  const copyKey = async (id: string, key: string) => {
    try {
      await navigator.clipboard.writeText(key);
      setCopiedId(id);
      setTimeout(() => setCopiedId(""), 2000);
    } catch {
      // Clipboard unavailable — the key is still visible on Show.
    }
  };

  const toggleVisible = (id: string) =>
    setVisibleIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const iconButton =
    "rounded-lg border border-slate-700 p-2 text-slate-300 hover:bg-slate-800";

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
        <div className="flex items-center justify-end border-b border-slate-800 px-4 py-3">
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
          <div className="flex gap-1 rounded-xl border border-slate-700 bg-slate p-1" role="tablist" aria-label="AI provider">
            <button
              type="button"
              role="tab"
              aria-selected={provider === "gemini"}
              onClick={() => switchProvider("gemini")}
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
              onClick={() => switchProvider("mistral")}
              className={`flex-1 rounded-lg px-4 py-2 text-sm font-semibold ${
                provider === "mistral" ? "bg-cyan text-white" : "text-slate-300 hover:bg-slate-800"
              }`}
            >
              Mistral
            </button>
          </div>

          {provider === "mistral" ? (
            <div className="mt-4">
              <h2 className="text-lg font-bold text-white">Your Mistral API key (contributor&apos;s key)</h2>
              <p className="mt-1 text-sm text-slate-400">
                This is your own key, for your own generation — each contributor adds their own key here. Please set up
                2 Mistral API keys to start generation.
              </p>

              {mistral.keys.length === 0 ? (
                <p className="mt-4 rounded-lg border border-slate-800 bg-slate px-3 py-3 text-sm text-slate-400">
                  No keys saved yet — add your first Mistral API key below.
                </p>
              ) : (
                <ul className="mt-4 space-y-2">
                  {mistral.keys.map((k) => {
                    const visible = visibleIds.includes(k.id);
                    const isActive = k.id === mistral.activeId;
                    return (
                      <li
                        key={k.id}
                        onClick={() => mistral.setActive(k.id)}
                        title="Click to make this key Active"
                        className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 ${
                          isActive ? "border-emerald-400/60 bg-emerald-400/5" : "border-slate-700 bg-slate"
                        }`}
                      >
                        <span className="min-w-0 flex-1 truncate font-mono text-sm text-slate-200">
                          {visible ? k.key : maskKey(k.key)}
                        </span>
                        {isActive && <span className="shrink-0 text-xs font-semibold text-emerald-300">✓ Active</span>}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleVisible(k.id);
                          }}
                          aria-label={visible ? "Hide key" : "Show key"}
                          title={visible ? "Hide key" : "Show key"}
                          className={iconButton}
                        >
                          <EyeIcon off={visible} />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void copyKey(k.id, k.key);
                          }}
                          aria-label="Copy key"
                          title={copiedId === k.id ? "Copied!" : "Copy key"}
                          className={`${iconButton} ${copiedId === k.id ? "border-emerald-400/60 text-emerald-300" : ""}`}
                        >
                          <CopyIcon />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            mistral.removeKey(k.id);
                          }}
                          aria-label="Delete key"
                          title="Delete key"
                          className={`${iconButton} hover:border-red-400/60 hover:text-red-300`}
                        >
                          <TrashIcon />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
              {copiedId && <p className="mt-2 text-xs font-medium text-emerald-300">Key copied ✓</p>}

              <div className="mt-3 flex gap-2">
                <input
                  type="password"
                  value={newKey}
                  onChange={(e) => setNewKey(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") saveNewKey(mistral);
                  }}
                  placeholder="Paste a Mistral API key"
                  autoComplete="off"
                  aria-label="Add a Mistral API key"
                  className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500"
                />
                <button
                  type="button"
                  onClick={() => saveNewKey(mistral)}
                  className="shrink-0 rounded-lg bg-cyan px-4 py-2 text-sm font-semibold text-white hover:bg-cyan-dark"
                >
                  Save key
                </button>
              </div>
              {newKeyError && <p className="mt-2 text-xs font-medium text-red-300">{newKeyError}</p>}
              <p className="mt-2 text-xs leading-relaxed text-slate-500">
                Keys are stored in this browser only — never on our server. Click a key to make it Active. If the Active key hits its
                Mistral quota, generation automatically tries your next saved key.
              </p>

              <a
                href="https://console.mistral.ai"
                target="_blank"
                rel="noreferrer"
                className="mt-4 block rounded-xl border border-cyan/60 px-4 py-3 text-center text-sm font-semibold text-cyan hover:bg-cyan/10"
              >
                ↗ Open Mistral Console to Get Free API
              </a>

              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowHowTo((v) => !v)}
                  className="flex-1 rounded-xl border border-rose-400/60 px-4 py-2 text-sm font-semibold text-rose-300 hover:bg-rose-400/10"
                >
                  ▶ How to Set API
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 rounded-xl border border-slate-700 px-4 py-2 text-sm font-semibold text-slate-300 hover:bg-slate-800"
                >
                  Close
                </button>
              </div>
              {showHowTo && (
                <ol className="mt-3 list-decimal space-y-1 rounded-lg bg-slate px-6 py-3 text-xs leading-relaxed text-slate-400">
                  <li>Open Mistral Console and sign in with your Mistral account (create one free if you do not have one).</li>
                  <li>Go to API Keys and click “Create new key”, then copy the key.</li>
                  <li>Paste the key in the field above and press “Save key”.</li>
                  <li>Add a second key the same way, so generation can switch keys if one hits its quota.</li>
                </ol>
              )}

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
              </div>
            </div>
          ) : (
            <div className="mt-4">
              <h2 className="text-lg font-bold text-white">Your Gemini API key (contributor&apos;s key)</h2>
              <p className="mt-1 text-sm text-slate-400">
                This is your own key, for your own generation — each contributor adds their own key here. Please set up
                2 Gemini API keys to start generation.
              </p>

              {gemini.keys.length === 0 ? (
                <p className="mt-4 rounded-lg border border-slate-800 bg-slate px-3 py-3 text-sm text-slate-400">
                  No keys saved yet — add your first Gemini API key below.
                </p>
              ) : (
                <ul className="mt-4 space-y-2">
                  {gemini.keys.map((k) => {
                    const visible = visibleIds.includes(k.id);
                    const isActive = k.id === gemini.activeId;
                    return (
                      <li
                        key={k.id}
                        onClick={() => gemini.setActive(k.id)}
                        title="Click to make this key Active"
                        className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 ${
                          isActive ? "border-emerald-400/60 bg-emerald-400/5" : "border-slate-700 bg-slate"
                        }`}
                      >
                        <span className="min-w-0 flex-1 truncate font-mono text-sm text-slate-200">
                          {visible ? k.key : maskKey(k.key)}
                        </span>
                        {isActive && <span className="shrink-0 text-xs font-semibold text-emerald-300">✓ Active</span>}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleVisible(k.id);
                          }}
                          aria-label={visible ? "Hide key" : "Show key"}
                          title={visible ? "Hide key" : "Show key"}
                          className={iconButton}
                        >
                          <EyeIcon off={visible} />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void copyKey(k.id, k.key);
                          }}
                          aria-label="Copy key"
                          title={copiedId === k.id ? "Copied!" : "Copy key"}
                          className={`${iconButton} ${copiedId === k.id ? "border-emerald-400/60 text-emerald-300" : ""}`}
                        >
                          <CopyIcon />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            gemini.removeKey(k.id);
                          }}
                          aria-label="Delete key"
                          title="Delete key"
                          className={`${iconButton} hover:border-red-400/60 hover:text-red-300`}
                        >
                          <TrashIcon />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
              {copiedId && <p className="mt-2 text-xs font-medium text-emerald-300">Key copied ✓</p>}

              <div className="mt-3 flex gap-2">
                <input
                  type="password"
                  value={newKey}
                  onChange={(e) => setNewKey(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") saveNewKey(gemini);
                  }}
                  placeholder="AIza… — paste a Gemini API key"
                  autoComplete="off"
                  aria-label="Add a Gemini API key"
                  className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500"
                />
                <button
                  type="button"
                  onClick={() => saveNewKey(gemini)}
                  className="shrink-0 rounded-lg bg-cyan px-4 py-2 text-sm font-semibold text-white hover:bg-cyan-dark"
                >
                  Save key
                </button>
              </div>
              {newKeyError && <p className="mt-2 text-xs font-medium text-red-300">{newKeyError}</p>}

              <div className="mt-3">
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
                  className="w-full rounded-lg border border-slate-700 px-3 py-2 text-sm font-semibold text-slate-200 hover:bg-slate-800"
                >
                  ⭳ Import keys from .txt file
                </button>
                <p className="mt-2 text-xs leading-relaxed text-slate-500">
                  One key per line. The file is read in this browser only and never uploaded. Keys already saved are
                  skipped — imported keys stay saved across logout and login, like keys added by hand.
                </p>
                {importResult && (
                  <p
                    className={`mt-2 text-xs font-medium ${
                      importResult.added > 0 ? "text-emerald-300" : "text-slate-400"
                    }`}
                  >
                    {importResult.added > 0
                      ? `Added ${importResult.added} key${importResult.added === 1 ? "" : "s"} ✓`
                      : "No new keys added."}
                    {importResult.duplicates > 0 &&
                      ` ${importResult.duplicates} duplicate${importResult.duplicates === 1 ? "" : "s"} skipped.`}
                    {importResult.invalid > 0 &&
                      ` ${importResult.invalid} invalid line${importResult.invalid === 1 ? "" : "s"} ignored.`}
                  </p>
                )}
                {importError && <p className="mt-2 text-xs font-medium text-red-300">{importError}</p>}
              </div>

              <p className="mt-2 text-xs leading-relaxed text-slate-500">
                Keys are stored in this browser only — never on our server. Click a key to make it Active. If the Active key hits its
                Google quota, generation automatically tries your next saved key. Your generation always uses your own key here first —
                the owner manages a separate admin Gemini key from the admin dashboard. If your own key fails, generation tries the
                admin key once (Gemini only); that use runs on the owner&apos;s key. It does not unlock site features — those are
                gated by your plan.
              </p>

              <a
                href="https://aistudio.google.com"
                target="_blank"
                rel="noreferrer"
                className="mt-4 block rounded-xl border border-cyan/60 px-4 py-3 text-center text-sm font-semibold text-cyan hover:bg-cyan/10"
              >
                ↗ Open Google AI Studio to Get Free API
              </a>

              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowHowTo((v) => !v)}
                  className="flex-1 rounded-xl border border-rose-400/60 px-4 py-2 text-sm font-semibold text-rose-300 hover:bg-rose-400/10"
                >
                  ▶ How to Set API
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 rounded-xl border border-slate-700 px-4 py-2 text-sm font-semibold text-slate-300 hover:bg-slate-800"
                >
                  Close
                </button>
              </div>
              {showHowTo && (
                <ol className="mt-3 list-decimal space-y-1 rounded-lg bg-slate px-6 py-3 text-xs leading-relaxed text-slate-400">
                  <li>Open Google AI Studio and sign in with your Google account.</li>
                  <li>Click “Create API key” and copy the key.</li>
                  <li>Paste the key in the field above and press “Save key”.</li>
                  <li>Add a second key the same way, so generation can switch keys if one hits its quota.</li>
                  <li>Or import several keys at once from a .txt file (one key per line) with “Import keys from .txt file” above.</li>
                </ol>
              )}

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
              </div>
            </div>
          )}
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
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">{p.name} mode</p>
      <p className="mt-1 text-xs leading-relaxed text-slate-400">{p.note}</p>
      {platform === "freepik" && (
        <div className="mt-2 border-t border-slate-800 pt-2">
          <p className="text-xs font-semibold text-slate-300">Freepik Settings</p>
          <Toggle label="AI Generated" checked={aiGenerated} onChange={onAiGeneratedChange} />
          <p className="text-xs text-slate-500">When on, generated titles start with &ldquo;AI Generated&rdquo;.</p>
        </div>
      )}
    </div>
  );
}
