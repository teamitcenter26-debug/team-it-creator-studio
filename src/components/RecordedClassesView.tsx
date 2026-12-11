"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getSupabase } from "@/lib/supabase/client";
import { useLanguage } from "@/lib/language";

/**
 * Recorded classes — student page (/recorded-classes).
 * (owner, voice call 2026-12-10 ~12:55): after the owner approves
 * their online admission application, the student logs in with the
 * email + password they set in the form and watches the recorded
 * classes here. Each title is a link to the owner's YouTube
 * Unlisted video — clicking it opens YouTube.
 *
 * The approval gate is enforced in the DATABASE too
 * (supabase-admission-student-login.sql): recorded_classes returns
 * rows only for the owner or for a student with an APPROVED
 * application linked to their own account. This page ALSO checks
 * the student's own application first, so it can show the right
 * message — pending / rejected / no application / log in first —
 * instead of an empty list.
 */
type RecordedClass = {
  id: string;
  title: string;
  youtube_url: string;
  created_at: string;
};

type ViewState = "loading" | "login" | "pending" | "rejected" | "none" | "ready" | "error";

export default function RecordedClassesView() {
  const { t } = useLanguage();
  const [state, setState] = useState<ViewState>("loading");
  const [classes, setClasses] = useState<RecordedClass[]>([]);

  useEffect(() => {
    const load = async () => {
      const supabase = getSupabase();
      if (!supabase) {
        setState("error");
        return;
      }
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session?.user) {
        setState("login");
        return;
      }
      // The student's own application(s) — the RLS policy lets a
      // student read only rows linked to their own account. Online
      // OR offline: either approved application opens the classes.
      const { data: apps, error: appsError } = await supabase
        .from("admission_applications")
        .select("status")
        .eq("student_user_id", session.user.id)
        .order("submitted_at", { ascending: false });
      const { data: offApps, error: offAppsError } = await supabase
        .from("offline_admission_applications")
        .select("status")
        .eq("student_user_id", session.user.id)
        .order("submitted_at", { ascending: false });
      if (appsError || !apps || offAppsError || !offApps) {
        setState("error");
        return;
      }
      const allApps = [...apps, ...offApps];
      if (allApps.length === 0) {
        setState("none");
        return;
      }
      if (allApps.some((a) => a.status === "approved")) {
        const { data: rows, error: rowsError } = await supabase
          .from("recorded_classes")
          .select("id, title, youtube_url, created_at")
          .order("created_at", { ascending: true });
        if (rowsError) {
          setState("error");
          return;
        }
        setClasses((rows as RecordedClass[]) || []);
        setState("ready");
        return;
      }
      // sent_back = waiting for the student to correct + resubmit;
      // it is NOT approved and NOT rejected.
      if (allApps.some((a) => a.status === "pending" || a.status === "sent_back")) {
        setState("pending");
        return;
      }
      setState("rejected");
    };
    load();
  }, []);

  if (state === "loading") {
    return <p className="py-12 text-center text-slate-600">{t("common.loading")}</p>;
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6 lg:px-8">
      <h1 className="text-3xl font-bold text-navy">{t("recordedClasses.title")}</h1>
      <p className="mt-2 text-slate-600">{t("recordedClasses.subtitle")}</p>

      {state === "login" && (
        <div className="mt-8 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <p className="text-lg font-bold text-navy">{t("recordedClasses.loginNeededTitle")}</p>
          <p className="mt-1 text-slate-600">{t("recordedClasses.loginNeededDesc")}</p>
          <Link href="/login" className="mt-4 inline-block rounded-lg bg-cyan px-5 py-2 text-sm font-semibold text-white hover:bg-cyan-dark">
            {t("recordedClasses.loginButton")}
          </Link>
        </div>
      )}

      {state === "pending" && (
        <div className="mt-8 rounded-xl border border-yellow-300 bg-yellow-50 p-6">
          <p className="text-lg font-bold text-navy">{t("recordedClasses.pendingTitle")}</p>
          <p className="mt-1 text-slate-600">{t("recordedClasses.pendingDesc")}</p>
        </div>
      )}

      {state === "rejected" && (
        <div className="mt-8 rounded-xl border border-red-300 bg-red-50 p-6">
          <p className="text-lg font-bold text-navy">{t("recordedClasses.rejectedTitle")}</p>
          <p className="mt-1 text-slate-600">{t("recordedClasses.rejectedDesc")}</p>
        </div>
      )}

      {state === "none" && (
        <div className="mt-8 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <p className="text-lg font-bold text-navy">{t("recordedClasses.noApplicationTitle")}</p>
          <p className="mt-1 text-slate-600">{t("recordedClasses.noApplicationDesc")}</p>
          <Link href="/admission/apply" className="mt-4 inline-block rounded-lg bg-cyan px-5 py-2 text-sm font-semibold text-white hover:bg-cyan-dark">
            {t("recordedClasses.applyButton")}
          </Link>
        </div>
      )}

      {state === "error" && (
        <div className="mt-8 rounded-xl border border-red-300 bg-red-50 p-6">
          <p className="text-slate-700">{t("admission.formUnavailable")}</p>
        </div>
      )}

      {state === "ready" && (
        <div className="mt-8">
          {classes.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <p className="text-lg font-bold text-navy">{t("recordedClasses.emptyTitle")}</p>
              <p className="mt-1 text-slate-600">{t("recordedClasses.emptyDesc")}</p>
            </div>
          ) : (
            <ul className="space-y-3">
              {classes.map((c) => (
                <li key={c.id} className="rounded-xl border border-slate-200 bg-white shadow-sm transition hover:border-cyan">
                  <a
                    href={
                      // Only https links are clickable (audit 2026-12-11).
                      /^https:\/\//i.test(c.youtube_url) ? c.youtube_url : "#"
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between gap-3 px-5 py-4"
                  >
                    <span className="font-semibold text-navy">{c.title}</span>
                    <span className="shrink-0 text-sm font-semibold text-cyan-dark">{t("recordedClasses.openYoutube")} ↗</span>
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
