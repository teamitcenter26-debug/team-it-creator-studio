import type { Metadata } from "next";
import { safeJsonLd } from "@/lib/jsonLd";
import Link from "next/link";
import Hero from "@/components/Hero";
import SectionHeading from "@/components/SectionHeading";
import PricingWithStudentCode from "@/components/PricingWithStudentCode";
import FaqAccordion from "@/components/FaqAccordion";
import CtaSection from "@/components/CtaSection";
import { PricingOnly } from "@/components/PricingGate";
import { T } from "@/lib/language";
import { FAQS, SITE_URL } from "@/lib/site";
import { StudioGate, StudioOnly } from "@/components/StudioGate";

// Homepage restructure (owner, voice call 2026-12-08 ~19:29): the
// old homepage moved here — the Team IT Creator Studio page. The
// homepage (/) is now the Team IT Center page (admissions + paid
// classes + student counts). Everything below is the old homepage
// content, unchanged: hero (the "A product of Team IT Center" chip
// stays correct here), Video Studio, Simple plans, Image Upscaler,
// Metadata Generator, Script Collection, Metadata Remover, Event
// Calendar, Prompt Engineering, Benefits, How it works, FAQ, CTA.
// The student-counts band and the Paid Classes section did NOT move
// — they stay on / (Centre things).
export const metadata: Metadata = {
  // Brand-name SEO (owner, voice call 2026-12-08 ~20:46): brand name
  // FIRST in the title so this page is the obvious result for a
  // "Team IT Creator Studio" search; product line kept in the OG
  // title. Absolute so the global template does not append anything.
  title: { absolute: "Team IT Creator Studio — Script Collection & Metadata Remover" },
  description: "Team IT Creator Studio — a product of Team IT Center. Script Collection, Metadata Remover and Free Design Download.",
  keywords: ["Team IT Creator Studio", "টিম আইটি ক্রিয়েটর স্টুডিও", "Team IT Center", "টিম আইটি সেন্টার", "script collection", "metadata remover", "free design download", "creator blog", "creator tools Bangladesh", "Team IT Center Bangladesh", "Graphic Design Training", "Digital Skills Bangladesh", "Freelancing Bangladesh"],
  alternates: { canonical: "/creator-studio" },
  openGraph: { url: "/creator-studio", type: "website", siteName: "Team IT Creator Studio", title: "Team IT Creator Studio — A product of Team IT Center", description: "Script Collection, Metadata Remover and Free Design Download — creator tools for stock contributors and designers.", images: [{ url: "/og-image.jpg", width: 1200, height: 630, alt: "Team IT Creator Studio" }] },
  twitter: { card: "summary_large_image", title: "Team IT Creator Studio — A product of Team IT Center", description: "Script Collection, Metadata Remover and Free Design Download — creator tools for stock contributors and designers.", images: ["/og-image.jpg"] },
};

// Brand-name SEO (owner 2026-12-08 ~20:46): Organization structured
// data naming the Studio as a product of Team IT Center. sameAs
// social profiles supplied + confirmed by the owner 2026-12-11.
const studioJsonLd = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: "Team IT Creator Studio",
  url: `${SITE_URL}/creator-studio`,
  logo: `${SITE_URL}/team-it-centre-logo.jpg`,
  description: "Team IT Creator Studio is a product of Team IT Center — creator tools for stock contributors and designers: Script Collection, Metadata Remover, Free Design Download and Creator Blog.",
  // Hidden-keyword SEO (owner, 2026-12-10 ~20:47): his article's SEO tags
  // relevant to the Studio, as the schema.org keywords field. Meta only.
  keywords: "Team IT Center Bangladesh, Script Collection, Metadata Remover, Stock Contributor, Freelancing Bangladesh, Digital Skills Bangladesh, Graphic Design Training, Team IT Creator Studio",
  parentOrganization: {
    "@type": "EducationalOrganization",
    name: "Team IT Center",
    url: SITE_URL,
    // Social-profile SEO (owner, 2026-12-11 ~15:16): his confirmed
    // Facebook page + YouTube channel.
    sameAs: [
      "https://www.facebook.com/TeamITCenterOfficial",
      "https://www.youtube.com/@teamitcenterofficial",
    ],
  },
};

const HOW_IT_WORKS = [
  { n: "1", tk: "home.howStep1Title", dk: "home.howStep1Desc" },
  { n: "2", tk: "home.howStep2Title", dk: "home.howStep2Desc" },
  { n: "3", tk: "home.howStep3Title", dk: "home.howStep3Desc" },
];

const BENEFITS = [
  { tk: "home.benefit1Title", dk: "home.benefit1Desc" },
  { tk: "home.benefit2Title", dk: "home.benefit2Desc" },
  { tk: "home.benefit3Title", dk: "home.benefit3Desc" },
  { tk: "home.benefit4Title", dk: "home.benefit4Desc" },
];

export default function CreatorStudioPage() {
  return (
    <StudioGate>
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(studioJsonLd) }} />
      <Hero
        title={<T k="home.heroTitle" />}
        subtitle={<T k="home.heroSubtitle" />}
        primaryHref="/pricing" primaryLabel={<T k="home.heroPrimary" />} secondaryHref="/features" secondaryLabel={<T k="home.heroSecondary" />}
      />

      {/* Video Studio Overview (the "One studio, seven creator tools" product-cards
          section that used to sit here was removed 2026-11-29 — it duplicated
          the /features page, so the homepage now starts with the tool overviews) */}
      {/* Per-section switch (owner, 2026-12-12): hidden section = no overview block. */}

      {/* Pricing — hidden while the pricing system is OFF
          (owner, 2026-12-12); the admin toggle brings it back. */}
      <PricingOnly>
      <section className="bg-white" aria-labelledby="pricing-title">
        <div className="mx-auto max-w-[1600px] px-4 py-16 sm:px-6 lg:px-8">
          <SectionHeading eyebrow={<T k="home.pricingEyebrow" />} title={<T k="home.pricingTitle" />} description={<T k="home.pricingDesc" />} />
          <PricingWithStudentCode />
          <p className="mt-6 text-center text-sm"><Link href="/pricing" className="font-semibold text-cyan-dark hover:underline"><T k="home.pricingSeeFull" /></Link></p>
        </div>
      </section>
      </PricingOnly>

      {/* Image Upscaler Overview */}
      {/* Per-section switch (owner, 2026-12-12): hidden section = no overview block. */}

      {/* Metadata Generator Overview */}
      {/* Per-section switch (owner, 2026-12-12): hidden section = no overview block. */}

      {/* Script Collection Overview */}
      {/* Per-section switch (owner, 2026-12-12): hidden section = no overview block. */}
      <StudioOnly section="vector-scripts">
      <section aria-labelledby="vector-title">
        <div className="mx-auto max-w-[1600px] px-4 py-16 sm:px-6 lg:px-8">
          <SectionHeading eyebrow={<T k="home.slideScriptsEyebrow" />} title="Script Collection" description={<T k="home.scriptsDesc" />} />
          <Link href="/vector-scripts" className="mt-6 inline-block rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white"><T k="home.scriptsBrowse" /></Link>
        </div>
      </section>
      </StudioOnly>

      {/* Metadata Remover Overview */}
      {/* Per-section switch (owner, 2026-12-12): hidden section = no overview block. */}
      <StudioOnly section="metadata-remover">
      <section aria-labelledby="remove-bg-title">
        <div className="mx-auto max-w-[1600px] px-4 py-16 sm:px-6 lg:px-8">
          <SectionHeading eyebrow="Metadata Remover" title="Metadata Remover" description={<T k="home.removerDesc" />} />
          <Link href="/metadata-remover" className="mt-6 inline-block rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white"><T k="home.removerLearnMore" /></Link>
        </div>
      </section>
      </StudioOnly>

      {/* Event Calendar Overview */}
      {/* Per-section switch (owner, 2026-12-12): hidden section = no overview block. */}

      {/* Prompt Engineering Overview */}
      {/* Per-section switch (owner, 2026-12-12): hidden section = no overview block. */}

      {/* Benefits */}
      <section className="bg-white" aria-labelledby="benefits-title">
        <div className="mx-auto max-w-[1600px] px-4 py-16 sm:px-6 lg:px-8">
          <SectionHeading eyebrow={<T k="home.benefitsEyebrow" />} title={<T k="home.benefitsTitle" />} />
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {BENEFITS.map((b) => (
              <article key={b.tk} className="rounded-xl border border-slate-200 bg-bg p-6"><h3 className="font-semibold text-navy"><T k={b.tk} /></h3><p className="mt-2 text-sm text-slate-600"><T k={b.dk} /></p></article>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section aria-labelledby="how-title">
        <div className="mx-auto max-w-[1600px] px-4 py-16 sm:px-6 lg:px-8">
          <SectionHeading eyebrow={<T k="home.howEyebrow" />} title={<T k="home.howTitle" />} />
          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {HOW_IT_WORKS.map((s) => (
              <article key={s.n} className="rounded-xl border border-slate-200 bg-white p-6"><span className="flex h-10 w-10 items-center justify-center rounded-full bg-cyan text-lg font-bold text-white">{s.n}</span><h3 className="mt-4 font-semibold text-navy"><T k={s.tk} /></h3><p className="mt-2 text-sm text-slate-600"><T k={s.dk} /></p></article>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section aria-labelledby="faq-title">
        <div className="mx-auto max-w-5xl px-4 py-16 sm:px-6 lg:px-8">
          <SectionHeading eyebrow={<T k="faq.eyebrow" />} title={<T k="faq.title" />} />
          <div className="mt-8"><FaqAccordion items={FAQS.slice(0, 5)} i18nPrefix="faq" /></div>
          <p className="mt-6 text-center text-sm"><Link href="/faq" className="font-semibold text-cyan-dark hover:underline"><T k="home.faqSeeAll" /></Link></p>
        </div>
      </section>

      <CtaSection />
    </>
    </StudioGate>
  );
}
