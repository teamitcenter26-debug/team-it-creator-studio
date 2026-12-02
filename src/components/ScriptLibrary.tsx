"use client";

import { useEffect, useState } from "react";
import CodeViewer from "./CodeViewer";
import { getSupabase, type Script } from "@/lib/supabase/client";

export type ScriptCategory = "vector" | "photoshop";

export type ScriptEntry = {
  id: string;
  title: string;
  description: string;
  language: string;
  code: string;
  category: ScriptCategory;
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

/**
 * Script Collection — download only for contributors.
 * Every script has a title, a description and its code. Contributors
 * can view the code, copy it, or DOWNLOAD the .jsx file and save it
 * on their own computer. There is NO add/upload form here — the
 * owner adds scripts only from the Admin panel (/admin), which
 * publishes them site-wide (public.scripts) for every contributor.
 * Scripts are grouped under two tabs — Vector Scripts and Photoshop
 * Scripts — by their category (public.scripts.category).
 */
export default function ScriptLibrary() {
  const [adminScripts, setAdminScripts] = useState<ScriptEntry[]>([]);
  const [tab, setTab] = useState<ScriptCategory>("vector");

  // Scripts the owner uploaded from the admin panel — published site-wide
  // (public.scripts). If the table does not exist yet (supabase-scripts.sql
  // not run), the library simply shows the built-in scripts.
  // Category lives in public.scripts.category (supabase-scripts-category.sql).
  // Until that file is run the column does not exist: the first select fails,
  // so we retry without it and every uploaded script counts as Vector.
  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) return;
    supabase
      .from("scripts")
      .select("id, title, description, code, category, created_at")
      .order("created_at", { ascending: false })
      .then(({ data, error }) => {
        if (!error && data) {
          setAdminScripts(mapRows(data as Script[]));
          return;
        }
        supabase
          .from("scripts")
          .select("id, title, description, code, created_at")
          .order("created_at", { ascending: false })
          .then(({ data: fallbackData, error: fallbackError }) => {
            if (fallbackError || !fallbackData) return;
            setAdminScripts(mapRows(fallbackData as Script[]));
          });
      });
  }, []);

  const scripts = [...BUILTIN_SCRIPTS, ...adminScripts];
  const vectorScripts = scripts.filter((s) => s.category === "vector");
  const photoshopScripts = scripts.filter((s) => s.category === "photoshop");
  const visibleScripts = tab === "vector" ? vectorScripts : photoshopScripts;

  return (
    <div className="mt-10 rounded-2xl border border-slate-200 bg-slate-50 p-5 sm:p-6">
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="text-xl font-bold text-navy">Script Collection</h2>
        <span className="shrink-0 text-sm font-semibold text-slate-500">
          {visibleScripts.length} script{visibleScripts.length === 1 ? "" : "s"}
        </span>
      </div>
      <div className="mt-4 flex flex-wrap gap-2" role="tablist" aria-label="Script categories">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "vector"}
          onClick={() => setTab("vector")}
          className={`rounded-full px-4 py-2 text-sm font-semibold ${
            tab === "vector" ? "bg-navy text-white" : "border border-slate-300 bg-white text-navy hover:bg-bg"
          }`}
        >
          Vector Scripts ({vectorScripts.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "photoshop"}
          onClick={() => setTab("photoshop")}
          className={`rounded-full px-4 py-2 text-sm font-semibold ${
            tab === "photoshop" ? "bg-navy text-white" : "border border-slate-300 bg-white text-navy hover:bg-bg"
          }`}
        >
          Photoshop Scripts ({photoshopScripts.length})
        </button>
      </div>
      {visibleScripts.length === 0 ? (
        <p className="mt-6 rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
          {tab === "photoshop"
            ? "No Photoshop scripts yet. New Photoshop scripts will appear here when the owner uploads them from the admin panel."
            : "No Vector scripts yet."}
        </p>
      ) : (
        <div className="mt-6 space-y-8">
          {visibleScripts.map((s) => (
            <div key={s.id} className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
              <h3 className="text-lg font-bold text-navy">{s.title}</h3>
              {s.description && <p className="mt-1 max-w-3xl text-sm text-slate-600">{s.description}</p>}
              <div className="mt-3">
                <CodeViewer title={s.title} language={s.language} code={s.code} downloadFileName={fileNameFor(s.title)} />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function mapRows(rows: Script[]): ScriptEntry[] {
  return rows.map((s) => ({
    id: `admin-${s.id}`,
    title: s.title,
    description: s.description || "",
    language: "ExtendScript (.jsx)",
    code: s.code,
    // No category value (column not added yet) counts as Vector.
    category: s.category === "photoshop" ? "photoshop" : "vector",
  }));
}
