"use client";

import { useState } from "react";

/**
 * Code viewer for the Vector Script Library.
 * Copy Code and Download .jsx — contributors can download the script
 * and save it on their own computer (per the owner's instruction,
 * 2026-11-29: download is allowed; this supersedes the Phase 1
 * "Copy Code only, no download" rule).
 */
export default function CodeViewer({ title, language, code, downloadFileName }: { title: string; language: string; code: string; downloadFileName?: string }) {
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
  const download = () => {
    const blob = new Blob([code], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = downloadFileName || "illustrator-script.jsx";
    a.click();
    URL.revokeObjectURL(url);
  };
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-bg px-4 py-3">
        <div>
          <p className="text-sm font-semibold text-navy">{title}</p>
          <p className="text-xs text-slate-500">{language} · Code Viewer</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={copy} className="rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-navyDark">
            {copied ? "Copied ✓" : "Copy Code"}
          </button>
          {downloadFileName && (
            <button type="button" onClick={download} className="rounded-lg bg-cyan px-4 py-2 text-sm font-semibold text-white hover:opacity-90">
              Download .jsx ↓
            </button>
          )}
        </div>
      </div>
      <pre className="overflow-x-auto bg-slate p-4 text-xs leading-relaxed text-white"><code>{code}</code></pre>
      <p className="border-t border-slate-200 px-4 py-2 text-xs text-slate-500">Review the code before running it. Save your file first — scripts change the document.</p>
    </div>
  );
}
