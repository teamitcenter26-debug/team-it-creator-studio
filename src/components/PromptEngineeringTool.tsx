"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  CAMERA_ANGLES,
  CATEGORIES,
  LIGHTINGS,
  PROMPT_LENGTHS,
  STYLES,
  TYPES,
  generatePrompts,
  type PromptLength,
} from "@/lib/prompt-engine-data";
import { TOOL_USE_NOUNS, useToolDailyQuota } from "@/lib/toolQuota";

/**
 * Prompt Engineering — Stock Image Prompt Generator (owner, 2026-12-02).
 *
 * Local prompt engine: prompts are composed in the browser from a
 * per-category fragment library (src/lib/prompt-engine-data.ts) — no
 * external API, no AI key, nothing leaves the browser.
 *
 * Every button works: Generate builds the requested number of distinct
 * prompts; each prompt card has its own Copy button; Copy All copies
 * every prompt; Clear All empties the list; Export CSV / Export TXT
 * download the list. Copy shows "Copied ✓" feedback.
 */

const ADDITIONAL_DIRECTION_PLACEHOLDER =
  "Example: emphasize luxury styling, no people, centered composition, generous white margins, realistic texture detail.";

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      return true;
    } catch {
      return false;
    }
  }
}

function downloadFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function csvEscape(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}

const selectClass =
  "w-full rounded-lg border border-slate-700 bg-slate px-3 py-2.5 text-sm text-white outline-none focus:border-[#00ADF1]";
const labelClass = "mb-1.5 block text-sm font-semibold text-white";

export default function PromptEngineeringTool() {
  const [category, setCategory] = useState<string>("Business");
  const [type, setType] = useState<string>("Photo");
  const [length, setLength] = useState<PromptLength>("Detailed");
  const [count, setCount] = useState<number>(6);
  const [style, setStyle] = useState<string>("Auto");
  const [lighting, setLighting] = useState<string>("Auto");
  const [cameraAngle, setCameraAngle] = useState<string>("Auto");
  const [direction, setDirection] = useState<string>("");
  const [prompts, setPrompts] = useState<string[]>([]);
  const [eventName, setEventName] = useState<string>("");

  /**
   * Event → Prompt link (owner, 2026-12-02): arriving from the Event
   * Calendar carries ?event=<title>&keywords=<a, b>&category=<c> in
   * the URL. Pre-fill Additional Directions with the event name and
   * keywords, and set the category only when it matches a prompt
   * category (most event categories have no prompt equivalent, so
   * the default stays). Read from window.location in a mount-only
   * effect so no Suspense boundary is needed; direct visits with no
   * params change nothing.
   */
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const eventTitle = params.get("event")?.trim() ?? "";
    const keywords = params.get("keywords")?.trim() ?? "";
    const eventCategory = params.get("category")?.trim() ?? "";
    if (eventTitle === "" && keywords === "") return;
    const parts: string[] = [];
    if (eventTitle !== "") parts.push(`For the event "${eventTitle}"`);
    if (keywords !== "") parts.push(`keywords: ${keywords}`);
    setDirection(parts.join(", "));
    if (eventTitle !== "") setEventName(eventTitle);
    const matchingCategory = CATEGORIES.find((c) => c === eventCategory);
    if (matchingCategory !== undefined) setCategory(matchingCategory);
    // Runs once on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const [copiedAll, setCopiedAll] = useState(false);
  const [limitError, setLimitError] = useState("");
  /** Free-plan daily quota (owner, 2026-12-06): 50 prompt generations
      per day for Free users; paid plans and the owner are unlimited.
      The gate reads through the server-side check_quota RPC (N3) —
      when the check cannot be read, a Free user is BLOCKED (fail
      closed). */
  const quota = useToolDailyQuota("prompt-engineering");

  const hasPrompts = prompts.length > 0;

  async function handleGenerate() {
    setLimitError("");
    // Free-plan daily limit: check today's usage fresh from the DB
    // before generating. Paid users skip the gate entirely.
    if (quota.isFree && quota.userId) {
      const check = await quota.checkLimit();
      if (!check.allowed) {
        setLimitError(
          `You have reached today's free limit of ${check.limit} ${TOOL_USE_NOUNS["prompt-engineering"]}. It resets tomorrow — upgrade to a paid plan for unlimited prompt generation.`,
        );
        return;
      }
    }
    const safeCount = Math.max(1, Math.min(20, Math.floor(count) || 6));
    setCount(safeCount);
    setPrompts(
      generatePrompts({
        category,
        type,
        length,
        count: safeCount,
        style,
        lighting,
        cameraAngle,
        additionalDirection: direction,
      }),
    );
    setCopiedIndex(null);
    setCopiedAll(false);
    // Count this Generate click exactly once, right after it
    // succeeded — never on render, so re-renders cannot double-count.
    // A failed count never fails the result. One click = 1 use,
    // however many prompts it produced.
    if (quota.isFree && quota.userId) await quota.recordOne();
  }

  async function handleCopyOne(index: number) {
    if (await copyText(prompts[index])) {
      setCopiedIndex(index);
      window.setTimeout(() => setCopiedIndex((cur) => (cur === index ? null : cur)), 2000);
    }
  }

  async function handleCopyAll() {
    if (!hasPrompts) return;
    const all = prompts.map((p, i) => `${i + 1}. ${p}`).join("\n\n");
    if (await copyText(all)) {
      setCopiedAll(true);
      window.setTimeout(() => setCopiedAll(false), 2000);
    }
  }

  function handleExportCsv() {
    if (!hasPrompts) return;
    const rows = ["#,Category,Type,Prompt"];
    prompts.forEach((p, i) => {
      rows.push(`${i + 1},${csvEscape(category)},${csvEscape(type)},${csvEscape(p)}`);
    });
    downloadFile("prompts.csv", rows.join("\n"), "text/csv");
  }

  function handleExportTxt() {
    if (!hasPrompts) return;
    const text = prompts.map((p, i) => `${i + 1}. ${p}`).join("\n\n");
    downloadFile("prompts.txt", text, "text/plain");
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[400px_1fr]">
      {/* LEFT — controls */}
      <div className="rounded-2xl border border-slate-800 bg-slate p-5">
        <div>
          <label htmlFor="pe-category" className={labelClass}>
            Category / Niche
          </label>
          <select
            id="pe-category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className={selectClass}
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="mt-4">
          <label htmlFor="pe-type" className={labelClass}>
            Type
          </label>
          <select
            id="pe-type"
            value={type}
            onChange={(e) => setType(e.target.value)}
            className={selectClass}
          >
            {TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-4">
          <div>
            <label htmlFor="pe-length" className={labelClass}>
              Prompt Length
            </label>
            <select
              id="pe-length"
              value={length}
              onChange={(e) => setLength(e.target.value as PromptLength)}
              className={selectClass}
            >
              {PROMPT_LENGTHS.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="pe-count" className={labelClass}>
              Number of Prompts
            </label>
            <input
              id="pe-count"
              type="number"
              min={1}
              max={20}
              value={count}
              onChange={(e) => setCount(Number(e.target.value))}
              className={selectClass}
            />
          </div>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-3">
          <div>
            <label htmlFor="pe-style" className={labelClass}>
              Style
            </label>
            <select
              id="pe-style"
              value={style}
              onChange={(e) => setStyle(e.target.value)}
              className={selectClass}
            >
              {STYLES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="pe-lighting" className={labelClass}>
              Lighting
            </label>
            <select
              id="pe-lighting"
              value={lighting}
              onChange={(e) => setLighting(e.target.value)}
              className={selectClass}
            >
              {LIGHTINGS.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="pe-angle" className={labelClass}>
              Camera Angle
            </label>
            <select
              id="pe-angle"
              value={cameraAngle}
              onChange={(e) => setCameraAngle(e.target.value)}
              className={selectClass}
            >
              {CAMERA_ANGLES.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-4">
          <label htmlFor="pe-direction" className={labelClass}>
            Additional Direction
          </label>
          <textarea
            id="pe-direction"
            value={direction}
            onChange={(e) => setDirection(e.target.value)}
            placeholder={ADDITIONAL_DIRECTION_PLACEHOLDER}
            rows={4}
            className="w-full resize-y rounded-lg border border-slate-700 bg-slate px-3 py-2.5 text-sm text-white placeholder:text-slate-500 outline-none focus:border-[#00ADF1]"
          />
        </div>

        <button
          type="button"
          onClick={() => void handleGenerate()}
          className="mt-5 w-full rounded-xl border border-[#00ADF1] bg-[#00ADF1]/15 px-4 py-3 text-sm font-bold tracking-widest text-white transition hover:bg-[#00ADF1]/25"
        >
          ✨ GENERATE PROMPTS
        </button>
        {eventName !== "" && (
          <p className="mt-3 rounded-lg border border-[#00ADF1]/40 bg-[#00ADF1]/10 px-3 py-2 text-xs leading-relaxed text-cyan-200">
            Prompts for event: <span className="font-semibold text-white">{eventName}</span> — the
            event name and keywords are filled in above; edit them or press Generate.
          </p>
        )}
        {/* Free-plan daily usage (paid plans are unlimited, so no
            counter is shown for them; "—" while the
            user_daily_tool_usage table is missing). */}
        {quota.isFree && (
          <p className="mt-3 text-center text-xs font-semibold text-slate-300">
            Today: {quota.used === null ? "—" : quota.used} / {quota.limit} {TOOL_USE_NOUNS["prompt-engineering"]}
          </p>
        )}
        {quota.isFree && quota.used !== null && quota.used >= quota.limit && (
          <p className="mt-1 text-center text-xs text-slate-400">
            Free daily limit reached —{" "}
            <Link href="/pricing" className="font-semibold text-[#00ADF1] hover:underline">
              upgrade to a paid plan for unlimited prompt generation →
            </Link>
          </p>
        )}
        {limitError !== "" && (
          <p className="mt-3 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs leading-relaxed text-amber-200">
            {limitError}
          </p>
        )}
      </div>

      {/* RIGHT — generated prompts */}
      <div className="rounded-2xl border border-slate-800 bg-slate p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-white">Generated Prompts</h2>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setPrompts([]);
                setCopiedIndex(null);
                setCopiedAll(false);
              }}
              disabled={!hasPrompts}
              className="rounded-lg border border-rose-500/50 px-3 py-1.5 text-xs font-semibold text-rose-300 transition hover:bg-rose-500/10 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Clear All
            </button>
            <button
              type="button"
              onClick={handleCopyAll}
              disabled={!hasPrompts}
              className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-semibold text-white transition hover:border-[#00ADF1] disabled:cursor-not-allowed disabled:opacity-40"
            >
              {copiedAll ? "Copied ✓" : "Copy All"}
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={!hasPrompts}
              className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-semibold text-white transition hover:border-[#00ADF1] disabled:cursor-not-allowed disabled:opacity-40"
            >
              ⬇ Export CSV
            </button>
            <button
              type="button"
              onClick={handleExportTxt}
              disabled={!hasPrompts}
              className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-semibold text-white transition hover:border-[#00ADF1] disabled:cursor-not-allowed disabled:opacity-40"
            >
              ⬇ Export TXT
            </button>
          </div>
        </div>

        {!hasPrompts ? (
          <div className="mt-5 flex min-h-[560px] flex-col items-center justify-center rounded-xl border border-dashed border-slate-700 px-6 py-10 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#00ADF1]/40 bg-[#00ADF1]/10 text-xl text-[#00ADF1]">
              ✨
            </div>
            <p className="mt-4 text-base font-bold text-white">No prompts generated yet</p>
            <p className="mt-1 max-w-md text-sm text-slate-400">
              Choose a category and type, then generate prompts from the local prompt engine.
            </p>
          </div>
        ) : (
          <div className="mt-5 space-y-3">
            {prompts.map((prompt, i) => (
              <div
                key={`${i}-${prompt.slice(0, 24)}`}
                className="rounded-xl border border-slate-800 bg-slate p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <p className="text-sm leading-relaxed text-slate-200">
                    <span className="mr-2 font-bold text-[#00ADF1]">{i + 1}.</span>
                    {prompt}
                  </p>
                  <button
                    type="button"
                    onClick={() => handleCopyOne(i)}
                    className="shrink-0 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-semibold text-white transition hover:border-[#00ADF1]"
                  >
                    {copiedIndex === i ? "Copied ✓" : "Copy"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
