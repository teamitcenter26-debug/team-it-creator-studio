"use client";

import { useState, type FormEvent } from "react";
import { getSupabase } from "@/lib/supabase/client";

/**
 * In-site admission form — Microstock Contributor Training
 * (owner, voice call 2026-12-06 ~14:35: our own form page instead of
 * the Google Form; Google Form dropped completely ~14:40).
 * Same fields as the old Google Form had: name, mobile, email
 * (optional), district, device, bKash Personal, sender number, TrxID,
 * confirmation checkbox. On submit the application is stored in
 * public.admission_applications and the owner reviews it in the admin
 * panel's "ভর্তি / Admission" section (status starts as pending).
 *
 * Needs supabase-admission-public-insert.sql run live first — the
 * original setup deliberately had NO anon insert (only the
 * service-role sync script wrote rows). Until it runs, inserts fail
 * and the visitor sees the error message below.
 * Spam guard: a hidden honeypot field — if a bot fills it, the form
 * pretends success but stores nothing.
 */
const DEVICE_OPTIONS = [
  "হ্যাঁ, কম্পিউটার আছে",
  "হ্যাঁ, ল্যাপটপ আছে",
  "দুটিই আছে",
  "নেই",
];

export default function AdmissionApplyForm() {
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    const data = new FormData(e.currentTarget);
    const name = String(data.get("name") || "").trim();
    const mobile = String(data.get("mobile") || "").trim();
    const email = String(data.get("email") || "").trim();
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
      setError("অনুগ্রহ করে সব তথ্য পূরণ করুন এবং নিশ্চিতকরণ বাক্সে টিক দিন।");
      return;
    }
    const supabase = getSupabase();
    if (!supabase) {
      setError("আবেদন এখন জমা দেওয়া যাচ্ছে না। অনুগ্রহ করে পরে আবার চেষ্টা করুন, অথবা ফোনে যোগাযোগ করুন — +8801778742446।");
      return;
    }
    setSending(true);
    // google_response_id is the sync script's dedupe key (unique, not
    // null) — site submissions get a "site-" id so they never collide
    // with Google Form responses.
    const { error: insertError } = await supabase
      .from("admission_applications")
      .insert({
        google_response_id: `site-${crypto.randomUUID()}`,
        name,
        mobile,
        email: email || null,
        district,
        device,
        payment_method: "bKash Personal",
        sender_number: senderNumber,
        trx_id: trxId,
        confirmed: true,
      });
    setSending(false);
    if (insertError) {
      setError("আবেদন জমা দেওয়া যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন, অথবা ফোনে যোগাযোগ করুন — +8801778742446।");
      return;
    }
    setSent(true);
  };

  if (sent) {
    return (
      <div role="status" className="rounded-xl border border-green-600 bg-green-50 p-6 text-green-900">
        <p className="text-lg font-bold">আবেদন জমা হয়েছে।</p>
        <p className="mt-1">
          ধন্যবাদ — আপনার ভর্তির আবেদন জমা হয়েছে। আপনার পেমেন্ট যাচাই করে ভর্তি নিশ্চিত করা হবে।
        </p>
        <button
          type="button"
          onClick={() => setSent(false)}
          className="mt-4 rounded-lg border border-green-700 px-4 py-2 text-sm font-semibold text-green-800 hover:bg-green-100"
        >
          আরেকটি আবেদন করুন
        </button>
      </div>
    );
  }

  return (
    <form className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8" onSubmit={handleSubmit}>
      <div>
        <label htmlFor="af-name" className="block text-base font-semibold text-navy">আপনার পূর্ণ নাম</label>
        <input id="af-name" name="name" required autoComplete="name" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-base" />
      </div>
      <div>
        <label htmlFor="af-mobile" className="block text-base font-semibold text-navy">মোবাইল নম্বর</label>
        <input id="af-mobile" name="mobile" required autoComplete="tel" inputMode="tel" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-base" />
      </div>
      <div>
        <label htmlFor="af-email" className="block text-base font-semibold text-navy">ইমেইল ঠিকানা <span className="font-normal text-slate-500">(ঐচ্ছিক)</span></label>
        <input id="af-email" name="email" type="email" autoComplete="email" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-base" />
      </div>
      <div>
        <label htmlFor="af-district" className="block text-base font-semibold text-navy">আপনার জেলা</label>
        <input id="af-district" name="district" required autoComplete="address-level2" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-base" />
      </div>
      <div>
        <label htmlFor="af-device" className="block text-base font-semibold text-navy">আপনার কি কম্পিউটার অথবা ল্যাপটপ আছে?</label>
        <select id="af-device" name="device" required defaultValue="" className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base">
          <option value="" disabled>বেছে নিন</option>
          {DEVICE_OPTIONS.map((o) => (
            <option key={o} value={o}>{o}</option>
          ))}
        </select>
      </div>
      <div className="rounded-xl bg-bg p-4">
        <p className="text-base font-semibold text-navy">পেমেন্ট মাধ্যম: bKash Personal</p>
        <p className="mt-1 text-slate-600">
          bKash Personal <span className="font-bold text-navy">01778742446</span> নম্বরে ৳৩,০০০ পাঠান। পেমেন্টের স্ক্রিনশট দেওয়ার প্রয়োজন নেই।
        </p>
      </div>
      <div>
        <label htmlFor="af-sender" className="block text-base font-semibold text-navy">যে নম্বর থেকে টাকা পাঠিয়েছেন</label>
        <input id="af-sender" name="sender_number" required inputMode="tel" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-base" />
      </div>
      <div>
        <label htmlFor="af-trx" className="block text-base font-semibold text-navy">Transaction ID (TrxID)</label>
        <input id="af-trx" name="trx_id" required className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-base" />
      </div>
      <div>
        <label className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-4">
          <input id="af-confirmed" name="confirmed" type="checkbox" required className="mt-1 h-5 w-5 shrink-0 accent-cyan" />
          <span className="text-base text-slate-700">
            ভর্তি নিশ্চিতকরণ — আমি উপরের সব তথ্য সঠিকভাবে দিয়েছি এবং bKash-এ ভর্তি ফি ৳৩,০০০ পাঠিয়েছি।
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
        {sending ? "জমা দেওয়া হচ্ছে…" : "আবেদন জমা দিন"}
      </button>
    </form>
  );
}
