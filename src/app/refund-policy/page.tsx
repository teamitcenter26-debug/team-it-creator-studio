import type { Metadata } from "next";
import SectionHeading from "@/components/SectionHeading";

export const metadata: Metadata = { title: "Refund Policy", description: "Refund Policy for Team IT Creator Studio. No payment is taken in Phase 1; this policy explains how refunds will work when payment opens.", openGraph: { title: "Refund Policy | Team IT Creator Studio", description: "How refunds will work when payment opens." } };

export default function RefundPolicyPage() {
  return (
    <section className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
      <SectionHeading align="left" eyebrow="Legal" title="Refund Policy" description="Last updated: 29 November 2026. No payment is taken in Phase 1." />
      <div className="mt-8 space-y-6 text-slate-600 leading-relaxed">
        <section><h2 className="text-xl font-bold text-navy">1. Phase 1 — no payments, no refunds needed</h2><p className="mt-2">This website does not take payment in Phase 1. There are no accounts and no subscriptions to refund yet.</p></section>
        <section><h2 className="text-xl font-bold text-navy">2. When payment opens</h2><p className="mt-2">When subscriptions open in a later phase, the refund terms in force at the time of purchase will apply. In general: if a paid plan does not work as described because of a fault on our side, contact Support with your order details and we will review it. Refunds will not be given for change of mind after a plan has been used, or for files rejected by a stock marketplace — marketplaces make their own decisions.</p></section>
        <section><h2 className="text-xl font-bold text-navy">3. How to ask</h2><p className="mt-2">Use the <a className="font-semibold text-cyan-dark hover:underline" href="/support">Support page</a> or the <a className="font-semibold text-cyan-dark hover:underline" href="/contact">Contact page</a> and include your order details. We will confirm the outcome by email.</p></section>
        <section><h2 className="text-xl font-bold text-navy">4. Provisional pricing</h2><p className="mt-2">Prices on the <a className="font-semibold text-cyan-dark hover:underline" href="/pricing">Pricing page</a> are proposed / provisional and may change before launch.</p></section>
      </div>
    </section>
  );
}
