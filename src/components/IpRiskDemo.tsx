"use client";

import { useState } from "react";
import IpRiskBadge, { type IpRiskLevel } from "./IpRiskBadge";

/**
 * IP Risk Checker — NONFUNCTIONAL DEMONSTRATION.
 * Preset example buttons only show the three states. No real AI, no API,
 * no analysis of user input. It never implies IP clearance or acceptance.
 */
export default function IpRiskDemo() {
  const [level, setLevel] = useState<IpRiskLevel>("green");
  const examples: { level: IpRiskLevel; label: string; hint: string }[] = [
    { level: "green", label: "Example: original landscape photo", hint: "Show GREEN" },
    { level: "yellow", label: "Example: artwork with an unclear element", hint: "Show YELLOW" },
    { level: "red", label: "Example: artwork with a recognisable brand mark", hint: "Show RED" },
  ];
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <p className="rounded-md bg-yellow-50 px-3 py-2 text-sm font-medium text-yellow-800">Demo preview — not a working tool. These buttons only switch between three preset examples.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        {examples.map((ex) => (
          <button key={ex.level} type="button" onClick={() => setLevel(ex.level)} aria-pressed={level === ex.level} className={`rounded-lg border px-4 py-2 text-sm font-semibold ${level === ex.level ? "border-navy bg-navy text-white" : "border-slate-300 bg-white text-slate-700 hover:bg-bg"}`}>
            {ex.hint}
          </button>
        ))}
      </div>
      <p className="mt-3 text-sm text-slate-600">{examples.find((e) => e.level === level)?.label}</p>
      <div className="mt-4"><IpRiskBadge level={level} /></div>
      <p className="mt-4 text-sm text-slate-600"><strong>Important:</strong> This checker is a warning aid only. It does not clear intellectual property rights and does not guarantee that Adobe Stock or any other marketplace will accept a file. Always review rights yourself before submitting.</p>
    </div>
  );
}
