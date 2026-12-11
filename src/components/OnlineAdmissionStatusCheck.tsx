"use client";

import { useState, type FormEvent } from "react";
import { getSupabase } from "@/lib/supabase/client";
import { useLanguage } from "@/lib/language";
import AdmissionApplyForm, {
  type OnlineEditApplication,
} from "@/components/AdmissionApplyForm";

/**
 * Online admission status check + Send Back edit (owner, voice
 * call 2026-12-11 ~17:53): students often make mistakes in their
 * application; when the centre sends it back, the student edits
 * the SAME application and submits again.
 *
 * Online applicants set a login in the form, but recorded
 * classes stay locked until approval — so this works WITHOUT
 * login, by the mobile number + email they applied with (the
 * online equivalent of the offline mobile + DOB check). All
 * reads/writes go through the SECURITY DEFINER RPCs in
 * supabase-admission-send-back.sql; only a sent_back application
 * can be fetched for editing or resubmitted.
 */

type LookupResult =
  | { found: false }
  | {
      found: true;
      status: "pending" | "approved" | "rejected" | "sent_back";
      correctionNote?: string | null;
    };

export default function OnlineAdmissionStatusCheck() {
  const { t } = useLanguage();
  const [mobile, setMobile] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<LookupResult | null>(null);
  const [editApp, setEditApp] = useState<OnlineEditApplication | null>(null);
  const [editNote, setEditNote] = useState<string | null>(null);
  const [editBusy, setEditBusy] = useState(false);

  const inputClass =
    "mt-2 w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-base text-slate-900 outline-none focus:border-cyan focus:ring-2 focus:ring-cyan/30";
  const labelClass = "text-base font-semibold text-navy";

  const check = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    setResult(null);
    setEditApp(null);
    const supabase = getSupabase();
    if (!supabase || !mobile.trim() || !email.trim()) return;
    setBusy(true);
    const res = await supabase.rpc("lookup_online_admission", {
      p_mobile: mobile.trim(),
      p_email: email.trim(),
    });
    setBusy(false);
    if (res.error) {
      setError(
        /lookup_online_admission|function|PGRST/i.test(res.error.message)
          ? t("admission.sendBackSetupNeeded")
          : t("admission.statusError"),
      );
      return;
    }
    const data = res.data as {
      found?: boolean;
      status?: string;
      correction_note?: string | null;
    } | null;
    if (!data || data.found === false) {
      setResult({ found: false });
      return;
    }
    if (
      data.status === "pending" ||
      data.status === "approved" ||
      data.status === "rejected" ||
      data.status === "sent_back"
    ) {
      setResult({
        found: true,
        status: data.status,
        correctionNote: data.correction_note ?? null,
      });
      return;
    }
    setError(t("admission.statusError"));
  };

  const startEdit = async () => {
    const supabase = getSupabase();
    if (!supabase) return;
    setError("");
    setEditBusy(true);
    const res = await supabase.rpc("get_online_application_for_edit", {
      p_mobile: mobile.trim(),
      p_email: email.trim(),
    });
    setEditBusy(false);
    const data = res.data as {
      found?: boolean;
      correction_note?: string | null;
      application?: OnlineEditApplication;
    } | null;
    if (res.error || !data?.found || !data.application) {
      setError(
        res.error && /get_online_application_for_edit|function|PGRST/i.test(res.error.message)
          ? t("admission.sendBackSetupNeeded")
          : t("admission.statusError"),
      );
      return;
    }
    setEditNote(data.correction_note ?? null);
    setEditApp(data.application);
  };

  return (
    <div className="mx-auto mt-10 max-w-3xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
      <h3 className="text-2xl font-bold text-navy">{t("admission.statusTitle")}</h3>
      <p className="mt-2 text-base text-slate-600">{t("admission.statusDesc")}</p>
      <form onSubmit={check} className="mt-6 space-y-4">
        <div>
          <label htmlFor="oa-online-status-mobile" className={labelClass}>
            {t("admission.statusMobile")}
          </label>
          <input
            id="oa-online-status-mobile"
            value={mobile}
            onChange={(e) => setMobile(e.target.value)}
            required
            inputMode="tel"
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor="oa-online-status-email" className={labelClass}>
            {t("admission.statusEmail")}
          </label>
          <input
            id="oa-online-status-email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            type="email"
            className={inputClass}
          />
        </div>
        <button
          type="submit"
          disabled={busy}
          className="rounded-lg bg-navy px-6 py-3 text-base font-semibold text-white transition hover:bg-navyDark disabled:opacity-50"
        >
          {t("admission.statusCheck")}
        </button>
      </form>
      {error && (
        <p role="alert" className="mt-4 rounded-md bg-red-50 px-3 py-2 text-base font-medium text-red-700">
          {error}
        </p>
      )}
      {result && !result.found && (
        <p role="status" className="mt-4 rounded-md bg-yellow-50 px-4 py-3 text-base font-medium text-yellow-800">
          {t("admission.statusNotFound")}
        </p>
      )}
      {result && result.found && result.status === "pending" && (
        <p role="status" className="mt-4 rounded-md bg-yellow-50 px-4 py-3 text-base font-medium text-yellow-800">
          {t("admission.statusPending")}
        </p>
      )}
      {result && result.found && result.status === "approved" && (
        <p role="status" className="mt-4 rounded-md bg-green-50 px-4 py-3 text-base font-medium text-green-800">
          {t("admission.statusApproved")}
        </p>
      )}
      {result && result.found && result.status === "rejected" && (
        <p role="status" className="mt-4 rounded-md bg-red-50 px-4 py-3 text-base font-medium text-red-700">
          {t("admission.statusRejected")}
        </p>
      )}
      {result && result.found && result.status === "sent_back" && !editApp && (
        <div className="mt-4 rounded-md border border-orange-300 bg-orange-50 px-4 py-3">
          <p role="status" className="text-base font-medium text-orange-900">
            {t("admission.statusSentBack")}
          </p>
          {result.correctionNote && (
            <p className="mt-2 text-base font-semibold text-orange-900">{result.correctionNote}</p>
          )}
          <button
            type="button"
            onClick={() => void startEdit()}
            disabled={editBusy}
            className="mt-3 rounded-lg bg-orange-600 px-6 py-3 text-base font-semibold text-white transition hover:bg-orange-700 disabled:opacity-50"
          >
            {editBusy ? t("admission.statusCheck") : t("admission.editButton")}
          </button>
        </div>
      )}
      {editApp && (
        <div className="mt-6">
          <AdmissionApplyForm
            editApplication={editApp}
            editIdentity={{ mobile: mobile.trim(), email: email.trim() }}
            correctionNote={editNote}
          />
        </div>
      )}
    </div>
  );
}
