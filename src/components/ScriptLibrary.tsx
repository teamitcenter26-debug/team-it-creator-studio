"use client";

import { useEffect, useState } from "react";
import JSZip from "jszip";
import Link from "next/link";
import { getSupabase, type Script } from "@/lib/supabase/client";
import { OWNER_EMAIL } from "@/lib/site";
import { getEffectivePlan, readPlanColumns } from "@/lib/plan";
import { getPricingEnabled } from "@/lib/pricingToggle";
import { useLanguage } from "@/lib/language";

export type ScriptCategory = "vector" | "photoshop";

export type ScriptEntry = {
  id: string;
  title: string;
  description: string;
  code: string;
  category: ScriptCategory;
  /** True when the owner marked this script free (supabase-scripts-free.sql). */
  is_free: boolean;
};

// Built-in scripts REMOVED by the owner (2026-12-02): the two vector
// scripts are gone from the contributor panel. The array stays (empty)
// so admin-panel uploads keep working and the empty state renders.
const BUILTIN_SCRIPTS: ScriptEntry[] = [];

function fileNameFor(title: string): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `${slug || "illustrator-script"}.jsx`;
}

function zipFileNameFor(title: string): string {
  return fileNameFor(title).replace(/\.jsx$/, "") + ".zip";
}

/**
 * Script Collection — ZIP download only for contributors.
 * Every script has a title and a description. Contributors click
 * "Download ZIP" and get a ZIP holding the script's original .jsx
 * file — unzip it on their computer and run it in Illustrator
 * (File > Scripts > Other Script) or Photoshop (File > Scripts >
 * Browse). The code is never shown on the page: no Code Viewer,
 * no Copy Code, no direct .jsx download (owner instruction,
 * voice call 2026-12-02). There is NO add/upload form here — the
 * owner adds scripts only from the Admin panel (/admin), which
 * publishes them site-wide (public.scripts) for every contributor.
 * Scripts open under two separate options — Vector Scripts and
 * Photoshop Scripts — by their category (public.scripts.category).
 * Only one collection is ever shown at a time (owner, 2026-12-03):
 * the two options first, then the chosen collection's own cards.
 */
export default function ScriptLibrary() {
  const { t } = useLanguage();
  const [adminScripts, setAdminScripts] = useState<ScriptEntry[]>([]);
  // Which collection is open: null = the two options
  // (Vector Scripts / Photoshop Scripts); otherwise only that
  // collection's cards are shown.
  const [view, setView] = useState<ScriptCategory | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState<string>("");
  /** True once the viewer is proven to be a paid-plan contributor (or the owner) — the only viewers who may download a paid script. Null while the plan check is still running: fail closed, the lock shows until then. */
  const [canDownloadPaid, setCanDownloadPaid] = useState<boolean | null>(null);
  /** Pricing toggle state for the badge: while OFF every script is
   *  free for signed-in users, so the Paid badge is neutralized. */
  const [pricingOn, setPricingOn] = useState<boolean | null>(null);

  // Build a ZIP holding this script's original .jsx file (exact code
  // text from public.scripts) and download it — all client-side, the
  // ZIP is generated in the contributor's browser. No database or
  // storage change: the ZIP itself is never stored.
  const downloadZip = async (s: ScriptEntry) => {
    // Paid-download gate: a paid script never downloads for a viewer
    // the plan check has not cleared (defence in depth — the button
    // is already hidden for them, this stops any other caller too).
    if (!s.is_free && !canDownloadPaid) return;
    setDownloadError("");
    setDownloadingId(s.id);
    try {
      const zip = new JSZip();
      zip.file(fileNameFor(s.title), s.code);
      const blob = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = zipFileNameFor(s.title);
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setDownloadError(t("scripts.zipError"));
    } finally {
      setDownloadingId(null);
    }
  };

  // Scripts the owner uploaded from the admin panel — published site-wide
  // (public.scripts). If the table does not exist yet (supabase-scripts.sql
  // not run), the library simply shows the built-in scripts.
  // Category lives in public.scripts.category (supabase-scripts-category.sql).
  // Free/paid lives in public.scripts.is_free (supabase-scripts-free.sql).
  // Until a file is run its column does not exist: the select fails, so
  // we retry without that column — first without is_free, then without
  // category too. A script without is_free counts as paid; without a
  // category it counts as Vector. Free users only ever receive free
  // rows here: the RLS policy only lets plan_active users read is_free
  // rows, so paid scripts stay hidden from them.
  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) return;
    const selects = [
      "id, title, description, code, category, is_free, created_at",
      "id, title, description, code, category, created_at",
      "id, title, description, code, created_at",
    ];
    (async () => {
      for (const columns of selects) {
        const { data, error } = await supabase
          .from("scripts")
          .select(columns)
          .order("created_at", { ascending: false });
        if (!error && data) {
          setAdminScripts(mapRows(data as unknown as Script[]));
          return;
        }
        if (!error || !/column/i.test(error.message)) return;
      }
    })();
  }, []);

  // Paid-download gate (owner, 2026-12-10): a paid script (is_free =
  // false — only "VectorPilot Pattern Generator") downloads only for a
  // paid, active, unexpired-plan contributor, or the owner. A Free-plan
  // viewer gets a lock / upgrade prompt instead of a working Download
  // button. RLS already hides paid rows from free users
  // (supabase-scripts-free.sql), so this is the client-side gate for
  // rows the viewer does receive (owner session included). Same rule
  // as ToolGate's paidOnly path (plan.ts getEffectivePlan, owner exempt).
  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) return;
    supabase.auth.getSession().then(async ({ data }) => {
      const user = data.session?.user;
      // Pricing OFF (owner, 2026-12-20 access model): every script
      // — Paid-badge ones included — downloads free for any
      // signed-in account. Signed-out visitors never reach this
      // library (ToolGate), and RLS stops anonymous reads too
      // (ACCESS-MODEL-SQL.sql). Pricing ON restores the paid-plan
      // rule below exactly.
      const pricing = await getPricingEnabled(supabase);
      setPricingOn(pricing);
      if (!pricing) {
        setCanDownloadPaid(!!user);
        return;
      }
      if (!user) {
        setCanDownloadPaid(false);
        return;
      }
      const profile = await readPlanColumns(supabase, user.id);
      const planValue = getEffectivePlan(profile ?? { plan: "", plan_expires_at: null });
      const isOwner =
        !!user.email && user.email.toLowerCase() === OWNER_EMAIL.toLowerCase();
      setCanDownloadPaid(
        profile?.plan_active === true && (planValue !== "Free" || isOwner),
      );
    });
  }, []);

  const scripts = [...BUILTIN_SCRIPTS, ...adminScripts];
  const vectorScripts = scripts.filter((s) => s.category === "vector");
  const photoshopScripts = scripts.filter((s) => s.category === "photoshop");
  const viewScripts = view === "photoshop" ? photoshopScripts : vectorScripts;
  const shownCount = view === null ? scripts.length : viewScripts.length;

  return (
    <div className="mt-10 rounded-2xl border border-slate-200 bg-slate-50 p-5 sm:p-6">
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="text-xl font-bold text-navy">{t("scripts.title")}</h2>
        <span className="shrink-0 text-sm font-semibold text-slate-500">
          {shownCount === 1 ? t("scripts.countOne", { count: shownCount }) : t("scripts.countMany", { count: shownCount })}
        </span>
      </div>
      {view === null ? (
        <>
          <p className="mt-2 text-sm text-slate-600">
            {t("scripts.intro")}
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => {
                setView("vector");
                setDownloadError("");
              }}
              className="rounded-xl border-2 border-navy bg-white p-5 text-left shadow-sm hover:bg-bg"
            >
              <span className="block text-base font-bold text-navy">{t("scripts.vector")}</span>
              <span className="mt-1 block text-sm text-slate-600">
                {vectorScripts.length === 1 ? t("scripts.vectorSubOne", { count: vectorScripts.length }) : t("scripts.vectorSubMany", { count: vectorScripts.length })}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setView("photoshop");
                setDownloadError("");
              }}
              className="rounded-xl border-2 border-navy bg-white p-5 text-left shadow-sm hover:bg-bg"
            >
              <span className="block text-base font-bold text-navy">{t("scripts.photoshop")}</span>
              <span className="mt-1 block text-sm text-slate-600">
                {photoshopScripts.length === 1 ? t("scripts.photoshopSubOne", { count: photoshopScripts.length }) : t("scripts.photoshopSubMany", { count: photoshopScripts.length })}
              </span>
            </button>
          </div>
        </>
      ) : (
        <>
          <button
            type="button"
            onClick={() => {
              setView(null);
              setDownloadError("");
            }}
            className="mt-4 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-bg"
          >
            {t("scripts.allCollections")}
          </button>
          <h3 className="mt-4 text-lg font-bold text-navy">
            {view === "photoshop" ? t("scripts.photoshop") : t("scripts.vector")}
          </h3>
          {viewScripts.length === 0 ? (
            <p className="mt-6 rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
              {view === "photoshop"
                ? t("scripts.emptyPhotoshop")
                : t("scripts.emptyVector")}
            </p>
          ) : (
            <div className="mt-6 space-y-4">
              {viewScripts.map((s) => (
                <div key={s.id} className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
                  <div className="min-w-0">
                    <h3 className="text-lg font-bold text-navy">
                      {s.title}
                      {s.is_free || pricingOn === false ? (
                        <span className="ml-2 inline-block rounded-full bg-green-100 px-2.5 py-0.5 align-middle text-xs font-semibold text-green-800">
                          {t("scripts.freeBadge")}
                        </span>
                      ) : (
                        <span className="ml-2 inline-block rounded-full bg-amber-100 px-2.5 py-0.5 align-middle text-xs font-semibold text-amber-800">
                          {t("scripts.paidBadge")}
                        </span>
                      )}
                    </h3>
                    {s.description && <p className="mt-1 max-w-3xl text-sm text-slate-600">{s.description}</p>}
                  </div>
                  {s.is_free || canDownloadPaid ? (
                    <button
                      type="button"
                      onClick={() => downloadZip(s)}
                      disabled={downloadingId === s.id}
                      className="shrink-0 rounded-lg bg-cyan px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60"
                    >
                      {downloadingId === s.id ? t("scripts.preparingZip") : t("scripts.downloadZip")}
                    </button>
                  ) : (
                    <Link
                      href="/pricing"
                      className="shrink-0 rounded-lg bg-amber-500 px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90"
                    >
                      {t("scripts.upgradeToDownload")}
                    </Link>
                  )}
                </div>
              ))}
            </div>
          )}
          {downloadError && (
            <p className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{downloadError}</p>
          )}
        </>
      )}
    </div>
  );
}

function mapRows(rows: Script[]): ScriptEntry[] {
  return rows.map((s) => ({
    id: `admin-${s.id}`,
    title: s.title,
    description: s.description || "",
    code: s.code,
    // No category value (column not added yet) counts as Vector.
    category: s.category === "photoshop" ? "photoshop" : "vector",
    // No is_free value (column not added yet) counts as paid.
    is_free: s.is_free === true,
  }));
}
