import type { Metadata } from "next";
import SectionHeading from "@/components/SectionHeading";
import { T } from "@/lib/language";

export const metadata: Metadata = { title: "Copyright & Intellectual Property Policy", description: "Copyright & Intellectual Property Policy for Team IT Creator Studio: respect creators' rights, keep the rights to your own work, and how to report infringement.", alternates: { canonical: "/copyright-ip" }, openGraph: { url: "/copyright-ip", type: "website", siteName: "Team IT Creator Studio", title: "Copyright & IP Policy | Team IT Creator Studio", description: "Respect creators' rights, keep the rights to your own work, and how to report infringement.", images: [{ url: "/team-it-centre-logo.jpg", width: 4096, height: 4096, alt: "Team IT Creator Studio" }] }, twitter: { card: "summary_large_image", title: "Copyright & IP Policy | Team IT Creator Studio", description: "Respect creators' rights, keep the rights to your own work, and how to report infringement.", images: ["/team-it-centre-logo.jpg"] } };

export default function CopyrightIpPage() {
  return (
    <section className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
      <SectionHeading align="left" eyebrow={<T k="legal.eyebrow" />} title={<T k="legal.copyright.title" />} description={<T k="legal.copyright.desc" />} />
      <div className="mt-8 space-y-6 text-slate-600 leading-relaxed">
        <section><h2 className="text-xl font-bold text-navy"><T k="legal.copyright.s1" /></h2><p className="mt-2"><T k="legal.copyright.s1p" /></p></section>
        <section><h2 className="text-xl font-bold text-navy"><T k="legal.copyright.s2" /></h2><p className="mt-2"><T k="legal.copyright.s2p" /></p></section>
        <section><h2 className="text-xl font-bold text-navy"><T k="legal.copyright.s3" /></h2><p className="mt-2"><T k="legal.copyright.s3p" /></p></section>
        <section><h2 className="text-xl font-bold text-navy"><T k="legal.copyright.s4" /></h2><p className="mt-2"><T k="legal.copyright.s4a" /><a className="font-semibold text-cyan-dark hover:underline" href="/contact"><T k="legal.copyright.s4link" /></a><T k="legal.copyright.s4b" /></p></section>
        <section><h2 className="text-xl font-bold text-navy"><T k="legal.copyright.s5" /></h2><p className="mt-2"><T k="legal.copyright.s5a" /><a className="font-semibold text-cyan-dark hover:underline" href="/ai-disclaimer"><T k="legal.copyright.s5link" /></a><T k="legal.copyright.s5b" /></p></section>
      </div>
    </section>
  );
}
