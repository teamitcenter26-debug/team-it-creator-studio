"use client";

import { useEffect, useState } from "react";
import { getSupabase, type MasterPrompt } from "@/lib/supabase/client";

/**
 * "Master Prompt" box (owner, voice call 2026-12-07) — sits under the
 * Prompt Engineering box on /prompt-engineering, inside the same
 * ToolGate (any signed-in user with an active plan, Free included).
 * One click on the heading opens the box, one click closes it (same
 * toggle as the admin tabs and the API Key Settings box).
 * The owner adds text prompts from the admin panel (title + prompt
 * text); contributors see them here with a Copy button each.
 * The LIST renders only when at least one prompt exists; with none,
 * the open box shows a one-line note instead. When the table is not
 * set up yet (SQL not run), the box renders nothing at all.
 */

/** Visible heading — the owner's exact name (voice call 2026-12-07). */
export const MASTER_PROMPT_BOX_TITLE = "Master Prompt";

function isMissingTableError(message: string): boolean {
  return /could not find the table|relation .* does not exist|PGRST205/i.test(message);
}

export default function MasterPromptBox() {
  const [open, setOpen] = useState(false);
  const [prompts, setPrompts] = useState<MasterPrompt[] | null>(null);
  const [copiedId, setCopiedId] = useState("");

  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) return;
    supabase
      .from("master_prompts")
      .select("id, title, prompt_text, created_at")
      .order("created_at", { ascending: false })
      .then(({ data, error }) => {
        if (!error && data) setPrompts(data as MasterPrompt[]);
        else if (error && isMissingTableError(error.message)) setPrompts([]);
        // Any other error leaves prompts null → the box stays hidden.
      });
  }, []);

  const copyPrompt = async (p: MasterPrompt) => {
    try {
      await navigator.clipboard.writeText(p.prompt_text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = p.prompt_text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }
    setCopiedId(p.id);
    window.setTimeout(() => setCopiedId(""), 2000);
  };

  // Table not set up yet (or another error) → render nothing, so the
  // student view stays clean until the owner runs the SQL.
  if (prompts === null) return null;

  return (
    <section aria-label={MASTER_PROMPT_BOX_TITLE} className="mt-6 rounded-xl border border-slate-200 bg-white shadow-sm">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-3 px-4 py-4 text-left"
      >
        <span>
          <span className="block text-lg font-bold text-navy">{MASTER_PROMPT_BOX_TITLE}</span>
          <span className="mt-1 block text-sm text-slate-600">
            {prompts.length} prompt{prompts.length === 1 ? "" : "s"} from the owner — click to {open ? "close" : "open"}.
          </span>
        </span>
        <span aria-hidden="true" className="shrink-0 text-2xl font-bold leading-none text-navy">
          {open ? "▾" : "▸"}
        </span>
      </button>
      {open && (
        <div className="border-t border-slate-200 px-4 py-4">
          {prompts.length === 0 ? (
            <p className="text-sm text-slate-600">No master prompts yet — the owner will add them here.</p>
          ) : (
            <ul className="space-y-3">
              {prompts.map((p) => (
                <li key={p.id} className="rounded-xl border border-slate-200 bg-white p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold text-navy">{p.title}</p>
                    <button
                      type="button"
                      onClick={() => void copyPrompt(p)}
                      className="rounded-lg bg-cyan px-4 py-2 text-sm font-semibold text-white hover:bg-cyan-dark"
                    >
                      {copiedId === p.id ? "Copied ✓" : "Copy"}
                    </button>
                  </div>
                  <p className="mt-2 whitespace-pre-wrap text-sm text-slate-700">{p.prompt_text}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
