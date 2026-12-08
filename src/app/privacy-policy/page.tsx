import type { Metadata } from "next";
import SectionHeading from "@/components/SectionHeading";
import { T } from "@/lib/language";

export const metadata: Metadata = { title: "Privacy Policy", description: "Privacy Policy for Team IT Creator Studio: what information this site collects (account, payment and contact-form details), how it is used, and your choices. Your own API keys stay in your browser.", alternates: { canonical: "/privacy-policy" }, openGraph: { url: "/privacy-policy", type: "website", siteName: "Team IT Creator Studio", title: "Privacy Policy | Team IT Creator Studio", description: "What this site collects, how it is used, and your choices — your own API keys stay in your browser.", images: [{ url: "/team-it-centre-logo.jpg", width: 4096, height: 4096, alt: "Team IT Creator Studio" }] }, twitter: { card: "summary_large_image", title: "Privacy Policy | Team IT Creator Studio", description: "What this site collects, how it is used, and your choices — your own API keys stay in your browser.", images: ["/team-it-centre-logo.jpg"] } };

export default function PrivacyPolicyPage() {
  return (
    <section className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
      <SectionHeading align="left" eyebrow={<T k="legal.eyebrow" />} title={<T k="legal.privacy.title" />} description={<T k="legal.privacy.desc" />} />
      <div className="mt-8 space-y-6 text-slate-600 leading-relaxed">
        <section><h2 className="text-xl font-bold text-navy"><T k="legal.privacy.s1" /></h2><p className="mt-2"><T k="legal.privacy.s1p" /></p></section>
        <section><h2 className="text-xl font-bold text-navy"><T k="legal.privacy.s2" /></h2><p className="mt-2"><T k="legal.privacy.s2p" /></p></section>
        <section><h2 className="text-xl font-bold text-navy"><T k="legal.privacy.s3" /></h2><p className="mt-2"><T k="legal.privacy.s3a" /><a className="font-semibold text-cyan-dark hover:underline" href="/cookie-policy"><T k="legal.privacy.s3link" /></a><T k="legal.privacy.s3b" /></p></section>
        <section><h2 className="text-xl font-bold text-navy"><T k="legal.privacy.s4" /></h2><p className="mt-2"><T k="legal.privacy.s4p" /></p></section>
        <section><h2 className="text-xl font-bold text-navy"><T k="legal.privacy.s5" /></h2><p className="mt-2"><T k="legal.privacy.s5a" /><a className="font-semibold text-cyan-dark hover:underline" href="/contact"><T k="legal.privacy.s5link" /></a><T k="legal.privacy.s5b" /></p></section>
      </div>
    </section>
  );
}
