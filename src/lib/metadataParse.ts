/**
 * Metadata reply parsing + validation + keyword cleaning (Phase 1 fix,
 * owner 2026-11-30 — audit findings R3/R4/R9).
 *
 * Pure functions — no DOM, no React — so they can be unit-tested in Node.
 *
 * Why this exists: the old parser only understood one exact text format
 * ("Title: ..." / "Description: ..." / "Keywords: ..." on single lines).
 * At temperature 0.7 the model regularly drifts — JSON replies, multi-line
 * descriptions, numbered keyword lists — and the old parser silently
 * dropped the description, most keywords, or the whole result, while the
 * UI still showed the file as a success. This parser accepts JSON and
 * labelled text, joins multi-line sections, parses numbered and
 * comma-separated keyword lists, and validates the result before the UI
 * is allowed to call it a success. It never invents missing metadata.
 */

export type ParsedMetadata = {
  title: string;
  description: string;
  keywords: string[];
  negativeKeywords: string[];
  /** "json" when the reply parsed as JSON, "labelled" for Title:/... lines, "none" when nothing usable was found. */
  format: "json" | "labelled" | "none";
  /** True when the reply looks cut off mid-way (unbalanced braces/brackets, trailing comma, bare list number). */
  truncated: boolean;
  /** Non-fatal notes about the reply (e.g. JSON was malformed). */
  warnings: string[];
};

export type MetadataValidation = {
  valid: boolean;
  errors: string[];
  warnings: string[];
};

export type CleanedKeywords = {
  keywords: string[];
  /** Words actually dropped during cleaning (stopwords, too-short words, duplicates) — surfaced to the user, never silently discarded. */
  removed: string[];
};

/** How many of the ordered keywords count as "primary" (the ones marketplaces weigh most). The rest are secondary. */
export const PRIMARY_KEYWORD_COUNT = 10;

const STOPWORDS = new Set([
  "a", "an", "the", "of", "in", "on", "at", "to", "and", "or", "with", "for",
  "is", "are", "was", "were", "by", "from", "as", "it", "its", "this", "that",
  "be", "has", "have", "had", "over", "under", "into", "up", "down",
]);

/** Split one keyword value into items. Handles comma-separated lists and
 * numbered / bulleted lists ("1. sunset", "2) mountains", "- lake",
 * "• sunset • mountains • lake"), on one line or many. Meaningful
 * phrases ("golden hour") are kept intact — commas, newlines and bullet
 * characters separate keywords, spaces inside a phrase do not. */
export function parseKeywordList(value: string): string[] {
  const out: string[] = [];
  for (const rawLine of (value ?? "").split(/[\n,•]+/)) {
    let item = rawLine.trim();
    // Strip a leading list marker: "1.", "12)", "-", "•", "*".
    // The marker must NOT be followed by a digit — "3.5mm lens" is a
    // decimal measurement, not item 3 (Phase 1.1 fix F3).
    item = item.replace(/^\s*(?:\d{1,3}[.)](?!\d)\s*|[-•*]\s+)/, "").trim();
    // Strip surrounding quotes and bold markers the model sometimes adds.
    item = item.replace(/^["'`]+|["'`]+$/g, "").trim();
    item = stripMarkdownMarkers(item);
    if (item) out.push(item);
  }
  return out;
}

/** Strip markdown bold/italic markers wrapping a whole value, e.g.
 * "**Sunset**" → "Sunset", "** Sunset" → "Sunset". Only the outer
 * markers are removed; markers inside the text are left alone. */
function stripMarkdownMarkers(value: string): string {
  let out = value.trim();
  for (;;) {
    const next = out.replace(/^(\*\*|__|\*|_)+/, "").replace(/(\*\*|__|\*|_)+$/, "").trim();
    if (next === out) return out;
    out = next;
  }
}

function looksLikeJson(body: string): boolean {
  const t = body.trim();
  return t.startsWith("{") || /"title"\s*:/i.test(t) || /"keywords"\s*:/i.test(t);
}

/** Try to read the reply as a JSON object. Returns null when it is not
 * valid JSON (the caller then falls back to labelled text). */
function tryParseJson(body: string): Omit<ParsedMetadata, "format" | "truncated" | "warnings"> | null {
  const start = body.indexOf("{");
  const end = body.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  let obj: unknown;
  try {
    obj = JSON.parse(body.slice(start, end + 1));
  } catch {
    return null;
  }
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) return null;
  const lower: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) lower[k.toLowerCase()] = v;
  const asString = (v: unknown): string => (typeof v === "string" ? stripMarkdownMarkers(v.trim()) : "");
  const asList = (v: unknown): string[] => {
    if (Array.isArray(v)) return v.map((x) => stripMarkdownMarkers(String(x).trim())).filter(Boolean);
    if (typeof v === "string") return parseKeywordList(v);
    return [];
  };
  const title = asString(lower.title);
  const description = asString(lower.description);
  const keywords = asList(lower.keywords);
  const negativeKeywords = asList(lower.negativekeywords ?? lower["negative_keywords"] ?? lower["negative keywords"]);
  if (!title && !description && keywords.length === 0 && negativeKeywords.length === 0) return null;
  return { title, description, keywords, negativeKeywords };
}

/** Conservative cut-off detection. Only flags cases that are almost
 * certainly a truncated reply — it never flags a complete reply.
 * An unmatched double-quote is NOT used as a signal: legitimate prose
 * often contains one ("She said "hello and smiled.") and flagging it
 * was a false alarm (Phase 1.1 fix F5). */
function detectTruncation(raw: string): boolean {
  const t = raw.trim();
  if (!t) return false;
  if (/,\s*$/.test(t)) return true; // ends with a dangling comma
  if (/\n\s*\d{1,3}[.)]\s*$/.test(t)) return true; // ends with a bare list number
  const opens = (t.match(/{/g) ?? []).length;
  const closes = (t.match(/}/g) ?? []).length;
  if (opens > closes) return true;
  const ob = (t.match(/\[/g) ?? []).length;
  const cb = (t.match(/\]/g) ?? []).length;
  if (ob > cb) return true;
  return false;
}

type LabelledSections = {
  title: string;
  description: string;
  keywords: string[];
  negativeKeywords: string[];
};

/** Read "Title: / Description: / Keywords: / Negative keywords:" sections.
 * Each section runs until the next label (or the end of the reply), so a
 * multi-line description is kept whole instead of being cut after its
 * first line, and a keyword list may span several lines. */
function parseLabelled(body: string): LabelledSections {
  const out: LabelledSections = { title: "", description: "", keywords: [], negativeKeywords: [] };
  // The closing bold markers may sit before the colon ("**Title**:") or
  // after it ("**Title:**") — the common markdown form — so an optional
  // marker group is allowed on both sides of the colon (Phase 1.1 F2).
  const labelRe = /(^|\n)[ \t]*(?:\*\*)?(title|description|keywords|negative keywords)(?:\*\*)?[ \t]*:(?:\*\*)?[ \t]*/gim;
  const hits = [...body.matchAll(labelRe)];
  if (hits.length === 0) return out;
  const seen = new Set<string>();
  for (let i = 0; i < hits.length; i++) {
    const hit = hits[i]!;
    const label = (hit[2] ?? "").toLowerCase();
    if (seen.has(label)) continue; // first occurrence wins
    seen.add(label);
    const valueStart = (hit.index ?? 0) + hit[0].length;
    const valueEnd = i + 1 < hits.length ? (hits[i + 1]!.index ?? body.length) : body.length;
    const value = body.slice(valueStart, valueEnd).trim();
    if (label === "title") {
      // A title is one line of text — join wrapped lines with spaces,
      // and drop any stray bold markers left around the value.
      out.title = stripMarkdownMarkers(value.split(/\s+/).join(" ").trim());
    } else if (label === "description") {
      // Keep the whole description — join its lines with spaces.
      out.description = stripMarkdownMarkers(value.split(/\s+/).join(" ").trim());
    } else if (label === "keywords") {
      out.keywords = parseKeywordList(value);
    } else if (label === "negative keywords") {
      out.negativeKeywords = parseKeywordList(value);
    }
  }
  return out;
}

export function parseMetadata(text: string): ParsedMetadata {
  const warnings: string[] = [];
  const raw = (text ?? "").trim();
  if (!raw) {
    return { title: "", description: "", keywords: [], negativeKeywords: [], format: "none", truncated: false, warnings: ["The AI returned an empty reply."] };
  }
  // Strip a markdown code fence when the whole reply is wrapped in one.
  let body = raw;
  const fence = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence && fence[1] !== undefined) {
    const before = raw.slice(0, fence.index ?? 0).trim();
    const after = raw.slice((fence.index ?? 0) + fence[0].length).trim();
    if (!before && !after) body = fence[1].trim();
  }
  // 1. JSON first — a common format drift the old parser could not read.
  const json = tryParseJson(body);
  if (json) {
    return { ...json, format: "json", truncated: false, warnings };
  }
  if (looksLikeJson(body)) {
    warnings.push("The reply looked like JSON but could not be read, so the labelled text was used instead.");
  }
  // 2. Labelled text.
  const labelled = parseLabelled(body);
  const truncated = detectTruncation(raw);
  if (!labelled.title && !labelled.description && labelled.keywords.length === 0 && labelled.negativeKeywords.length === 0) {
    return {
      title: "", description: "", keywords: [], negativeKeywords: [],
      format: "none", truncated,
      warnings: [...warnings, "The reply did not contain a title, description or keywords in a readable format."],
    };
  }
  return { ...labelled, format: "labelled", truncated, warnings };
}

/**
 * Validate a parsed reply BEFORE the UI may call it a success.
 * Hard errors (valid = false): no title, or no keywords at all — a result
 * missing either must never be shown as "Done".
 * Warnings (valid, but shown on the card): no description, fewer keywords
 * than requested, or a reply that looks cut off. Nothing is invented to
 * fill the gaps.
 *
 * `finalKeywordCount` (Phase 1.1 fix F6): when the caller passes the
 * keyword count AFTER cleaning and deduplication (and after the platform
 * cap), the zero-check and the shortfall warning use that final count —
 * not the raw count from the AI reply. A reply of 30 duplicate keywords
 * that cleans down to 1 must warn "Only 1 of 30", not stay silent.
 * When omitted, the raw parsed count is used (unchanged behaviour).
 */
export function validateMetadata(parsed: ParsedMetadata, requestedKeywords: number, finalKeywordCount?: number): MetadataValidation {
  const errors: string[] = [];
  const warnings: string[] = [...parsed.warnings];
  const finalCount = finalKeywordCount ?? parsed.keywords.length;
  if (!parsed.title) errors.push("No title was returned.");
  if (finalCount === 0) {
    errors.push(
      parsed.keywords.length === 0
        ? "No keywords were returned."
        : "No usable keywords remained after cleaning."
    );
  }
  if (!parsed.description) warnings.push("No description was returned — regenerate or add one by hand.");
  if (finalCount > 0 && finalCount < requestedKeywords) {
    warnings.push(`Only ${finalCount} of ${requestedKeywords} requested keywords came back.`);
  }
  if (parsed.truncated) warnings.push("The reply looks cut off — some keywords may be missing. Try Regenerate.");
  return { valid: errors.length === 0, errors, warnings };
}

/**
 * Normalise a keyword list.
 * - Lower-cases, strips punctuation, collapses spaces.
 * - Single-word mode ON (the contributor's explicit toggle): splits
 *   phrases into words, as before.
 * - Single-word mode OFF (the default): meaningful phrases such as
 *   "golden hour" and "wildlife photography" are kept whole.
 * - Drops stopwords, words under 3 characters and duplicates — and
 *   RETURNS what was dropped in `removed`, so the UI can show it
 *   instead of silently discarding it. Nothing is invented.
 */
export function cleanKeywordList(raw: string[], singleWord: boolean): CleanedKeywords {
  const out: string[] = [];
  const removed: string[] = [];
  const seen = new Set<string>();
  const noteRemoved = (w: string) => {
    if (!removed.includes(w)) removed.push(w);
  };
  for (const item of raw) {
    const cleaned = item
      .toLowerCase()
      // Keep a decimal point that sits between two digits ("3.5mm") —
      // it is part of the measurement, not punctuation (Phase 1.1 F3).
      // Any other dot is stripped as punctuation.
      .replace(/[^a-z0-9\s.-]/g, " ")
      .replace(/\.(?!\d)|(?<!\d)\./g, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (!cleaned) continue;
    if (singleWord) {
      for (const w of cleaned.split(/[\s-]+/)) {
        const k = w.trim();
        if (!k) continue;
        if (k.length < 3 || STOPWORDS.has(k)) {
          noteRemoved(k);
          continue;
        }
        if (seen.has(k)) {
          noteRemoved(k);
          continue;
        }
        seen.add(k);
        out.push(k);
      }
    } else {
      // Keep the phrase whole; only drop it if it is nothing but a
      // stopword, too short to be a keyword, or a duplicate.
      if (STOPWORDS.has(cleaned) || cleaned.length < 3) {
        noteRemoved(cleaned);
        continue;
      }
      if (seen.has(cleaned)) {
        noteRemoved(cleaned);
        continue;
      }
      seen.add(cleaned);
      out.push(cleaned);
    }
  }
  return { keywords: out, removed };
}
