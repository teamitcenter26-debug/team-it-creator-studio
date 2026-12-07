/**
 * TXT-file import for Gemini API keys (owner, voice call 2026-12-06 ~16:48).
 *
 * A contributor can save several Gemini API keys in one .txt file (one key
 * per line) and import them all at once into the key pool, instead of
 * pasting them one by one. The file is read client-side with FileReader
 * and is NEVER uploaded anywhere — the keys land in the same browser
 * localStorage pool (`itcs_gemini_api_keys`) as manually added keys, so
 * they persist exactly the same way: sign-out only clears the Supabase
 * auth token, never this pool, so imported keys survive logout → login
 * on the same browser. On a different browser/device the contributor
 * re-imports the same .txt file to restore them.
 *
 * Pure functions only — no React, no storage access here — so the
 * harness `scripts/test-key-import.ts` can test them in plain Node.
 *
 * CH-42 (Gate 1 / P5): the parser below is UNCHANGED. The UI entry
 * point for TXT import moved into the Dashboard API Key Settings
 * section (src/components/ApiKeySettings.tsx) as the bulk-add path;
 * `bulkImportGeminiKeys` below is that path — it merges a file's keys
 * against the apiKeyStore pool and saves the fresh ones there. The
 * Video Studio dialog keeps a link to the Dashboard section, not a
 * copy of the import UI.
 */

import { readKeyPool, saveKey, type KeyValueStorage } from "./apiKeyStore";

export type KeyImportParse = {
  /** Trimmed lines that look like Gemini keys, in file order. */
  candidates: string[];
  /** Non-empty lines that do not look like Gemini keys. Blank lines are
   * ignored and are NOT counted here. */
  invalid: number;
};

export type KeyImportResult = {
  added: number;
  duplicates: number;
  invalid: number;
  /** The new keys to append to the pool, in file order. */
  fresh: string[];
};

/**
 * A line looks like a Gemini API key when it starts with "AIza" or "AQ."
 * (Google AI Studio now also issues keys starting with "AQ.") and has
 * more than just the prefix (a bare prefix line is not a key).
 */
export function looksLikeGeminiKey(line: string): boolean {
  return (line.startsWith("AIza") || line.startsWith("AQ.")) && line.length > 4;
}

export function parseKeyImportText(text: string): KeyImportParse {
  const candidates: string[] = [];
  let invalid = 0;
  for (const rawLine of text.split(/\r\n|\r|\n/)) {
    const line = rawLine.trim();
    if (!line) continue; // blank lines ignored, not counted
    if (looksLikeGeminiKey(line)) candidates.push(line);
    else invalid += 1;
  }
  return { candidates, invalid };
}

/**
 * Merges a file's keys into an existing pool (list of key strings).
 * Keys already in the pool — or repeated inside the file — count as
 * duplicates and are skipped. Returns the fresh keys to append plus
 * the counts the dialog reports.
 */
export function mergeKeyImport(existingKeys: string[], text: string): KeyImportResult {
  const { candidates, invalid } = parseKeyImportText(text);
  const existing = new Set(existingKeys);
  const seen = new Set<string>();
  const fresh: string[] = [];
  let duplicates = 0;
  for (const candidate of candidates) {
    if (existing.has(candidate) || seen.has(candidate)) {
      duplicates += 1;
      continue;
    }
    seen.add(candidate);
    fresh.push(candidate);
  }
  return { added: fresh.length, duplicates, invalid, fresh };
}

/**
 * Bulk-add path for the Dashboard API Key Settings section (CH-42):
 * merges a .txt file's Gemini keys against the stored pool and saves
 * the fresh ones through apiKeyStore (one key per line, duplicates
 * skipped, per-line counts in the returned report). The file itself
 * is read client-side by the caller and is never uploaded.
 */
export function bulkImportGeminiKeys(text: string, storage?: KeyValueStorage | null): KeyImportResult {
  const pool = readKeyPool("gemini", storage);
  const result = mergeKeyImport(
    pool.keys.map((k) => k.key),
    text,
  );
  for (const key of result.fresh) {
    saveKey("gemini", key, storage);
  }
  return result;
}
