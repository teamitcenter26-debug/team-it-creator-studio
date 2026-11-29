"use client";

import { useState } from "react";

type Marketplace = "adobe" | "shutterstock" | "freepik" | "dreamstime";

const MARKETPLACES: { id: Marketplace; name: string; keywordMax: number; note: string }[] = [
  { id: "adobe", name: "Adobe Stock", keywordMax: 49, note: "Max 49 keywords · title up to 200 characters." },
  { id: "shutterstock", name: "Shutterstock", keywordMax: 50, note: "Max 50 keywords · title up to 200 characters." },
  { id: "freepik", name: "Freepik", keywordMax: 50, note: "Keyword-first metadata · max 50 keywords." },
  { id: "dreamstime", name: "Dreamstime", keywordMax: 50, note: "Max 50 keywords · title and keywords for Dreamstime." },
];

const STOPWORDS = new Set([
  "a", "an", "the", "of", "in", "on", "at", "to", "and", "or", "with", "for",
  "is", "are", "was", "were", "by", "from", "as", "it", "its", "this", "that",
  "be", "has", "have", "had", "an", "over", "under", "into", "up", "down",
]);

function cleanWords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/[\s-]+/)
    .map((w) => w.trim())
    .filter((w) => w.length > 2 && !STOPWORDS.has(w));
}

function titleCase(text: string): string {
  const t = text.trim().replace(/\s+/g, " ");
  if (!t) return "";
  return t.charAt(0).toUpperCase() + t.slice(1);
}

function truncateAtWord(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const lastSpace = cut.lastIndexOf(" ");
  return (lastSpace > 0 ? cut.slice(0, lastSpace) : cut).trim();
}

/**
 * Metadata Generator — a real, working tool.
 * Builds a title, description and keyword list from your own words,
 * shaped for the marketplace you pick, with that marketplace's
 * keyword limit applied. Everything runs in the browser: nothing is
 * uploaded and no AI service is connected. It formats and organises
 * YOUR words — it does not invent or AI-generate metadata.
 */
export default function MetadataStudio() {
  const [subject, setSubject] = useState("");
  const [extra, setExtra] = useState("");
  const [marketplace, setMarketplace] = useState<Marketplace>("adobe");
  const [result, setResult] = useState<{ title: string; description: string; keywords: string[]; dropped: string[] } | null>(null);
  const [copied, setCopied] = useState("");
  const [error, setError] = useState("");

  const mp = MARKETPLACES.find((m) => m.id === marketplace)!;

  const generate = () => {
    setError("");
    setCopied("");
    const cleanSubject = subject.trim().replace(/\s+/g, " ");
    if (!cleanSubject) {
      setError("Please describe your image first — what is in it?");
      return;
    }
    const title = truncateAtWord(titleCase(cleanSubject), 200);
    const description = `${title}.`;
    const seen = new Set<string>();
    const keywords: string[] = [];
    const dropped: string[] = [];
    const add = (w: string) => {
      const k = w.toLowerCase().trim();
      if (!k || seen.has(k)) return;
      seen.add(k);
      if (keywords.length < mp.keywordMax) keywords.push(k);
      else dropped.push(k);
    };
    cleanWords(cleanSubject).forEach(add);
    extra.split(",").map((w) => w.trim()).filter(Boolean).forEach(add);
    setResult({ title, description, keywords, dropped });
  };

  const copyText = async (label: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(label);
      setTimeout(() => setCopied(""), 2000);
    } catch {
      setCopied("");
    }
  };

  const downloadTxt = () => {
    if (!result) return;
    const text = [
      `Marketplace: ${mp.name}`,
      ``,
      `Title:`,
      result.title,
      ``,
      `Description:`,
      result.description,
      ``,
      `Keywords (${result.keywords.length}):`,
      result.keywords.join(", "),
    ].join("\n");
    const blob = new Blob([text], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "metadata.txt";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-200 bg-bg px-4 py-3">
        <p className="text-sm font-semibold text-navy">Metadata Generator — title, description and keywords</p>
        <p className="mt-1 text-xs text-slate-500">Runs entirely in your browser. Nothing is uploaded and no AI service is used — it formats and organises your own words for the marketplace you pick.</p>
      </div>

      <div className="p-4 sm:p-6">
        <label className="block text-sm font-semibold text-navy" htmlFor="mg-subject">
          What is in your image?
        </label>
        <textarea
          id="mg-subject"
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          rows={3}
          placeholder="Example: a red autumn leaf on a wooden table with soft morning light"
          className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700"
        />

        <label className="mt-4 block text-sm font-semibold text-navy" htmlFor="mg-extra">
          Extra keywords (optional, comma separated)
        </label>
        <input
          id="mg-extra"
          type="text"
          value={extra}
          onChange={(e) => setExtra(e.target.value)}
          placeholder="autumn, nature, close up, warm light"
          className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700"
        />

        <p className="mt-4 text-sm font-semibold text-navy">Marketplace</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {MARKETPLACES.map((m) => (
            <button key={m.id} type="button" onClick={() => setMarketplace(m.id)} aria-pressed={marketplace === m.id} className={`rounded-lg border px-4 py-2 text-sm font-semibold ${marketplace === m.id ? "border-navy bg-navy text-white" : "border-slate-300 bg-white text-slate-700 hover:bg-bg"}`}>
              {m.name}
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs text-slate-500">{mp.note}</p>

        {error && <p className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{error}</p>}

        <button type="button" onClick={generate} className="mt-4 rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navyDark">
          Generate metadata
        </button>

        {result && (
          <div className="mt-6 space-y-5 border-t border-slate-200 pt-6">
            <div>
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold text-navy">Title ({result.title.length}/200)</p>
                <button type="button" onClick={() => copyText("title", result.title)} className="rounded-lg border border-slate-300 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-bg">
                  {copied === "title" ? "Copied ✓" : "Copy title"}
                </button>
              </div>
              <p className="mt-2 rounded-lg bg-bg px-3 py-2 text-sm text-slate-700">{result.title}</p>
            </div>

            <div>
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold text-navy">Description</p>
                <button type="button" onClick={() => copyText("description", result.description)} className="rounded-lg border border-slate-300 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-bg">
                  {copied === "description" ? "Copied ✓" : "Copy description"}
                </button>
              </div>
              <p className="mt-2 rounded-lg bg-bg px-3 py-2 text-sm text-slate-700">{result.description}</p>
            </div>

            <div>
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold text-navy">Keywords ({result.keywords.length}/{mp.keywordMax})</p>
                <button type="button" onClick={() => copyText("keywords", result.keywords.join(", "))} className="rounded-lg border border-slate-300 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-bg">
                  {copied === "keywords" ? "Copied ✓" : "Copy keywords"}
                </button>
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {result.keywords.map((k) => (
                  <span key={k} className="rounded-full bg-bg px-3 py-1 text-xs text-slate-700">{k}</span>
                ))}
              </div>
              {result.dropped.length > 0 && (
                <p className="mt-2 text-xs text-amber-700">{result.dropped.length} keyword(s) left out — {mp.name} allows {mp.keywordMax}. Dropped: {result.dropped.join(", ")}</p>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => copyText("all", `Title: ${result.title}\nDescription: ${result.description}\nKeywords: ${result.keywords.join(", ")}`)} className="rounded-lg bg-cyan px-5 py-3 text-sm font-semibold text-white hover:opacity-90">
                {copied === "all" ? "Copied all ✓" : "Copy all"}
              </button>
              <button type="button" onClick={downloadTxt} className="rounded-lg border border-navy bg-white px-5 py-3 text-sm font-semibold text-navy hover:bg-bg">
                Download as .txt ↓
              </button>
            </div>
            <p className="text-xs text-slate-500">Review every word before you submit — you are responsible for the rights to your work, and each marketplace makes its own decision.</p>
          </div>
        )}
      </div>
    </div>
  );
}
