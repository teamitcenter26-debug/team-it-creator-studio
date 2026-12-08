"use client";

import { useEffect, useState } from "react";
import { getSupabase, type MasterPromptPdf } from "@/lib/supabase/client";
import { useLanguage } from "@/lib/language";

/**
 * "Master Prompt" box (owner, voice call 2026-12-07) — sits under the
 * Prompt Engineering box on /prompt-engineering, inside the same
 * ToolGate (any signed-in user with an active plan, Free included).
 * One click on the heading opens the box, one click closes it (same
 * toggle as the admin tabs and the API Key Settings box).
 *
 * FINAL FORM (owner, voice call 2026-12-07 ~20:35–20:36): this box
 * works EXACTLY like the All Niche box — the owner uploads PDF files
 * from the admin panel; students see them here and download a PDF
 * if they want. The box keeps its name "Master Prompt" (owner:
 * "প্রম্পটই থাকবে" — the name stays; it is NOT renamed "All Niche").
 * This replaces the earlier text-prompt version (title + prompt text
 * + Copy button, then compact text boxes) — the master_prompts table
 * is left in the database untouched, it is simply no longer read.
 * Download uses a short-lived (1 hour) signed URL from the private
 * master-prompt-pdfs Storage bucket — same pattern as All Niche.
 * The LIST renders only when at least one PDF exists; with none, the
 * open box shows a one-line note instead. When the table is not set
 * up yet (SQL not run), the box renders nothing at all.
 */

/** Visible heading — the owner's exact name (voice call 2026-12-07). */
export const MASTER_PROMPT_BOX_TITLE = "Master Prompt";

function isMissingTableError(message: string): boolean {
  return /could not find the table|relation .* does not exist|PGRST205/i.test(message);
}

function formatFileSize(bytes: number | null): string {
  if (bytes === null || bytes === undefined) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function downloadFileName(title: string): string {
  const safe = title.replace(/[^\w\- ]+/g, "").trim().replace(/\s+/g, " ") || "master-prompt";
  return `${safe}.pdf`;
}

export default function MasterPromptBox() {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [pdfs, setPdfs] = useState<MasterPromptPdf[] | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) return;
    supabase
      .from("master_prompt_pdfs")
      .select("id, title, file_path, file_size, created_at")
      .order("created_at", { ascending: false })
      .then(({ data, error }) => {
        if (!error && data) setPdfs(data as MasterPromptPdf[]);
        else if (error && isMissingTableError(error.message)) setPdfs([]);
        // Any other error leaves pdfs null → the box stays hidden.
      });
  }, []);

  const downloadPdf = async (pdf: MasterPromptPdf) => {
    const supabase = getSupabase();
    if (!supabase) return;
    setError("");
    setDownloadingId(pdf.id);
    const { data, error: urlError } = await supabase.storage
      .from("master-prompt-pdfs")
      .createSignedUrl(pdf.file_path, 3600, { download: downloadFileName(pdf.title) });
    setDownloadingId(null);
    if (urlError || !data?.signedUrl) {
      setError(urlError?.message || t("dash.pdfDownloadFailed"));
      return;
    }
    const a = document.createElement("a");
    a.href = data.signedUrl;
    a.download = downloadFileName(pdf.title);
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  // Table not set up yet (or another error) → render nothing, so the
  // student view stays clean until the owner runs the SQL.
  if (pdfs === null) return null;

  return (
    <section aria-label={MASTER_PROMPT_BOX_TITLE} className="mt-6 rounded-xl border border-slate-200 bg-white shadow-sm">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-3 px-4 py-4 text-left"
      >
        <span className="block text-lg font-bold text-navy">{MASTER_PROMPT_BOX_TITLE}</span>
        <span aria-hidden="true" className="shrink-0 text-2xl font-bold leading-none text-navy">
          {open ? "▾" : "▸"}
        </span>
      </button>
      {open && (
        <div className="border-t border-slate-200 px-4 py-4">
          {pdfs.length === 0 ? (
            <p className="text-sm text-slate-600">{t("dash.noMasterPdfs")}</p>
          ) : (
            <ul className="space-y-3">
              {pdfs.map((pdf) => (
                <li key={pdf.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
                  <div>
                    <p className="font-semibold text-navy">{pdf.title}</p>
                    <p className="mt-1 text-xs text-slate-500">
                      PDF{pdf.file_size !== null ? ` · ${formatFileSize(pdf.file_size)}` : ""} · {new Date(pdf.created_at).toLocaleDateString("en-GB")}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void downloadPdf(pdf)}
                    disabled={downloadingId === pdf.id}
                    className="rounded-lg bg-cyan px-4 py-2 text-sm font-semibold text-white hover:bg-cyan-dark disabled:opacity-50"
                  >
                    {downloadingId === pdf.id ? t("dash.preparing") : t("dash.download")}
                  </button>
                </li>
              ))}
            </ul>
          )}
          {error && <p className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{error}</p>}
        </div>
      )}
    </section>
  );
}
