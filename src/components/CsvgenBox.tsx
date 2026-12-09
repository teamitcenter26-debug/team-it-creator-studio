"use client";

import { useEffect, useState } from "react";
import { getSupabase } from "@/lib/supabase/client";
import { useLanguage } from "@/lib/language";
import {
  CSVGEN_LINK_DEFAULT,
  CSVGEN_NAME_DEFAULT,
  getCsvgenLink,
} from "@/lib/csvgenLink";

/**
 * CSB Gen Pro — external link box (owner, voice call 2026-12-09
 * ~15:57): only the name shows; inside is his link. Contributors
 * click and go outside to that separate panel in a new tab — not our
 * site. The name + link live in app_config (owner, 2026-12-09
 * ~16:10) so he edits them himself from the Admin panel, with no
 * code change — same pattern as the admission date lines. Until the
 * rows exist, the current name + link below show, so the box looks
 * exactly the same as before.
 */
export default function CsvgenBox() {
  const { lang } = useLanguage();
  const [name, setName] = useState(CSVGEN_NAME_DEFAULT);
  const [link, setLink] = useState(CSVGEN_LINK_DEFAULT);
  useEffect(() => {
    let alive = true;
    const supabase = getSupabase();
    if (!supabase) return;
    void getCsvgenLink(supabase).then((v) => {
      if (alive) {
        setName(v.name);
        setLink(v.link);
      }
    });
    return () => {
      alive = false;
    };
  }, []);
  return (
    <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
      <h2 className="text-2xl font-bold text-navy">{name}</h2>
      <a href={link} target="_blank" rel="noreferrer" className="mt-4 inline-block rounded-lg bg-cyan px-5 py-3 text-sm font-semibold text-white hover:bg-cyan-dark">
        {lang === "bn" ? `${name} খুলুন` : `Open ${name}`} ↗
      </a>
    </div>
  );
}
