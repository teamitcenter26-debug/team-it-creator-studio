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
 */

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
 * A line looks like a Gemini API key when it starts with "AIza" and has
 * more than just the prefix (a bare "AIza" line is not a key).
 */
export function looksLikeGeminiKey(line: string): boolean {
  return line.startsWith("AIza") && line.length > 4;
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
