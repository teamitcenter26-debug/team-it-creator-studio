import type { Metadata } from "next";
import { safeJsonLd } from "@/lib/jsonLd";
import SectionHeading from "@/components/SectionHeading";
import FaqAccordion from "@/components/FaqAccordion";
import CtaSection from "@/components/CtaSection";
import { T } from "@/lib/language";
import { FAQS } from "@/lib/site";

export const metadata: Metadata = { title: "FAQ — Frequently Asked Questions", description: "Frequently asked questions about Team IT Creator Studio: products, pricing, IP Risk Checker, Image Upscaler and Script Collection.", alternates: { canonical: "/faq" }, openGraph: { url: "/faq", type: "website", siteName: "Team IT Creator Studio", title: "FAQ | Team IT Creator Studio", description: "Answers about the Studio's products, pricing, IP Risk Checker, Image Upscaler and Script Collection.", images: [{ url: "/og-image.jpg", width: 1200, height: 630, alt: "Team IT Creator Studio" }] }, twitter: { card: "summary_large_image", title: "FAQ | Team IT Creator Studio", description: "Answers about the Studio's products, pricing, IP Risk Checker, Image Upscaler and Script Collection.", images: ["/og-image.jpg"] } };

// FAQPage structured data (SEO 2026-12-09): the same Q&A already on
// this page, in machine-readable form — no new content.
const faqJsonLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: FAQS.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
};

export default function FaqPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(faqJsonLd) }} />
      <section className="mx-auto max-w-3xl px-4 py-16 sm:px-6 lg:px-8">
        <SectionHeading eyebrow={<T k="faq.eyebrow" />} title={<T k="faq.title" />} description={<T k="faq.desc" />} />
        <div className="mt-10"><FaqAccordion items={FAQS} i18nPrefix="faq" /></div>
      </section>
      <CtaSection />
    </>
  );
}
