"use client";

import { useState } from "react";

/** Demo contact form — Phase 1 has no backend, so nothing is sent. Shows a local confirmation only. */
export default function ContactForm() {
  const [sent, setSent] = useState(false);
  if (sent) {
    return <div role="status" className="rounded-xl border border-green-600 bg-green-50 p-6 text-green-800"><p className="font-bold">Thank you — demo only.</p><p className="mt-1 text-sm">This is a Phase 1 demonstration. Your message was not sent anywhere. Please email the team directly using the address on this page.</p></div>;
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
