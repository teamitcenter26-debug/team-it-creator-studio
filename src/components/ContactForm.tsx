"use client";

import { useState, type FormEvent } from "react";
import { getSupabase } from "@/lib/supabase/client";
import { useLanguage } from "@/lib/language";

/**
 * Contact form — sends a real message. On submit the message is stored
 * in public.contact_messages (supabase-contact-messages.sql) and the
 * owner reads it in the admin panel's "Contact messages" section.
 * Spam guard: a hidden honeypot field — if a bot fills it, the form
 * pretends success but stores nothing.
 */
export default function ContactForm() {
  const { t } = useLanguage();
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    const data = new FormData(e.currentTarget);
    const name = String(data.get("name") || "").trim();
    const email = String(data.get("email") || "").trim();
    const message = String(data.get("message") || "").trim();
    // Honeypot — a bot that fills the hidden "website" field is ignored.
    if (String(data.get("website") || "").trim() !== "") {
      setSent(true);
      return;
    }
    if (!name || !email || !message) {
      setError(t("contact.formErrEmpty"));
      return;
    }
    const supabase = getSupabase();
    if (!supabase) {
      setError(t("contact.formErrUnavailable"));
      return;
    }
    setSending(true);
    const { error: insertError } = await supabase
      .from("contact_messages")
      .insert({ name, email, message });
    setSending(false);
    if (insertError) {
      setError(t("contact.formErrFailed"));
      return;
    }
    setSent(true);
  };

  if (sent) {
    return (
      <div role="status" className="rounded-xl border border-green-600 bg-green-50 p-6 text-green-900">
        <p className="font-bold">{t("contact.formSentTitle")}</p>
        <p className="mt-1 text-sm">{t("contact.formSentBody")}</p>
        <button
          type="button"
          onClick={() => setSent(false)}
          className="mt-4 rounded-lg border border-green-700 px-4 py-2 text-sm font-semibold text-green-800 hover:bg-green-100"
        >
          {t("contact.formSendAnother")}
        </button>
      </div>
    );
  }

  return (
    <form className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm" onSubmit={handleSubmit}>
      <div><label htmlFor="cf-name" className="block text-sm font-medium text-navy">{t("contact.formName")}</label><input id="cf-name" name="name" required autoComplete="name" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" /></div>
      <div><label htmlFor="cf-email" className="block text-sm font-medium text-navy">{t("contact.formEmail")}</label><input id="cf-email" name="email" type="email" required autoComplete="email" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" /></div>
      <div><label htmlFor="cf-message" className="block text-sm font-medium text-navy">{t("contact.formMessage")}</label><textarea id="cf-message" name="message" rows={5} required className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" /></div>
      {/* Honeypot — hidden from real visitors, catches bots. */}
      <div aria-hidden="true" className="hidden">
        <label htmlFor="cf-website">{t("contact.formWebsite")}</label>
        <input id="cf-website" name="website" autoComplete="off" tabIndex={-1} />
      </div>
      {error && <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{error}</p>}
      <button type="submit" disabled={sending} className="rounded-lg bg-navy px-6 py-3 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50">
        {sending ? t("contact.formSending") : t("contact.formSend")}
      </button>
    </form>
  );
}
