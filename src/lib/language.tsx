"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { DICT } from "@/lib/i18n";

export type Language = "en" | "bn";

/** localStorage key for the visitor's language choice (owner, 2026-12-08). */
export const LANGUAGE_STORAGE_KEY = "itcs_language";

function translate(lang: Language, key: string, vars?: Record<string, string | number>): string {
  const entry = DICT[key];
  const raw = entry ? entry[lang] ?? entry.en : undefined;
  const text = raw ?? key;
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (_m, name: string) =>
    vars[name] !== undefined ? String(vars[name]) : `{${name}}`,
  );
}

type LanguageContextValue = {
  lang: Language;
  setLang: (lang: Language) => void;
  /** Translate a dictionary key; falls back to the English text, then the key. */
  t: (key: string, vars?: Record<string, string | number>) => string;
};

const LanguageContext = createContext<LanguageContextValue>({
  lang: "en",
  setLang: () => {},
  t: (key) => translate("en", key),
});

/**
 * Language provider (owner, 2026-12-08, voice call; default changed to
 * English by owner order 2026-12-12 ~15:54 — Bengali default caused
 * problems, "ডিফল্ট এ ইংরেজি ই রাখো"): the whole site has two language
 * modes, Bengali and English. Default is English; the visitor's choice
 * is remembered in localStorage and applies on every page — a visitor
 * who saved Bengali keeps Bengali. No i18n library — hand-rolled
 * context + dictionary.
 */
export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Language>("en");

  // Read the remembered choice after mount (keeps the first render
  // identical to the server render, so hydration never mismatches).
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
      if (saved === "bn" || saved === "en") setLangState(saved);
    } catch {
      // Private mode / storage blocked — stay on English (the default).
    }
  }, []);

  // Keep <html lang> in step so screen readers pronounce correctly.
  useEffect(() => {
    document.documentElement.lang = lang === "bn" ? "bn" : "en";
  }, [lang]);

  const setLang = useCallback((next: Language) => {
    setLangState(next);
    try {
      window.localStorage.setItem(LANGUAGE_STORAGE_KEY, next);
    } catch {
      // Storage blocked — the choice just doesn't persist.
    }
  }, []);

  const t = useCallback(
    (key: string, vars?: Record<string, string | number>) => translate(lang, key, vars),
    [lang],
  );

  const value = useMemo(() => ({ lang, setLang, t }), [lang, setLang, t]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageContextValue {
  return useContext(LanguageContext);
}

/**
 * Translated text for server components (which cannot call the hook):
 * `<T k="nav.home" />` renders the current language's string.
 */
export function T({ k, vars }: { k: string; vars?: Record<string, string | number> }) {
  const { t } = useLanguage();
  return <>{t(k, vars)}</>;
}
