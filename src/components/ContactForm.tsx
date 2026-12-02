"use client";

import { useState } from "react";

/** Demo contact form — no backend, so nothing is sent. Shows an honest "not sent" notice only. */
export default function ContactForm() {
  const [sent, setSent] = useState(false);
  if (sent) {
    return <div role="status" className="rounded-xl border border-amber-600 bg-amber-50 p-6 text-amber-900"><p className="font-bold">Not sent — demo only.</p><p className="mt-1 text-sm">Your message was not sent anywhere. This form is a demonstration and does not send messages yet. Please reach the team directly — the phone number is on the <a className="font-semibold underline underline-offset-2" href="/contact">Contact page</a>.</p></div>;
  }
  return (
    <form className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm" onSubmit={(e) => { e.preventDefault(); setSent(true); }}>
      <p className="rounded-md bg-yellow-50 px-3 py-2 text-sm font-medium text-yellow-800">Demo form — not a working submission. Nothing is sent.</p>
      <div><label htmlFor="cf-name" className="block text-sm font-medium text-navy">Name</label><input id="cf-name" name="name" required autoComplete="name" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" /></div>
      <div><label htmlFor="cf-email" className="block text-sm font-medium text-navy">Email</label><input id="cf-email" name="email" type="email" required autoComplete="email" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" /></div>
      <div><label htmlFor="cf-message" className="block text-sm font-medium text-navy">Message</label><textarea id="cf-message" name="message" rows={5} required className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" /></div>
      <button type="submit" className="rounded-lg bg-navy px-6 py-3 text-sm font-semibold text-white hover:bg-navyDark">Send message (demo)</button>
    </form>
  );
}
