"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { getSupabase } from "@/lib/supabase/client";
import { useLanguage } from "@/lib/language";
import { sanitizeFileName } from "@/lib/paidClasses";
import OfflineAdmissionPrintSheet, {
  type OfflineAdmissionPrintData,
} from "@/components/OfflineAdmissionPrintSheet";

/**
 * Student download of the approved 3-page offline admission form
 * (owner, voice call 2026-12-09 ~19:10): after the admin approves
 * an application, the student comes back here, enters the mobile
 * number + date of birth in words from their application, and —
 * only when approved — a "Download করুন" button appears and saves
 * their filled 3-page form as a PDF (the same sheet the admin
 * prints).
 *
 * Offline applicants have no account, so the lookup is the
 * SECURITY DEFINER RPC in supabase-offline-student-download.sql:
 * pending/rejected rows return only their status, never the
 * personal data; the full row comes back only when approved.
 * The PDF capture mirrors the admin panel (html2canvas per
 * [data-print-page], jsPDF Letter, exactly 3 pages).
 */

type LookupResult =
  | { found: false }
  | {
      found: true;
      status: "pending" | "approved" | "rejected";
      application?: OfflineAdmissionPrintData;
    };

export default function OfflineAdmissionStatusCheck() {
  const { t } = useLanguage();
  const [mobile, setMobile] = useState("");
  const [dobWords, setDobWords] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<LookupResult | null>(null);
  const [pdfBusy, setPdfBusy] = useState(false);
  const sheetRef = useRef<HTMLDivElement | null>(null);

  const inputClass =
    "mt-2 w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-base text-slate-900 outline-none focus:border-cyan focus:ring-2 focus:ring-cyan/30";
  const labelClass = "text-base font-semibold text-navy";

  const check = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    setResult(null);
    const supabase = getSupabase();
    if (!supabase || !mobile.trim() || !dobWords.trim()) return;
    setBusy(true);
    const res = await supabase.rpc("lookup_offline_admission", {
      p_mobile: mobile.trim(),
      p_dob_words: dobWords.trim(),
    });
    setBusy(false);
    if (res.error) {
      setError(t("offlineAdmission.statusError"));
      return;
    }
    const data = res.data as {
      found?: boolean;
      status?: string;
      application?: OfflineAdmissionPrintData;
    } | null;
    if (!data || data.found === false) {
      setResult({ found: false });
      return;
    }
    if (data.status === "approved" && data.application) {
      setResult({ found: true, status: "approved", application: data.application });
      return;
    }
    if (data.status === "pending" || data.status === "rejected") {
      setResult({ found: true, status: data.status });
      return;
    }
    setError(t("offlineAdmission.statusError"));
  };

  // Download the approved form as a PDF — same capture as the
  // admin panel: move the sheet on-screen (html2canvas cannot
  // read an off-screen element reliably), capture each of the 3
  // Letter pages, save, move it back.
  const approvedApp =
    result && result.found && result.status === "approved" ? result.application : undefined;
  useEffect(() => {
    if (!pdfBusy || !approvedApp) return;
    let cancelled = false;
    const run = async () => {
      const el = sheetRef.current;
      if (!el) return;
      const prev = {
        position: el.style.position,
        left: el.style.left,
        top: el.style.top,
        zIndex: el.style.zIndex,
      };
      el.style.position = "fixed";
      el.style.left = "0";
      el.style.top = "0";
      el.style.zIndex = "9999";
      try {
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const { default: html2canvas } = await import("html2canvas");
        const { jsPDF } = await import("jspdf");
        if (cancelled) return;
        const pages = Array.from(el.querySelectorAll<HTMLElement>("[data-print-page]"));
        const pdf = new jsPDF({ unit: "pt", format: "letter", orientation: "portrait" });
        for (let i = 0; i < pages.length; i++) {
          const canvas = await html2canvas(pages[i], { scale: 2, useCORS: true, backgroundColor: "#ffffff" });
          if (cancelled) return;
          if (i > 0) pdf.addPage("letter", "portrait");
          pdf.addImage(canvas.toDataURL("image/jpeg", 0.95), "JPEG", 0, 0, 612, 792);
        }
        pdf.save(`admission-form-${sanitizeFileName(approvedApp.name)}.pdf`);
      } finally {
        el.style.position = prev.position;
        el.style.left = prev.left;
        el.style.top = prev.top;
        el.style.zIndex = prev.zIndex;
        if (!cancelled) setPdfBusy(false);
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [pdfBusy, approvedApp]);

  return (
    <div className="mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8 print:hidden">
      <h3 className="text-2xl font-bold text-navy">{t("offlineAdmission.statusTitle")}</h3>
      <p className="mt-2 text-base text-slate-600">{t("offlineAdmission.statusDesc")}</p>
      <form onSubmit={check} className="mt-6 space-y-4">
        <div>
          <label htmlFor="oa-status-mobile" className={labelClass}>
            {t("offlineAdmission.statusMobile")}
          </label>
          <input
            id="oa-status-mobile"
            value={mobile}
            onChange={(e) => setMobile(e.target.value)}
            required
            inputMode="tel"
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor="oa-status-dob" className={labelClass}>
            {t("offlineAdmission.statusDob")}
          </label>
          <input
            id="oa-status-dob"
            value={dobWords}
            onChange={(e) => setDobWords(e.target.value)}
            required
            className={inputClass}
          />
        </div>
        <button
          type="submit"
          disabled={busy}
          className="rounded-lg bg-navy px-6 py-3 text-base font-semibold text-white transition hover:bg-navyDark disabled:opacity-50"
        >
          {t("offlineAdmission.statusCheck")}
        </button>
      </form>
      {error && (
        <p role="alert" className="mt-4 rounded-md bg-red-50 px-3 py-2 text-base font-medium text-red-700">
          {error}
        </p>
      )}
      {result && !result.found && (
        <p role="status" className="mt-4 rounded-md bg-yellow-50 px-4 py-3 text-base font-medium text-yellow-800">
          {t("offlineAdmission.statusNotFound")}
        </p>
      )}
      {result && result.found && result.status === "pending" && (
        <p role="status" className="mt-4 rounded-md bg-yellow-50 px-4 py-3 text-base font-medium text-yellow-800">
          {t("offlineAdmission.statusPending")}
        </p>
      )}
      {result && result.found && result.status === "rejected" && (
        <p role="status" className="mt-4 rounded-md bg-red-50 px-4 py-3 text-base font-medium text-red-700">
          {t("offlineAdmission.statusRejected")}
        </p>
      )}
      {result && result.found && result.status === "approved" && (
        <div className="mt-4 rounded-md bg-green-50 px-4 py-3">
          <p className="text-base font-medium text-green-800">{t("offlineAdmission.statusApproved")}</p>
          <button
            type="button"
            onClick={() => setPdfBusy(true)}
            disabled={pdfBusy}
            className="mt-3 rounded-lg bg-green-600 px-6 py-3 text-base font-semibold text-white transition hover:bg-green-700 disabled:opacity-50"
          >
            {pdfBusy ? t("offlineAdmission.statusDownloading") : t("offlineAdmission.statusDownload")}
          </button>
        </div>
      )}
      {/* The approved form, rendered off-screen for the PDF capture. */}
      <div
        ref={sheetRef}
        aria-hidden="true"
        className="pointer-events-none absolute left-[-10000px] top-0"
      >
        {approvedApp && <OfflineAdmissionPrintSheet a={approvedApp} />}
      </div>
    </div>
  );
}
