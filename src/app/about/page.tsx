import type { Metadata } from "next";
import SectionHeading from "@/components/SectionHeading";
import CtaSection from "@/components/CtaSection";
import { T } from "@/lib/language";

export const metadata: Metadata = { title: "About Us", description: "About Team IT Creator Studio — a creator toolkit from Team IT Center, built for stock contributors and designers.", alternates: { canonical: "/about" }, openGraph: { url: "/about", type: "website", siteName: "Team IT Creator Studio", title: "About Us | Team IT Creator Studio", description: "Team IT Creator Studio is a creator toolkit from Team IT Center, built for stock contributors and designers.", images: [{ url: "/team-it-centre-logo.jpg", width: 4096, height: 4096, alt: "Team IT Creator Studio" }] }, twitter: { card: "summary_large_image", title: "About Us | Team IT Creator Studio", description: "Team IT Creator Studio is a creator toolkit from Team IT Center, built for stock contributors and designers.", images: ["/team-it-centre-logo.jpg"] } };

export default function AboutPage() {
  return (
    <>
      <section className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
        <SectionHeading align="left" eyebrow={<T k="about.eyebrow" />} title={<T k="about.title" />} description={<T k="about.desc" />} />
        <div className="mt-8 space-y-4 text-slate-600 leading-relaxed">
          <p><T k="about.p1" /></p>
          <p><T k="about.p2" /></p>
          <h2 className="pt-4 text-2xl font-bold text-navy"><T k="about.believeTitle" /></h2>
          <ul className="list-disc space-y-2 pl-6"><li><T k="about.believe1" /></li><li><T k="about.believe2" /></li><li><T k="about.believe3" /></li></ul>
          <h2 className="pt-4 text-2xl font-bold text-navy"><T k="about.productsTitle" /></h2>
          <p><T k="about.productsList" /></p>
        </div>
      </section>
      <CtaSection />
    </>
  );
}
