"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { getSupabase } from "@/lib/supabase/client";
import { useLanguage } from "@/lib/language";

/**
 * In-site admission form — Microstock Contributor Training
 * (owner, voice call 2026-12-06 ~14:35: our own form page instead of
 * the Google Form; Google Form dropped completely ~14:40).
 * Fields: name, mobile, email (REQUIRED since 2026-12-10 — it is the
 * student's login), district, device, bKash Personal, sender number,
 * TrxID, confirmation checkbox. Below the device question sits the
 * student-login section (owner, voice call 2026-12-10 ~12:53–12:55):
 * the student MUST set a password (show/hide toggle) — after the
 * owner approves the application, the student logs in with this
 * email + password to watch the recorded classes. If the student
 * forgets the password, the login page's Forgot password sends a
 * reset link to this email (Supabase Auth — a link, not a code).
 *
 * On submit: a Supabase Auth account is created first (signUp —
 * passwords are NEVER stored in our tables), then the application
 * is stored in public.admission_applications linked by
 * student_user_id, and the owner reviews it in the admin panel's
 * "ভর্তি / Admission" section (status starts as pending). The
 * recorded-classes page only lets APPROVED linked students in.
 *
 * Needs supabase-admission-public-insert.sql run live first — the
 * original setup deliberately had NO anon insert (only the
 * service-role sync script wrote rows). Until it runs, inserts fail
 * and the visitor sees the error message below. The student_user_id
 * column + recorded_classes table come from
 * supabase-admission-student-login.sql.
 * Spam guard: a hidden honeypot field — if a bot fills it, the form
 * pretends success but stores nothing.
 */
/** Stored value stays the Bengali text (database values unchanged); the label is translated. */
const DEVICE_OPTIONS = [
  { key: "admission.deviceComputer", value: "হ্যাঁ, কম্পিউটার আছে" },
  { key: "admission.deviceLaptop", value: "হ্যাঁ, ল্যাপটপ আছে" },
  { key: "admission.deviceBoth", value: "দুটিই আছে" },
  { key: "admission.deviceNone", value: "নেই" },
];

export default function AdmissionApplyForm() {
  const { t } = useLanguage();
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    const data = new FormData(e.currentTarget);
    const name = String(data.get("name") || "").trim();
    const mobile = String(data.get("mobile") || "").trim();
    const email = String(data.get("email") || "").trim();
    const password = String(data.get("password") || "");
    const district = String(data.get("district") || "").trim();
    const device = String(data.get("device") || "").trim();
    const senderNumber = String(data.get("sender_number") || "").trim();
    const trxId = String(data.get("trx_id") || "").trim();
    const confirmed = data.get("confirmed") === "on";
    // Honeypot — a bot that fills the hidden "website" field is ignored.
    if (String(data.get("website") || "").trim() !== "") {
      setSent(true);
      return;
    }
    if (!name || !mobile || !district || !device || !senderNumber || !trxId || !confirmed) {
      setError(t("admission.formIncomplete"));
      return;
    }
    // Email is the student's login — mandatory since 2026-12-10.
    if (!email) {
      setError(t("admission.formEmailRequired"));
      return;
    }
    if (password.length < 6) {
      setError(t("admission.formPasswordShort"));
      return;
    }
    const supabase = getSupabase();
    if (!supabase) {
      setError(t("admission.formUnavailable"));
      return;
    }
    setSending(true);
    // Create the student's login account FIRST (Supabase Auth —
    // the password lives only in Auth, never in our tables). The
    // account exists from now, but the recorded-classes page only
    // lets the student in AFTER the owner approves the application.
    const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
      email,
      // The password is passed exactly as typed — never trimmed.
      password,
      options: { data: { full_name: name } },
    });
    if (signUpError || !signUpData.user) {
      setSending(false);
      // "User already registered" — the student already has an
      // account with this email: log in, or reset the password.
      if (signUpError?.message?.toLowerCase().includes("already registered")) {
        setError(t("admission.formEmailExists"));
      } else {
        setError(t("admission.formAccountFailed"));
      }
      return;
    }
    // google_response_id is the sync script's dedupe key (unique, not
    // null) — site submissions get a "site-" id so they never collide
    // with Google Form responses.
    const { error: insertError } = await supabase
      .from("admission_applications")
      .insert({
        google_response_id: `site-${crypto.randomUUID()}`,
        name,
        mobile,
        email,
        district,
        device,
        payment_method: "bKash Personal",
        sender_number: senderNumber,
        trx_id: trxId,
        confirmed: true,
        // Links this application to the login account above — the
        // recorded-classes page checks this + status = approved.
        student_user_id: signUpData.user.id,
      });
    setSending(false);
    if (insertError) {
      setError(t("admission.formFailed"));
      return;
    }
    setSent(true);
  };

  if (sent) {
    return (
      <div role="status" className="rounded-xl border border-green-600 bg-green-50 p-6 text-green-900">
        <p className="text-lg font-bold">{t("admission.formSentTitle")}</p>
        <p className="mt-1">
          {t("admission.formSentDesc")}
        </p>
        <Link
          href="/recorded-classes"
          className="mt-4 inline-block rounded-lg bg-cyan px-4 py-2 text-sm font-semibold text-white hover:bg-cyan-dark"
        >
          {t("admission.formViewClasses")}
        </Link>
        <button
          type="button"
          onClick={() => setSent(false)}
          className="mt-4 ml-2 rounded-lg border border-green-700 px-4 py-2 text-sm font-semibold text-green-800 hover:bg-green-100"
        >
          {t("admission.formAnother")}
        </button>
      </div>
    );
  }

  return (
    <form className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8" onSubmit={handleSubmit}>
      <div>
        <label htmlFor="af-name" className="block text-base font-semibold text-navy">{t("admission.formName")}</label>
        <input id="af-name" name="name" required autoComplete="name" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-base" />
      </div>
      <div>
        <label htmlFor="af-mobile" className="block text-base font-semibold text-navy">{t("admission.formMobile")}</label>
        <input id="af-mobile" name="mobile" required autoComplete="tel" inputMode="tel" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-base" />
      </div>
      <div>
        <label htmlFor="af-email" className="block text-base font-semibold text-navy">{t("admission.formEmail")}</label>
        <input id="af-email" name="email" type="email" required autoComplete="email" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-base" />
      </div>
      <div>
        <label htmlFor="af-district" className="block text-base font-semibold text-navy">{t("admission.formDistrict")}</label>
        <input id="af-district" name="district" required autoComplete="address-level2" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-base" />
      </div>
      <div>
        <label htmlFor="af-device" className="block text-base font-semibold text-navy">{t("admission.formDevice")}</label>
        <select id="af-device" name="device" required defaultValue="" className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base">
          <option value="" disabled>{t("admission.formDeviceChoose")}</option>
          {DEVICE_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>{t(o.key)}</option>
          ))}
        </select>
      </div>
      {/* Student login — below the computer/laptop question (owner,
          voice call 2026-12-10 ~12:53–12:55): email + password are
          mandatory; after approval the student logs in with them to
          watch the recorded classes. */}
      <div className="rounded-xl border border-cyan/40 bg-cyan/5 p-4">
        <p className="text-base font-semibold text-navy">{t("admission.formLoginTitle")}</p>
        <p className="mt-1 text-sm text-slate-600">{t("admission.formLoginNote")}</p>
        <label htmlFor="af-password" className="mt-4 block text-base font-semibold text-navy">{t("admission.formPassword")}</label>
        <div className="mt-1 flex gap-2">
          <input
            id="af-password"
            name="password"
            type={showPassword ? "text" : "password"}
            required
            minLength={6}
            autoComplete="new-password"
            placeholder={t("admission.formPasswordHint")}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-base"
          />
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            className="shrink-0 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-navy hover:bg-slate-50"
          >
            {showPassword ? t("admission.formPasswordHide") : t("admission.formPasswordShow")}
          </button>
        </div>
        <p className="mt-2 text-sm text-slate-600">{t("admission.formForgotNote")}</p>
      </div>
      <div className="rounded-xl bg-bg p-4">
        <p className="text-base font-semibold text-navy">{t("admission.formPaymentTitle")}</p>
        <p className="mt-1 text-slate-600">
          {t("admission.formPaymentText")}
        </p>
      </div>
      <div>
        <label htmlFor="af-sender" className="block text-base font-semibold text-navy">{t("admission.formSender")}</label>
        <input id="af-sender" name="sender_number" required inputMode="tel" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-base" />
      </div>
      <div>
        <label htmlFor="af-trx" className="block text-base font-semibold text-navy">{t("admission.formTrx")}</label>
        <input id="af-trx" name="trx_id" required className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-base" />
      </div>
      <div>
        <label className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-4">
          <input id="af-confirmed" name="confirmed" type="checkbox" required className="mt-1 h-5 w-5 shrink-0 accent-cyan" />
          <span className="text-base text-slate-700">
            {t("admission.formConfirm")}
          </span>
        </label>
      </div>
      {/* Honeypot — hidden from real visitors, catches bots. */}
      <div aria-hidden="true" className="hidden">
        <label htmlFor="af-website">Website</label>
        <input id="af-website" name="website" autoComplete="off" tabIndex={-1} />
      </div>
      {error && <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-base font-medium text-red-700">{error}</p>}
      <button type="submit" disabled={sending} className="w-full rounded-lg bg-cyan px-6 py-3 text-lg font-semibold text-white shadow-lg shadow-cyan/30 transition hover:bg-cyan-dark disabled:opacity-50">
        {sending ? t("admission.formSending") : t("admission.formSubmit")}
      </button>
    </form>
  );
}
