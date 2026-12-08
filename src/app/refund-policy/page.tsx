import type { Metadata } from "next";
import SectionHeading from "@/components/SectionHeading";
import { T } from "@/lib/language";

export const metadata: Metadata = { title: "Refund Policy", description: "Refund Policy for Team IT Creator Studio: paid plans are paid with bKash Send Money and activated after admin approval. If a paid plan does not work as described, contact Support within 7 days of purchase; no refunds for change of mind after use or for marketplace rejections.", alternates: { canonical: "/refund-policy" }, openGraph: { url: "/refund-policy", type: "website", siteName: "Team IT Creator Studio", title: "Refund Policy | Team IT Creator Studio", description: "Paid plans are paid with bKash Send Money; contact Support within 7 days of purchase if a paid plan does not work as described.", images: [{ url: "/team-it-centre-logo.jpg", width: 4096, height: 4096, alt: "Team IT Creator Studio" }] }, twitter: { card: "summary_large_image", title: "Refund Policy | Team IT Creator Studio", description: "Paid plans are paid with bKash Send Money; contact Support within 7 days of purchase if a paid plan does not work as described.", images: ["/team-it-centre-logo.jpg"] } };

export default function RefundPolicyPage() {
  return (
    <section className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
      <SectionHeading align="left" eyebrow={<T k="legal.eyebrow" />} title={<T k="legal.refund.title" />} description={<T k="legal.refund.desc" />} />
      <div className="mt-8 space-y-6 text-slate-600 leading-relaxed">
        <section><h2 className="text-xl font-bold text-navy"><T k="legal.refund.s1" /></h2><p className="mt-2"><T k="legal.refund.s1p" /></p></section>
        <section><h2 className="text-xl font-bold text-navy"><T k="legal.refund.s2" /></h2><p className="mt-2"><T k="legal.refund.s2p" /></p></section>
        <section><h2 className="text-xl font-bold text-navy"><T k="legal.refund.s3" /></h2><p className="mt-2"><T k="legal.refund.s3a" /><a className="font-semibold text-cyan-dark hover:underline" href="/support"><T k="legal.refund.s3link1" /></a><T k="legal.refund.s3mid" /><a className="font-semibold text-cyan-dark hover:underline" href="/contact"><T k="legal.refund.s3link2" /></a><T k="legal.refund.s3b" /></p></section>
        <section><h2 className="text-xl font-bold text-navy"><T k="legal.refund.s4" /></h2><p className="mt-2"><T k="legal.refund.s4a" /><a className="font-semibold text-cyan-dark hover:underline" href="/pricing"><T k="legal.refund.s4link" /></a><T k="legal.refund.s4b" /></p></section>
      </div>
    </section>
  );
}
