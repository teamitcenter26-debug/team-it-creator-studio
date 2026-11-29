"use client";

import { useEffect, useState } from "react";
import { KEY_STORAGE } from "@/lib/gemini";
import { PLATFORMS, getPlatform, type PlatformId } from "@/lib/platforms";

/* ---- Shared Gemini API key (one key for the whole page, both tabs) ---- */

export type GeminiKeyState = {
  apiKey: string;
  setApiKey: (v: string) => void;
  keySaved: boolean;
  showKey: boolean;
  setShowKey: (v: boolean) => void;
  /** Saves the key in this browser; returns an error message or null. */
  saveKey: () => string | null;
  clearKey: () => void;
};

export function useGeminiKey(): GeminiKeyState {
  const [apiKey, setApiKeyState] = useState("");
  const [keySaved, setKeySaved] = useState(false);
  const [showKey, setShowKey] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(KEY_STORAGE);
      if (saved) {
        setApiKeyState(saved);
        setKeySaved(true);
      }
    } catch {
      // localStorage unavailable — the key simply will not be remembered.
    }
  }, []);

  const setApiKey = (v: string) => {
    setApiKeyState(v);
    setKeySaved(false);
  };

  const saveKey = (): string | null => {
    const key = apiKey.trim();
    if (!key) return "Paste your Gemini API key first — get one free from Google AI Studio.";
    try {
      window.localStorage.setItem(KEY_STORAGE, key);
      setKeySaved(true);
      return null;
    } catch {
      return "Could not save the key in this browser — it will still work for this session.";
    }
  };

  const clearKey = () => {
    try {
      window.localStorage.removeItem(KEY_STORAGE);
    } catch {
      // Ignore — the key is already gone from state.
    }
    setApiKeyState("");
    setKeySaved(false);
    setShowKey(false);
  };

  return { apiKey, setApiKey, keySaved, showKey, setShowKey, saveKey, clearKey };
}

export function GeminiReadyBadge({ keySaved }: { keySaved: boolean }) {
  if (keySaved) {
    return (
      <span className="rounded-full border border-emerald-400/50 bg-emerald-400/10 px-3 py-1 text-xs font-semibold text-emerald-300">
        Gemini Ready ✓
      </span>
    );
  }
  return (
    <span className="rounded-full border border-slate-700 px-3 py-1 text-xs font-semibold text-slate-400">No key saved</span>
  );
}

export function GeminiKeyField({ gemini, onError }: { gemini: GeminiKeyState; onError: (msg: string) => void }) {
  const onSave = () => {
    const err = gemini.saveKey();
    onError(err ?? "");
  };
  return (
    <div className="mt-4 rounded-xl border border-slate-800 bg-slate-900 p-4">
      <p className="text-sm font-semibold text-white">Your Gemini API key</p>
      <p className="mt-1 text-xs leading-relaxed text-slate-400">
        Get a free key from Google AI Studio —{" "}
        <a href="https://aistudio.google.com" target="_blank" rel="noreferrer" className="font-semibold text-cyan hover:underline">
          aistudio.google.com
        </a>{" "}
        — then paste it here. It stays in this browser only and is never sent to our server.
      </p>
      <input
        type={gemini.showKey ? "text" : "password"}
        value={gemini.apiKey}
        onChange={(e) => gemini.setApiKey(e.target.value)}
        placeholder="AIza… — your Gemini API key"
        autoComplete="off"
        className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500"
      />
      <div className="mt-2 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => gemini.setShowKey(!gemini.showKey)}
          className="rounded-lg border border-slate-700 px-3 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800"
        >
          {gemini.showKey ? "Hide key" : "Show key"}
        </button>
        <button
          type="button"
          onClick={onSave}
          className="rounded-lg border border-slate-700 px-3 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800"
        >
          Save key in this browser
        </button>
        {gemini.keySaved && (
          <button
            type="button"
            onClick={gemini.clearKey}
            className="rounded-lg border border-slate-700 px-3 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800"
          >
            Remove key
          </button>
        )}
      </div>
      {gemini.keySaved && <p className="mt-2 text-xs font-medium text-emerald-300">Key saved in this browser. Nothing is sent to our server.</p>}
    </div>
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
  keySaved,
}: {
  active: "metadata" | "prompt";
  onSelect: (t: "metadata" | "prompt") => void;
  keySaved: boolean;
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
      <GeminiReadyBadge keySaved={keySaved} />
    </div>
  );
}

/* ---- Platform mode switcher ---- */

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
      <div className="mt-2 flex flex-wrap gap-2">
        {PLATFORMS.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => onSelect(p.id)}
            aria-pressed={platform === p.id}
            className={`rounded-lg border px-3 py-2 text-xs font-semibold ${
              platform === p.id ? "border-cyan bg-cyan text-white" : "border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700"
            }`}
          >
            {p.name}
          </button>
        ))}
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
    <div className="mt-3 rounded-xl border border-slate-800 bg-slate-900 p-4">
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
