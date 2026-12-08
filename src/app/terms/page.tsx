import type { Metadata } from "next";
import SectionHeading from "@/components/SectionHeading";
import { T } from "@/lib/language";

export const metadata: Metadata = { title: "Terms and Conditions", description: "Terms and Conditions for using the Team IT Creator Studio website and its seven creator tools — acceptable use, your content and rights, pricing, availability and liability.", alternates: { canonical: "/terms" }, openGraph: { url: "/terms", type: "website", siteName: "Team IT Creator Studio", title: "Terms and Conditions | Team IT Creator Studio", description: "The rules for using the Studio website and its seven creator tools, including acceptable use and your content rights.", images: [{ url: "/team-it-centre-logo.jpg", width: 4096, height: 4096, alt: "Team IT Creator Studio" }] }, twitter: { card: "summary_large_image", title: "Terms and Conditions | Team IT Creator Studio", description: "The rules for using the Studio website and its seven creator tools, including acceptable use and your content rights.", images: ["/team-it-centre-logo.jpg"] } };

export default function TermsPage() {
  return (
    <section className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
      <SectionHeading align="left" eyebrow={<T k="legal.eyebrow" />} title={<T k="legal.terms.title" />} description={<T k="legal.terms.desc" />} />
      <div className="mt-8 space-y-6 text-slate-600 leading-relaxed">
        <section><h2 className="text-xl font-bold text-navy"><T k="legal.terms.s1" /></h2><p className="mt-2"><T k="legal.terms.s1p" /></p></section>
        <section><h2 className="text-xl font-bold text-navy"><T k="legal.terms.s2" /></h2><p className="mt-2"><T k="legal.terms.s2p" /></p></section>
        <section><h2 className="text-xl font-bold text-navy"><T k="legal.terms.s3" /></h2><p className="mt-2"><T k="legal.terms.s3a" /><a className="font-semibold text-cyan-dark hover:underline" href="/ai-disclaimer"><T k="legal.terms.s3link1" /></a><T k="legal.terms.s3mid" /><a className="font-semibold text-cyan-dark hover:underline" href="/copyright-ip"><T k="legal.terms.s3link2" /></a><T k="legal.terms.s3b" /></p></section>
        <section><h2 className="text-xl font-bold text-navy"><T k="legal.terms.s4" /></h2><p className="mt-2"><T k="legal.terms.s4a" /><a className="font-semibold text-cyan-dark hover:underline" href="/pricing"><T k="legal.terms.s4link1" /></a><T k="legal.terms.s4mid" /><a className="font-semibold text-cyan-dark hover:underline" href="/refund-policy"><T k="legal.terms.s4link2" /></a><T k="legal.terms.s4b" /></p></section>
        <section><h2 className="text-xl font-bold text-navy"><T k="legal.terms.s5" /></h2><p className="mt-2"><T k="legal.terms.s5p" /></p></section>
        <section><h2 className="text-xl font-bold text-navy"><T k="legal.terms.s6" /></h2><p className="mt-2"><T k="legal.terms.s6p" /></p></section>
      </div>
    </section>
  );
}
