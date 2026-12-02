/**
 * IP Risk Checker — local text scan (Phase 1 fix, owner 2026-11-30 —
 * audit finding R5).
 *
 * Pure functions — no DOM, no React — so they can be unit-tested in Node.
 *
 * What was wrong: the old scan used `text.includes(term)` — plain
 * substring matching. "pineapple" matched "apple" (RED), "flagship"
 * matched "flag" (YELLOW), and a style hint such as "nike style" was
 * RED locally while the Gemini prompt's own rule says hints are YELLOW.
 *
 * The new scan:
 * - Word-boundary-aware matching (with [_-] treated as separators, so
 *   file names such as "nike_shoes.jpg" still match, while "pineapple"
 *   does not match "apple").
 * - Multi-word terms match across spaces or hyphens ("coca-cola" also
 *   matches "coca cola"; "red cross" also matches "red-cross").
 * - Generic phrases where a risky word is harmless ("apple pie",
 *   "apple juice", "apple tree") are blanked out before matching, so
 *   they are not flagged.
 * - A brand word used only as a style hint ("nike style") is YELLOW,
 *   matching the Gemini prompt's rule, instead of RED.
 * - One unified verdict per check surface: the local scan and the
 *   Gemini result are reconciled into a single GREEN/YELLOW/RED, and
 *   when they disagree the verdict is YELLOW with an explicit
 *   "manual review required" note — never two conflicting badges.
 *
 * This is a warning aid only. It never claims legal clearance and never
 * guarantees that Adobe Stock or any marketplace will accept a file.
 */

import type { IpRiskLevel } from "../components/IpRiskBadge";

export type IpMatch = { term: string; hint?: boolean };

export type IpScanResult = {
  level: IpRiskLevel;
  red: IpMatch[];
  yellow: IpMatch[];
};

export const RED_TERMS = [
  "nike", "adidas", "apple", "samsung", "coca-cola", "coke", "pepsi",
  "mcdonald", "disney", "mickey mouse", "marvel", "batman", "superman",
  "spider-man", "spiderman", "star wars", "lego", "ferrari", "bmw",
  "mercedes", "toyota", "google", "facebook", "instagram", "youtube",
  "netflix", "amazon", "iphone", "microsoft", "windows", "nintendo",
  "pokemon", "hello kitty", "barbie", "fifa", "olympic", "red cross",
  "red crescent", "united nations", "world health", "who logo",
  "playstation", "xbox", "harry potter", "lord of the rings",
];

export const YELLOW_TERMS = [
  "logo", "brand", "celebrity", "famous", "cartoon character",
  "movie star", "singer", "footballer", "trademark", "flag",
  "emblem", "mascot", "superhero", "fictional character",
];

/**
 * Generic phrases in which a risky word is harmless — the word is part
 * of an everyday thing, not a brand. These are blanked out before the
 * term lists are checked, so "apple pie with cinnamon" is not flagged
 * for "apple". Only whole phrases are blanked; a lone "apple" (as in
 * "apple iphone case") still matches.
 */
export const SAFE_PHRASES = [
  "apple pie", "apple juice", "apple cider", "apple sauce", "apple tree",
  "apple orchard", "apple blossom", "apple tart", "apple cake",
  "apple fritter", "apple crumble", "apple harvest", "apple picking",
  "apple butter", "apple strudel", "crab apple",
];

/** Words that turn a brand mention into a mere hint ("nike style") —
 * the Gemini prompt's rule is that hints are YELLOW, not RED. */
const HINT_WORDS = ["style", "styled", "inspired", "inspiration", "similar", "lookalike", "look-alike"];

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** A term as a regex that matches the whole term only: letters/digits
 * must not touch either end (so "apple" never matches "pineapple"),
 * while spaces, hyphens and underscores count as separators (so file
 * names such as "nike_shoes.jpg" still match). */
function termPattern(term: string): RegExp {
  const parts = term.split(/[\s-]+/).map(escapeRegExp);
  return new RegExp(`(?<![A-Za-z0-9])${parts.join("[\\s_-]+")}(?![A-Za-z0-9])`, "gi");
}

function blankSafePhrases(text: string): string {
  let out = text;
  for (const phrase of SAFE_PHRASES) {
    const pattern = new RegExp(
      `(?<![A-Za-z0-9])${phrase.split(/[\s-]+/).map(escapeRegExp).join("[\\s_-]+")}(?![A-Za-z0-9])`,
      "gi"
    );
    out = out.replace(pattern, (m) => " ".repeat(m.length));
  }
  return out;
}

/** Small connector words allowed between a hint word and the brand it
 * describes ("inspired by nike", "similar to nike", "style of nike"). */
const HINT_CONNECTORS = new Set(["by", "of", "to"]);

type WordToken = { word: string; start: number; end: number };

function tokenize(text: string): WordToken[] {
  const out: WordToken[] = [];
  for (const m of text.matchAll(/[a-z0-9]+/gi)) {
    out.push({ word: m[0].toLowerCase(), start: m.index ?? 0, end: (m.index ?? 0) + m[0].length });
  }
  return out;
}

/** True when a hint word is DIRECTLY associated with the brand match:
 * immediately before it, immediately after it, or two words before it
 * with a connector word in between ("inspired by nike"). A hint word
 * that merely sits nearby — e.g. "style" belonging to "nike" in
 * "nike style running, adidas shoes" — does NOT downgrade a different
 * brand: "adidas" stays RED. (Phase 1.1 fix F1 — the old ±20-character
 * window misattributed hints across brands.) */
function isHinted(tokens: WordToken[], index: number, length: number): boolean {
  const first = tokens.findIndex((t) => t.start >= index && t.end <= index + length);
  if (first < 0) return false;
  let last = first;
  while (last + 1 < tokens.length && tokens[last + 1]!.end <= index + length) last++;
  const isHint = (i: number) => i >= 0 && i < tokens.length && HINT_WORDS.includes(tokens[i]!.word);
  const isConnector = (i: number) => i >= 0 && i < tokens.length && HINT_CONNECTORS.has(tokens[i]!.word);
  // "look-alike" is two tokens ("look" + "alike") after tokenising.
  const isLookAlikeAt = (i: number) =>
    i >= 0 && i + 1 < tokens.length && tokens[i]!.word === "look" && tokens[i + 1]!.word === "alike";
  // Hint word immediately after the brand ("nike style", "nike look-alike")
  // or immediately before it ("style nike").
  if (isHint(last + 1) || isLookAlikeAt(last + 1)) return true;
  if (isHint(first - 1) || isLookAlikeAt(first - 2)) return true;
  // Hint word two words before with a connector between
  // ("inspired by nike", "similar to nike", "style of nike").
  if (isHint(first - 2) && isConnector(first - 1)) return true;
  return false;
}

/** Local scan of pasted words or a file name. Deterministic: the same
 * text always gives the same result. */
export function scanIpText(text: string): IpScanResult {
  const clean = blankSafePhrases((text ?? "").toLowerCase());
  const tokens = tokenize(clean);
  const red: IpMatch[] = [];
  const yellow: IpMatch[] = [];
  for (const term of RED_TERMS) {
    const matches = [...clean.matchAll(termPattern(term))];
    if (matches.length === 0) continue;
    // A brand word that only appears as a style hint is YELLOW;
    // a real occurrence anywhere makes it RED.
    const allHinted = matches.every((m) => isHinted(tokens, m.index ?? 0, m[0].length));
    if (allHinted) yellow.push({ term, hint: true });
    else red.push({ term });
  }
  for (const term of YELLOW_TERMS) {
    if ([...clean.matchAll(termPattern(term))].length > 0) yellow.push({ term });
  }
  const level: IpRiskLevel = red.length > 0 ? "red" : yellow.length > 0 ? "yellow" : "green";
  return { level, red, yellow };
}

export type GeminiIpCheck = {
  level: IpRiskLevel;
  terms: string[];
  reason: string;
};

/**
 * Reconcile the local scan with the Gemini check into ONE verdict.
 * - No Gemini result yet: the local verdict stands.
 * - Both agree: that level, with Gemini's reason attached.
 * - They disagree: YELLOW, with an explicit note that manual review is
 *   required — the contributor must never see two conflicting badges.
 */
export function reconcileIpResults(
  local: IpScanResult,
  gemini: GeminiIpCheck | null
): { level: IpRiskLevel; explanation: string; disagreement: boolean } {
  const label = (l: IpRiskLevel) => l.toUpperCase();
  if (!gemini) {
    return {
      level: local.level,
      explanation:
        local.level === "green"
          ? "No obvious IP indicators were found in the local scan."
          : local.level === "red"
            ? "The local scan found protected brand or character terms — see the flagged words below."
            : "The local scan found words that need a human review — see the unclear words below.",
      disagreement: false,
    };
  }
  if (local.level === gemini.level) {
    return {
      level: local.level,
      explanation: `Local scan and Gemini agree: ${label(local.level)}.${gemini.reason ? ` ${gemini.reason}` : ""}`,
      disagreement: false,
    };
  }
  return {
    level: "yellow",
    explanation: `Local scan says ${label(local.level)} but Gemini says ${label(gemini.level)} — manual review required before submitting.`,
    disagreement: true,
  };
}
