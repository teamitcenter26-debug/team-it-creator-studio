import type { Metadata } from "next";
import { safeJsonLd } from "@/lib/jsonLd";
import SectionHeading from "@/components/SectionHeading";
import PricingWithStudentCode from "@/components/PricingWithStudentCode";
import FaqAccordion from "@/components/FaqAccordion";
import CtaSection from "@/components/CtaSection";
import { PricingGate } from "@/components/PricingGate";
import { StudioGate } from "@/components/StudioGate";
import { T } from "@/lib/language";
import { BKASH_PERSONAL_NUMBER, FREE_PLAN, PRICING_PLANS, SITE_URL } from "@/lib/site";

export const metadata: Metadata = { title: "Pricing", description: "Team IT Creator Studio pricing: Free Plan ৳0, 1 Month BDT 199 and 6 Months BDT 999. Paid plans: pay with bKash Send Money.", alternates: { canonical: "/pricing" }, openGraph: { url: "/pricing", type: "website", siteName: "Team IT Creator Studio", title: "Pricing | Team IT Creator Studio", description: "Free Plan ৳0, 1 Month BDT 199 and 6 Months BDT 999 — pay with bKash Send Money.", images: [{ url: "/og-image.jpg", width: 1200, height: 630, alt: "Team IT Creator Studio" }] }, twitter: { card: "summary_large_image", title: "Pricing | Team IT Creator Studio", description: "Free Plan ৳0, 1 Month BDT 199 and 6 Months BDT 999 — pay with bKash Send Money.", images: ["/og-image.jpg"] } };

// Product/Offer structured data (SEO 2026-12-09): the three plans
// already sold on this page — prices from PRICING_PLANS in lib/site.
const pricingJsonLd = {
  "@context": "https://schema.org",
  "@type": "Product",
  name: "Team IT Creator Studio",
  description: "Creator tools for stock contributors and designers.",
  brand: { "@type": "Organization", name: "Team IT Center" },
  offers: [FREE_PLAN, ...PRICING_PLANS].map((p) => ({
    "@type": "Offer",
    name: p.displayName ?? p.name,
    price: p.priceBdt,
    priceCurrency: "BDT",
    url: `${SITE_URL}/pricing`,
    availability: "https://schema.org/InStock",
  })),
};

const PRICING_FAQS = [
  { q: "Are these prices final?", a: "Prices may change at any time." },
  { q: "I took the Team IT Center Admission & Scholarship Exam — do I get a discount?", a: "Yes. Admission-exam students get 50% off one paid plan with their own student code — the same single-use student code as other Team IT Center students. Enter your code in the student-code box above and the paid-plan prices halve; the discount is applied when you pay. One code works for one paid-plan purchase only. If you do not have a code yet, ask Team IT Center for yours." },
  { q: "Can I pay now?", a: "Yes. Choose a plan and click Buy this plan, send the plan amount via bKash Send Money to our personal bKash number 01778742446, then enter your own bKash number and the Transaction ID. We check the payment and activate your account after approval." },
  { q: "Is there a free plan?", a: "Yes. The Contributor Free Plan is free forever (৳0): 50 successful metadata generations per day, 50 free image upscales per day, 50 image prompts per day, 50 prompt generations per day and Event Calendar access, CSV export. Registration and login are required. Sign up and the Free Plan is active on your account right away — no payment needed. For unlimited use, upgrade to a paid plan." },
  { q: "Which plan is best value?", a: "The 6 Months plan at BDT 999 works out to BDT 167 per month — the lowest monthly cost of the paid plans." },
];

export default async function PricingPage(props: { searchParams?: Promise<{ noplan?: string }> }) {
  const searchParams = await props.searchParams;
  return (
    <StudioGate>
    <PricingGate>
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(pricingJsonLd) }} />
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        {searchParams?.noplan === "1" && (
          <p className="mx-auto mb-8 max-w-3xl rounded-md bg-yellow-50 px-4 py-3 text-sm font-medium text-yellow-800">
            <T k="pricing.noPlan" />
          </p>
        )}
        <SectionHeading eyebrow={<T k="home.pricingEyebrow" />} title={<T k="home.pricingTitle" />} description={<T k="pricing.desc" />} />
        <PricingWithStudentCode />
        <div className="mx-auto mt-12 max-w-3xl rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="text-xl font-bold text-navy"><T k="pricing.howTitle" /></h2>
          <ol className="mt-3 list-decimal space-y-2 pl-6 text-sm text-slate-600">
            <li><T k="pricing.payStep1a" /><strong className="text-navy"><T k="pricing.payStep1b" /></strong><T k="pricing.payStep1c" /></li>
            <li><T k="pricing.payStep2a" /><strong className="text-navy"><T k="pricing.payStep2b" /></strong><T k="pricing.payStep2c" /><strong className="text-navy">{BKASH_PERSONAL_NUMBER}</strong><T k="pricing.payStep2d" /></li>
            <li><T k="pricing.payStep3" /></li>
            <li><T k="pricing.payStep4" /></li>
          </ol>
        </div>
        <div className="mx-auto mt-12 max-w-3xl rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="text-xl font-bold text-navy"><T k="pricing.includesTitle" /></h2>
          <ul className="mt-3 list-disc space-y-2 pl-6 text-sm text-slate-600"><li><T k="pricing.inc1" /></li><li><T k="pricing.inc2" /></li><li><T k="pricing.inc3" /></li><li><T k="pricing.inc4" /></li><li><T k="pricing.inc5" /></li><li><T k="pricing.inc6" /></li><li><T k="pricing.inc7" /></li><li><T k="pricing.inc8" /></li></ul>
          <p className="mt-4 text-sm text-slate-600"><T k="pricing.freeSummary" /></p>
          <p className="mt-4 text-sm text-slate-600"><T k="pricing.refundBefore" /><a className="font-semibold text-cyan-dark hover:underline" href="/refund-policy"><T k="pricing.refundLink" /></a><T k="pricing.refundMiddle" /><a className="font-semibold text-cyan-dark hover:underline" href="/terms"><T k="pricing.termsLink" /></a><T k="pricing.refundAfter" /></p>
        </div>
        <div className="mx-auto mt-10 max-w-3xl">
          <h2 className="text-center text-2xl font-bold text-navy"><T k="pricing.faqTitle" /></h2>
          <div className="mt-6"><FaqAccordion items={PRICING_FAQS} i18nPrefix="pricing.faq" /></div>
        </div>
      </section>
      <CtaSection />
    </>
    </PricingGate>
    </StudioGate>
  );
}
