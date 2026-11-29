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
  custom?: boolean;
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

const STORAGE_KEY = "tics-custom-scripts";

function fileNameFor(title: string): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `${slug || "illustrator-script"}.jsx`;
}

/**
 * Vector Script Library — the format the owner asked for.
 * Every script has a title, a description and its code. Contributors
 * can view the code, copy it, or DOWNLOAD the .jsx file and save it
 * on their own computer. The owner can add his own scripts below
 * (title + description + code, by pasting or uploading a .jsx file);
 * scripts added here are saved in this browser, so to publish a
 * script for every visitor it is added to the site itself.
 */
export default function ScriptLibrary() {
  const [custom, setCustom] = useState<ScriptEntry[]>([]);
  const [adminScripts, setAdminScripts] = useState<ScriptEntry[]>([]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [code, setCode] = useState("");
  const [fileName, setFileName] = useState("");
  const [error, setError] = useState("");
  const [added, setAdded] = useState("");

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setCustom(JSON.parse(raw) as ScriptEntry[]);
    } catch {
      setCustom([]);
    }
  }, []);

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

  const saveCustom = (list: ScriptEntry[]) => {
    setCustom(list);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    } catch {
      /* storage full or unavailable — the script still shows in this session */
    }
  };

  const onFile = (file: File | undefined) => {
    if (!file) return;
    if (!/\.jsx?$|\.txt$/i.test(file.name)) {
      setError("Please choose a .jsx, .js or .txt script file.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setCode(String(reader.result || ""));
      setFileName(file.name);
      setError("");
      if (!title) setTitle(file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " "));
    };
    reader.onerror = () => setError("That file could not be read. Please try again.");
    reader.readAsText(file);
  };

  const addScript = () => {
    setError("");
    setAdded("");
    if (!title.trim()) {
      setError("Please give the script a title.");
      return;
    }
    if (!code.trim()) {
      setError("Please paste the script code, or upload a .jsx file.");
      return;
    }
    const entry: ScriptEntry = {
      id: `custom-${Date.now()}`,
      title: title.trim(),
      description: description.trim(),
      language: "ExtendScript (.jsx)",
      code: code.trim(),
      custom: true,
    };
    saveCustom([entry, ...custom]);
    setAdded(`“${entry.title}” added to the library.`);
    setTitle("");
    setDescription("");
    setCode("");
    setFileName("");
  };

  const removeScript = (id: string) => {
    saveCustom(custom.filter((s) => s.id !== id));
  };

  const scripts = [...BUILTIN_SCRIPTS, ...adminScripts, ...custom];

  return (
    <>
      <div className="mt-10 space-y-8">
        {scripts.map((s) => (
          <div key={s.id}>
            <h3 className="text-lg font-bold text-navy">{s.title}</h3>
            {s.description && <p className="mt-1 max-w-3xl text-sm text-slate-600">{s.description}</p>}
            <div className="mt-3">
              <CodeViewer title={s.title} language={s.language} code={s.code} downloadFileName={fileNameFor(s.title)} />
            </div>
            {s.custom && (
              <button type="button" onClick={() => removeScript(s.id)} className="mt-2 text-sm font-semibold text-red-600 hover:underline">
                Remove this script
              </button>
            )}
          </div>
        ))}
      </div>

      <div className="mt-12 rounded-xl border-2 border-navy bg-white p-6">
        <h2 className="text-2xl font-bold text-navy">Add a script (for the owner)</h2>
        <p className="mt-2 text-sm text-slate-600">
          Create your script, then add it here with a title and a description. Paste the code, or upload your .jsx file.
          Scripts you add here are saved in this browser — to publish a script for every visitor, send it to us and it will be added to the library above.
        </p>

        <label className="mt-4 block text-sm font-semibold text-navy" htmlFor="vs-title">Script title</label>
        <input
          id="vs-title"
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Example: Export all artboards as PNG"
          className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700"
        />

        <label className="mt-4 block text-sm font-semibold text-navy" htmlFor="vs-desc">Description — what does this script do?</label>
        <textarea
          id="vs-desc"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={3}
          placeholder="Write a short description visitors will read before they download it."
          className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700"
        />

        <label className="mt-4 block text-sm font-semibold text-navy" htmlFor="vs-code">Script code</label>
        <textarea
          id="vs-code"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          rows={8}
          placeholder="Paste your ExtendScript (.jsx) code here…"
          className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-700"
        />

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <label className="cursor-pointer rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-bg">
            Upload a .jsx file
            <input type="file" accept=".jsx,.js,.txt" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
          </label>
          {fileName && <span className="text-xs text-slate-500">Loaded: {fileName}</span>}
        </div>

        {error && <p className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{error}</p>}
        {added && <p className="mt-3 rounded-md bg-green-50 px-3 py-2 text-sm font-medium text-green-700">{added}</p>}

        <button type="button" onClick={addScript} className="mt-4 rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navyDark">
          Add script to the library
        </button>
      </div>
    </>
  );
}
