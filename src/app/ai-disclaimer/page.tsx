import type { Metadata } from "next";
import SectionHeading from "@/components/SectionHeading";
import { T } from "@/lib/language";

export const metadata: Metadata = { title: "AI Disclaimer", description: "AI Disclaimer for Team IT Creator Studio: AI titles, keywords, prompts and risk warnings are suggestions only — they never guarantee IP clearance or stock acceptance, and you are responsible for the rights to your work.", alternates: { canonical: "/ai-disclaimer" }, openGraph: { url: "/ai-disclaimer", type: "website", siteName: "Team IT Creator Studio", title: "AI Disclaimer | Team IT Creator Studio", description: "AI suggestions are suggestions only — they never guarantee IP clearance or stock acceptance.", images: [{ url: "/team-it-centre-logo.jpg", width: 4096, height: 4096, alt: "Team IT Creator Studio" }] }, twitter: { card: "summary_large_image", title: "AI Disclaimer | Team IT Creator Studio", description: "AI suggestions are suggestions only — they never guarantee IP clearance or stock acceptance.", images: ["/team-it-centre-logo.jpg"] } };

export default function AiDisclaimerPage() {
  return (
    <section className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
      <SectionHeading align="left" eyebrow={<T k="legal.eyebrow" />} title={<T k="legal.ai.title" />} description={<T k="legal.ai.desc" />} />
      <div className="mt-8 space-y-6 text-slate-600 leading-relaxed">
        <section><h2 className="text-xl font-bold text-navy"><T k="legal.ai.s1" /></h2><p className="mt-2"><T k="legal.ai.s1p" /></p></section>
        <section><h2 className="text-xl font-bold text-navy"><T k="legal.ai.s2" /></h2><p className="mt-2"><T k="legal.ai.s2p" /></p></section>
        <section><h2 className="text-xl font-bold text-navy"><T k="legal.ai.s3" /></h2><p className="mt-2"><T k="legal.ai.s3p" /></p></section>
        <section><h2 className="text-xl font-bold text-navy"><T k="legal.ai.s4" /></h2><p className="mt-2"><T k="legal.ai.s4p" /></p></section>
        <section><h2 className="text-xl font-bold text-navy"><T k="legal.ai.s5" /></h2><p className="mt-2"><T k="legal.ai.s5p" /></p></section>
      </div>
    </section>
  );
}
