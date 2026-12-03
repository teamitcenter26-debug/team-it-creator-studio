import type { Metadata } from "next";
import SectionHeading from "@/components/SectionHeading";

export const metadata: Metadata = { title: "Refund Policy", description: "Refund Policy for Team IT Creator Studio: paid plans are paid with bKash Send Money and activated after admin approval. If a paid plan does not work as described, contact Support within 7 days of purchase; no refunds for change of mind after use or for marketplace rejections.", alternates: { canonical: "/refund-policy" }, openGraph: { url: "/refund-policy", type: "website", siteName: "Team IT Creator Studio", title: "Refund Policy | Team IT Creator Studio", description: "Paid plans are paid with bKash Send Money; contact Support within 7 days of purchase if a paid plan does not work as described.", images: [{ url: "/team-it-centre-logo.jpg", width: 4096, height: 4096, alt: "Team IT Creator Studio" }] }, twitter: { card: "summary_large_image", title: "Refund Policy | Team IT Creator Studio", description: "Paid plans are paid with bKash Send Money; contact Support within 7 days of purchase if a paid plan does not work as described.", images: ["/team-it-centre-logo.jpg"] } };

export default function RefundPolicyPage() {
  return (
    <section className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
      <SectionHeading align="left" eyebrow="Legal" title="Refund Policy" description="Last updated: 2 December 2026. Payment is open for paid plans." />
      <div className="mt-8 space-y-6 text-slate-600 leading-relaxed">
        <section><h2 className="text-xl font-bold text-navy">1. Paid plans</h2><p className="mt-2">Paid plans are paid with bKash Send Money and activated after the admin approves your transaction. The Contributor Free Plan costs ৳0 and needs no payment.</p></section>
        <section><h2 className="text-xl font-bold text-navy">2. Refund terms</h2><p className="mt-2">The refund terms in force at the time of purchase apply. In general: if a paid plan does not work as described because of a fault on our side, contact Support within 7 days of purchase with your order details and we will review it. Refunds will not be given for change of mind after a plan has been used, or for files rejected by a stock marketplace — marketplaces make their own decisions.</p></section>
        <section><h2 className="text-xl font-bold text-navy">3. How to ask</h2><p className="mt-2">Use the <a className="font-semibold text-cyan-dark hover:underline" href="/support">Support page</a> or the <a className="font-semibold text-cyan-dark hover:underline" href="/contact">Contact page</a> and include your order details. We will confirm the outcome by email.</p></section>
        <section><h2 className="text-xl font-bold text-navy">4. Pricing</h2><p className="mt-2">Prices on the <a className="font-semibold text-cyan-dark hover:underline" href="/pricing">Pricing page</a> may change at any time.</p></section>
      </div>
    </section>
  );
}
