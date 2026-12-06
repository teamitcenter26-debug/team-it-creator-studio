"use client";

import { useEffect, useState } from "react";
import { getSupabase } from "@/lib/supabase/client";
import {
  ADMISSION_CLASS_START_DEFAULT,
  ADMISSION_DATES_DEFAULT,
  getAdmissionText,
} from "@/lib/admissionText";

/**
 * Admission date lines (owner, 2026-12-06 ~15:03): the public
 * /admission and /admission/apply pages read the two date lines from
 * app_config — edited by the owner in the Admin panel — and fall back
 * to the current dates until the rows exist. One hook, shared by the
 * small display pieces below, so every spot on the page stays in sync.
 */
export function useAdmissionText() {
  const [text, setText] = useState({
    dates: ADMISSION_DATES_DEFAULT,
    classStart: ADMISSION_CLASS_START_DEFAULT,
  });
  useEffect(() => {
    let alive = true;
    const supabase = getSupabase();
    if (!supabase) return;
    void getAdmissionText(supabase).then((t) => {
      if (alive) setText({ dates: t.dates, classStart: t.classStart });
    });
    return () => {
      alive = false;
    };
  }, []);
  return text;
}

/** The two hero pills on /admission: "ভর্তি: …" and "ক্লাস শুরু: …". */
export function AdmissionHeroPills() {
  const { dates, classStart } = useAdmissionText();
  return (
    <>
      <span className="rounded-full border border-white/40 px-4 py-2 text-sm font-semibold">ভর্তি: {dates}</span>
      <span className="rounded-full border border-white/40 px-4 py-2 text-sm font-semibold">ক্লাস শুরু: {classStart}</span>
    </>
  );
}

/** The key-facts grid on /admission — the two date facts follow the
 *  stored text; the other two facts never change. */
export function AdmissionFacts() {
  const { dates, classStart } = useAdmissionText();
  const facts = [
    { label: "ভর্তি চলবে", value: dates },
    { label: "ক্লাস শুরু", value: classStart },
    { label: "মোট ক্লাস", value: "১৬টি ক্লাস" },
    { label: "ভর্তি ফি", value: "৳৩,০০০ এককালীন" },
  ];
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {facts.map((f) => (
        <div key={f.label} className="rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
          <p className="text-sm font-semibold uppercase tracking-wide text-cyan-dark">{f.label}</p>
          <p className="mt-2 text-2xl font-bold text-navy">{f.value}</p>
        </div>
      ))}
    </div>
  );
}

/** Closing line on /admission. */
export function AdmissionClosingLine() {
  const { dates, classStart } = useAdmissionText();
  return (
    <>
      ভর্তি চলবে {dates}। ক্লাস শুরু {classStart} থেকে।
    </>
  );
}

/** Hero line on /admission/apply. */
export function AdmissionApplyHeroLine() {
  const { dates, classStart } = useAdmissionText();
  return (
    <>
      Microstock Contributor Training — ভর্তি চলবে {dates}। ক্লাস শুরু {classStart} থেকে।
    </>
  );
}
