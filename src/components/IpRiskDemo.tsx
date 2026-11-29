"use client";

import { useState } from "react";
import IpRiskBadge, { type IpRiskLevel } from "./IpRiskBadge";

/**
 * IP Risk Checker — a real, working local scan.
 * Checks YOUR pasted title/keywords against a built-in list of
 * well-known brands, logos and protected characters, and shows
 * GREEN / YELLOW / RED. It runs in the browser; nothing is uploaded
 * and no AI service is used.
 *
 * It is a warning aid only. It does NOT clear intellectual property
 * rights and does NOT guarantee that Adobe Stock or any marketplace
 * will accept a file. Always review rights yourself before submitting.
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

export default function IpRiskDemo() {
  const [text, setText] = useState("");
  const [level, setLevel] = useState<IpRiskLevel | null>(null);
  const [matchedRed, setMatchedRed] = useState<string[]>([]);
  const [matchedYellow, setMatchedYellow] = useState<string[]>([]);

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

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <p className="text-sm font-semibold text-navy">IP Risk Checker — paste your title and keywords</p>
      <p className="mt-1 text-xs text-slate-500">Scans your words against a built-in list of well-known brands, logos and protected characters — in your browser, nothing uploaded.</p>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={3}
        placeholder="Example: red sports shoes on a white background, nike style running shoes"
        className="mt-3 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700"
      />
      <button type="button" onClick={check} disabled={!text.trim()} className="mt-3 rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50">
        Check IP risk
      </button>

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
      <p className="mt-4 text-sm text-slate-600"><strong>Important:</strong> This checker is a warning aid only. It does not clear intellectual property rights and does not guarantee that Adobe Stock or any other marketplace will accept a file. Always review rights yourself before submitting.</p>
    </div>
  );
}
