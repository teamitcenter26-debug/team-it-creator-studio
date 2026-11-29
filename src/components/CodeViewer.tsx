"use client";

import { useState } from "react";

/**
 * Code viewer for the Vector Script Library.
 * Copy Code only — intentionally NO Download button (per brief).
 */
export default function CodeViewer({ title, language, code }: { title: string; language: string; code: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-bg px-4 py-3">
        <div>
          <p className="text-sm font-semibold text-navy">{title}</p>
          <p className="text-xs text-slate-500">{language} · Code Viewer</p>
        </div>
        <button type="button" onClick={copy} className="rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-navyDark">
          {copied ? "Copied ✓" : "Copy Code"}
        </button>
      </div>
      <pre className="overflow-x-auto bg-slate p-4 text-xs leading-relaxed text-white"><code>{code}</code></pre>
      <p className="border-t border-slate-200 px-4 py-2 text-xs text-slate-500">Demo preview — scripts are shown for review. No download is provided.</p>
    </div>
  );
}
