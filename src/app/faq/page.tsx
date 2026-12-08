import type { Metadata } from "next";
import SectionHeading from "@/components/SectionHeading";
import FaqAccordion from "@/components/FaqAccordion";
import CtaSection from "@/components/CtaSection";
import { T } from "@/lib/language";
import { FAQS } from "@/lib/site";

export const metadata: Metadata = { title: "FAQ — Frequently Asked Questions", description: "Frequently asked questions about Team IT Creator Studio: products, pricing, IP Risk Checker, Image Upscaler and Script Collection.", alternates: { canonical: "/faq" }, openGraph: { url: "/faq", type: "website", siteName: "Team IT Creator Studio", title: "FAQ | Team IT Creator Studio", description: "Answers about the Studio's products, pricing, IP Risk Checker, Image Upscaler and Script Collection.", images: [{ url: "/team-it-centre-logo.jpg", width: 4096, height: 4096, alt: "Team IT Creator Studio" }] }, twitter: { card: "summary_large_image", title: "FAQ | Team IT Creator Studio", description: "Answers about the Studio's products, pricing, IP Risk Checker, Image Upscaler and Script Collection.", images: ["/team-it-centre-logo.jpg"] } };

export default function FaqPage() {
  return (
    <>
      <section className="mx-auto max-w-3xl px-4 py-16 sm:px-6 lg:px-8">
        <SectionHeading eyebrow={<T k="faq.eyebrow" />} title={<T k="faq.title" />} description={<T k="faq.desc" />} />
        <div className="mt-10"><FaqAccordion items={FAQS} i18nPrefix="faq" /></div>
      </section>
      <CtaSection />
    </>
  );
}
