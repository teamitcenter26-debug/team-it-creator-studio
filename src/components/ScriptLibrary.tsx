"use client";

import { useEffect, useState } from "react";
import CodeViewer from "./CodeViewer";
import { getSupabase, type Script } from "@/lib/supabase/client";

export type ScriptEntry = {
  id: string;
  title: string;
  description: string;
  language: string;
  code: string;
};

const BUILTIN_SCRIPTS: ScriptEntry[] = [
  {
    id: "count-selected",
    title: "Count Selected Objects",
    description:
      "Counts how many objects you have selected in the active Illustrator document and shows the number in a message. Handy before a bulk edit, so you know exactly what you are about to change.",
    language: "ExtendScript (.jsx)",
    code: `// Count selected objects — Adobe Illustrator (ExtendScript)
// Open in Illustrator: File > Scripts > Other Script, then paste or run.
var doc = app.activeDocument;
var sel = doc.selection;
alert("Selected: " + sel.length + " object(s)");`,
  },
  {
    id: "rename-artboards",
    title: "Rename Artboards with a Prefix",
    description:
      "Renames every artboard in the document with a prefix and a number (for example TI-1, TI-2, TI-3), so exported files stay in order. Review the code before running it on a real file.",
    language: "ExtendScript (.jsx)",
    code: `// Rename artboards with a prefix — Adobe Illustrator
// Review the code before running it on a real file.
var doc = app.activeDocument;
var prefix = "TI-";
for (var i = 0; i < doc.artboards.length; i++) {
  doc.artboards[i].name = prefix + (i + 1);
}
alert("Renamed " + doc.artboards.length + " artboard(s).");`,
  },
];

function fileNameFor(title: string): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `${slug || "illustrator-script"}.jsx`;
}

/**
 * Vector Script Library — download only for contributors.
 * Every script has a title, a description and its code. Contributors
 * can view the code, copy it, or DOWNLOAD the .jsx file and save it
 * on their own computer. There is NO add/upload form here — the
 * owner adds scripts only from the Admin panel (/admin), which
 * publishes them site-wide (public.scripts) for every contributor.
 */
export default function ScriptLibrary() {
  const [adminScripts, setAdminScripts] = useState<ScriptEntry[]>([]);

  // Scripts the owner uploaded from the admin panel — published site-wide
  // (public.scripts). If the table does not exist yet (supabase-scripts.sql
  // not run), the library simply shows the built-in scripts.
  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) return;
    supabase
      .from("scripts")
      .select("id, title, description, code, created_at")
      .order("created_at", { ascending: false })
      .then(({ data, error }) => {
        if (error || !data) return;
        setAdminScripts(
          (data as Script[]).map((s) => ({
            id: `admin-${s.id}`,
            title: s.title,
            description: s.description || "",
            language: "ExtendScript (.jsx)",
            code: s.code,
          }))
        );
      });
  }, []);

  const scripts = [...BUILTIN_SCRIPTS, ...adminScripts];

  return (
    <div className="mt-10 space-y-8">
      {scripts.map((s) => (
        <div key={s.id}>
          <h3 className="text-lg font-bold text-navy">{s.title}</h3>
          {s.description && <p className="mt-1 max-w-3xl text-sm text-slate-600">{s.description}</p>}
          <div className="mt-3">
            <CodeViewer title={s.title} language={s.language} code={s.code} downloadFileName={fileNameFor(s.title)} />
          </div>
        </div>
      ))}
    </div>
  );
}
