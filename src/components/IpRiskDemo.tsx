"use client";

import { useState } from "react";
import IpRiskBadge, { type IpRiskLevel } from "./IpRiskBadge";
import { GeminiKeyModal, useGeminiKey } from "./StudioControls";
import { callGeminiWithPool, readKeyPool } from "@/lib/gemini";

/**
 * IP Risk Checker — two ways to check, both in your browser:
 * 1. A local scan against a built-in list of well-known brands, logos
 *    and protected characters — works with no key at all.
 * 2. "Check with Gemini" — sends your pasted title/keywords to Gemini
 *    2.0 Flash with YOUR OWN free Gemini key (the same shared key pool
 *    the Metadata studio and Video Studio use) and asks it to flag
 *    trademarked brands, organisation emblems, flags, protected
 *    characters and other IP risks. No image is sent, only your words.
 *
 * Both show GREEN / YELLOW / RED. Both are a warning aid only — neither
 * clears intellectual property rights, and neither guarantees that
 * Adobe Stock or any marketplace will accept a file. Always review
 * rights yourself before submitting.
 */
const RED_TERMS = [
  "nike", "adidas", "apple", "samsung", "coca-cola", "coke", "pepsi",
  "mcdonald", "disney", "mickey mouse", "marvel", "batman", "superman",
  "spider-man", "spiderman", "star wars", "lego", "ferrari", "bmw",
  "mercedes", "toyota", "google", "facebook", "instagram", "youtube",
  "netflix", "amazon", "iphone", "microsoft", "windows", "nintendo",
  "pokemon", "hello kitty", "barbie", "fifa", "olympic", "red cross",
  "red crescent", "united nations", "world health", "who logo",
  "playstation", "xbox", "harry potter", "lord of the rings",
];

const YELLOW_TERMS = [
  "logo", "brand", "celebrity", "famous", "cartoon character",
  "movie star", "singer", "footballer", "trademark", "flag",
  "emblem", "mascot", "superhero", "fictional character",
];

const GEMINI_IP_PROMPT = (text: string) =>
  `You check stock-photo titles and keywords for intellectual-property risk. Flag anything that could be a trademarked brand, a famous logo, an international-organisation emblem (WHO, United Nations, Red Cross, Red Crescent), a government or national emblem, a national flag, a protected fictional character, a celebrity, or another protected work. Also flag words that only hint at a brand or character (for example "nike style").

Title and keywords to check:
"${text}"

Reply in exactly this format, nothing else:
LEVEL: GREEN or YELLOW or RED
TERMS: comma-separated risky words, or "none"
REASON: one short sentence explaining the level

Use RED when a clear protected brand, logo, emblem, flag, character or celebrity is present. Use YELLOW when something is only unclear or a hint. Use GREEN when nothing risky is present.`;

/** Reads LEVEL / TERMS / REASON out of Gemini's reply. Returns null when the reply does not follow the format. */
function parseGeminiIpReply(reply: string): { level: IpRiskLevel; terms: string[]; reason: string } | null {
  const levelMatch = reply.match(/LEVEL\s*:\s*(GREEN|YELLOW|RED)/i);
  if (!levelMatch) return null;
  const level = levelMatch[1]!.toLowerCase() as IpRiskLevel;
  const termsMatch = reply.match(/TERMS\s*:\s*([^\n]*)/i);
  const terms = (termsMatch?.[1] ?? "")
    .split(",")
    .map((t) => t.trim())
    .filter((t) => t && t.toLowerCase() !== "none");
  const reasonMatch = reply.match(/REASON\s*:\s*([\s\S]*)/i);
  const reason = (reasonMatch?.[1] ?? "")
    .trim()
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)[0] ?? "";
  return { level, terms, reason };
}

export default function IpRiskDemo() {
  const gemini = useGeminiKey();
  const [text, setText] = useState("");
  const [level, setLevel] = useState<IpRiskLevel | null>(null);
  const [matchedRed, setMatchedRed] = useState<string[]>([]);
  const [matchedYellow, setMatchedYellow] = useState<string[]>([]);
  const [keyModalOpen, setKeyModalOpen] = useState(false);
  const [checkingGemini, setCheckingGemini] = useState(false);
  const [geminiLevel, setGeminiLevel] = useState<IpRiskLevel | null>(null);
  const [geminiTerms, setGeminiTerms] = useState<string[]>([]);
  const [geminiReason, setGeminiReason] = useState("");
  const [geminiUsed, setGeminiUsed] = useState("");
  const [geminiError, setGeminiError] = useState("");

  const check = () => {
    const lower = ` ${text.toLowerCase()} `;
    const red = RED_TERMS.filter((t) => lower.includes(t));
    const yellow = YELLOW_TERMS.filter((t) => lower.includes(t));
    setMatchedRed(red);
    setMatchedYellow(yellow);
    if (red.length > 0) setLevel("red");
    else if (yellow.length > 0) setLevel("yellow");
    else setLevel("green");
  };

  const checkWithGemini = async () => {
    // Read the pool fresh — the contributor may have added a key in the
    // Metadata studio above without this checker re-mounting.
    const pool = readKeyPool();
    if (pool.keys.length === 0) {
      setKeyModalOpen(true);
      return;
    }
    setCheckingGemini(true);
    setGeminiError("");
    setGeminiLevel(null);
    try {
      const result = await callGeminiWithPool(pool.keys, pool.activeId, GEMINI_IP_PROMPT(text), null);
      const parsed = parseGeminiIpReply(result.text);
      if (!parsed) {
        setGeminiError("Gemini's reply could not be read. Try again.");
        return;
      }
      setGeminiLevel(parsed.level);
      setGeminiTerms(parsed.terms);
      setGeminiReason(parsed.reason);
      setGeminiUsed(`Checked with Gemini · key ${result.usedKeyMasked}${result.rotated ? " (switched key after quota)" : ""}`);
    } catch (e) {
      setGeminiError(e instanceof Error ? e.message : "Gemini could not be reached. Try again.");
    } finally {
      setCheckingGemini(false);
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <p className="text-sm font-semibold text-navy">IP Risk Checker — paste your title and keywords</p>
      <p className="mt-1 text-xs text-slate-500">Scans your words against a built-in list of well-known brands, logos and protected characters — in your browser, nothing uploaded. Or check with Gemini using your own free Gemini key for a deeper scan.</p>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={3}
        placeholder="Example: red sports shoes on a white background, nike style running shoes"
        className="mt-3 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700"
      />
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={check} disabled={!text.trim()} className="rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50">
          Check IP risk
        </button>
        <button
          type="button"
          onClick={checkWithGemini}
          disabled={!text.trim() || checkingGemini}
          className="rounded-lg bg-cyan px-5 py-3 text-sm font-semibold text-white hover:bg-cyan-dark disabled:opacity-50"
        >
          {checkingGemini ? "Checking with Gemini…" : "Check with Gemini"}
        </button>
      </div>
      {!gemini.keySaved ? (
        <p className="mt-3 text-sm text-slate-600">
          The Gemini check uses your own free Gemini key (stored in this browser only).{" "}
          <button type="button" onClick={() => setKeyModalOpen(true)} className="font-semibold text-cyan-dark hover:underline">
            Add a Gemini key
          </button>
        </p>
      ) : (
        <p className="mt-3 text-xs text-slate-500">
          Gemini check uses your saved key ({gemini.keys.length} {gemini.keys.length === 1 ? "key" : "keys"} in this browser) — the Active key is tried first.
        </p>
      )}
      <GeminiKeyModal gemini={gemini} open={keyModalOpen} onClose={() => setKeyModalOpen(false)} />

      {level && (
        <div className="mt-4">
          <IpRiskBadge level={level} />
          {matchedRed.length > 0 && (
            <p className="mt-3 text-sm text-red-700"><strong>Flagged:</strong> {matchedRed.join(", ")} — these look like protected brands or characters. Remove them or do not submit work containing them.</p>
          )}
          {matchedRed.length === 0 && matchedYellow.length > 0 && (
            <p className="mt-3 text-sm text-amber-700"><strong>Unclear words:</strong> {matchedYellow.join(", ")} — review these by hand before submitting.</p>
          )}
          {matchedRed.length === 0 && matchedYellow.length === 0 && (
            <p className="mt-3 text-sm text-slate-600">No obvious IP indicators were found in the words you pasted. This is not a clearance — check the image itself too.</p>
          )}
        </div>
      )}

      {geminiError && (
        <p className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{geminiError}</p>
      )}
      {geminiLevel && (
        <div className="mt-4">
          <p className="text-sm font-semibold text-navy">Gemini check</p>
          <div className="mt-2">
            <IpRiskBadge level={geminiLevel} />
          </div>
          {geminiTerms.length > 0 && (
            <p className="mt-3 text-sm text-red-700"><strong>Flagged by Gemini:</strong> {geminiTerms.join(", ")}</p>
          )}
          {geminiReason && <p className="mt-2 text-sm text-slate-600">{geminiReason}</p>}
          {geminiLevel === "green" && geminiTerms.length === 0 && (
            <p className="mt-2 text-sm text-slate-600">Gemini found no obvious IP risk in these words. This is not a clearance — check the image itself too.</p>
          )}
          {geminiUsed && <p className="mt-2 text-xs text-slate-500">{geminiUsed}</p>}
        </div>
      )}

      <p className="mt-4 text-sm text-slate-600"><strong>Important:</strong> This checker is a warning aid only. It does not clear intellectual property rights and does not guarantee that Adobe Stock or any other marketplace will accept a file. Always review rights yourself before submitting.</p>
    </div>
  );
}
