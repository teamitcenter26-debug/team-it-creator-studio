import type { Metadata } from "next";
import { safeJsonLd } from "@/lib/jsonLd";
import Link from "next/link";
import Hero from "@/components/Hero";
import MotionDemoLazy from "@/components/MotionDemoLazy";
import UpscalerDemo from "@/components/UpscalerDemo";
import SectionHeading from "@/components/SectionHeading";
import PricingWithStudentCode from "@/components/PricingWithStudentCode";
import FaqAccordion from "@/components/FaqAccordion";
import CtaSection from "@/components/CtaSection";
import IpRiskBadge from "@/components/IpRiskBadge";
import { PricingOnly } from "@/components/PricingGate";
import { T } from "@/lib/language";
import { FAQS, SITE_URL } from "@/lib/site";
import { StudioGate, StudioOnly } from "@/components/StudioGate";
import { StudioAdRails } from "@/components/StudioAds";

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
  title: { absolute: "Team IT Creator Studio — Video, Image, Metadata & Vector Tools for Creators" },
  description: "Team IT Creator Studio — a product of Team IT Center. Video Studio, Image Upscaler, Metadata Generator, IP Risk Checker, Script Collection and Metadata Remover.",
  keywords: ["Team IT Creator Studio", "টিম আইটি ক্রিয়েটর স্টুডিও", "Team IT Center", "টিম আইটি সেন্টার", "video studio", "image upscaler", "metadata generator", "IP risk checker", "script collection", "metadata remover", "prompt engineering", "event calendar", "creator blog", "Adobe Stock", "Shutterstock", "Dreamstime", "creator tools Bangladesh",
  // Hidden-keyword SEO (owner, voice call 2026-12-10 ~20:47 — "গুপন SEO"):
  // his article's SEO tags relevant to the Studio tools hub. Meta only.
  "Team IT Center Bangladesh", "Graphic Design Training", "AI Tools", "Digital Skills Bangladesh", "Stock Contributor", "AI Image Upscaler", "Freelancing Bangladesh"],
  alternates: { canonical: "/creator-studio" },
  openGraph: { url: "/creator-studio", type: "website", siteName: "Team IT Creator Studio", title: "Team IT Creator Studio — A product of Team IT Center", description: "Video Studio, Image Upscaler, Metadata Generator with CSV export, IP Risk Checker, Script Collection, Metadata Remover, Event Calendar and Prompt Engineering — creator tools for stock contributors and designers.", images: [{ url: "/og-image.jpg", width: 1200, height: 630, alt: "Team IT Creator Studio" }] },
  twitter: { card: "summary_large_image", title: "Team IT Creator Studio — A product of Team IT Center", description: "Video Studio, Image Upscaler, Metadata Generator with CSV export, IP Risk Checker, Script Collection, Metadata Remover, Event Calendar and Prompt Engineering — creator tools for stock contributors and designers.", images: ["/og-image.jpg"] },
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
  description: "Team IT Creator Studio is a product of Team IT Center — creator tools for stock contributors and designers: Video Studio, Image Upscaler, Metadata Generator, Script Collection, Metadata Remover, IP Risk Checker, Prompt Engineering, Event Calendar and Creator Blog.",
  // Hidden-keyword SEO (owner, 2026-12-10 ~20:47): his article's SEO tags
  // relevant to the Studio, as the schema.org keywords field. Meta only.
  keywords: "Team IT Center Bangladesh, AI Tools, AI Image Upscaler, Metadata Generator, Stock Contributor, Freelancing Bangladesh, Digital Skills Bangladesh, Graphic Design Training, Team IT Creator Studio",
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
      <StudioAdRails>
      <Hero
        title={<T k="home.heroTitle" />}
        subtitle={<T k="home.heroSubtitle" />}
        primaryHref="/pricing" primaryLabel={<T k="home.heroPrimary" />} secondaryHref="/features" secondaryLabel={<T k="home.heroSecondary" />}
      />

      {/* Video Studio Overview (the "One studio, seven creator tools" product-cards
          section that used to sit here was removed 2026-11-29 — it duplicated
          the /features page, so the homepage now starts with the tool overviews) */}
      {/* Per-section switch (owner, 2026-12-12): hidden section = no overview block. */}
      <StudioOnly section="video-studio">
      <section className="bg-white" aria-labelledby="video-title">
        <div className="mx-auto grid max-w-[1600px] gap-8 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:px-8">
          <div>
            <SectionHeading align="left" eyebrow={<T k="home.slideVideoEyebrow" />} title="Video Studio" description={<T k="home.videoDesc" />} />
            <ul className="mt-6 space-y-2 text-sm text-slate-600"><li>✓ <T k="home.videoBullet1" /></li><li>✓ <T k="home.videoBullet2" /></li><li>✓ <T k="home.videoBullet3" /></li></ul>
            <Link href="/video-studio" className="mt-6 inline-block rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white"><T k="home.videoLearnMore" /></Link>
          </div>
          <div className="rounded-xl border border-slate-200 bg-bg p-6" aria-label="Preview of the Video Studio tool">
            <p className="rounded-md bg-cyan/10 px-3 py-2 text-xs font-medium text-navy"><T k="home.videoWorkingTool" /></p>
            <MotionDemoLazy />
            <p className="mt-3 text-sm text-slate-600"><T k="home.videoMotionCaption" /></p>
          </div>
        </div>
      </section>
      </StudioOnly>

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
      <StudioOnly section="image-upscaler">
      <section aria-labelledby="image-title">
        <div className="mx-auto grid max-w-[1600px] gap-8 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:px-8">
          <div className="order-2 rounded-xl border border-slate-200 bg-white p-6 lg:order-1" role="img" aria-label="Preview of the Image Upscaler tool">
            <p className="rounded-md bg-cyan/10 px-3 py-2 text-xs font-medium text-navy"><T k="home.upscaleWorkingTool" /></p>
            <UpscalerDemo />
            <p className="mt-3 text-sm text-slate-600"><T k="home.upscaleTryCaption" /></p>
          </div>
          <div className="order-1 lg:order-2">
            <SectionHeading align="left" eyebrow={<T k="home.slideImageEyebrow" />} title="Image Upscaler" description={<T k="home.upscaleDesc" />} />
            <ul className="mt-6 space-y-2 text-sm text-slate-600"><li>✓ <T k="home.upscaleBullet1" /></li><li>✓ <T k="home.upscaleBullet2" /></li><li>✓ <T k="home.upscaleBullet3" /></li></ul>
            <Link href="/image-upscaler" className="mt-6 inline-block rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white"><T k="home.upscaleLearnMore" /></Link>
          </div>
        </div>
      </section>
      </StudioOnly>

      {/* Metadata Generator Overview */}
      {/* Per-section switch (owner, 2026-12-12): hidden section = no overview block. */}
      <StudioOnly section="metadata-generator">
      <section className="bg-white" aria-labelledby="meta-title">
        <div className="mx-auto grid max-w-[1600px] gap-8 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:px-8">
          <div>
            <SectionHeading align="left" eyebrow={<T k="home.slideMetaEyebrow" />} title="Metadata Generator" description={<T k="home.metaDesc" />} />
            <p className="mt-4 text-sm text-slate-600"><strong><T k="home.metaAiStrong" /></strong>{" "}<T k="home.metaAiRest" /></p>
            <Link href="/metadata-generator" className="mt-6 inline-block rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white"><T k="home.metaLearnMore" /></Link>
          </div>
          <div className="space-y-3">
            <p className="rounded-md bg-cyan/10 px-3 py-2 text-xs font-medium text-navy"><T k="home.metaWorkingTool" /></p>
            <IpRiskBadge level="green" />
            <IpRiskBadge level="yellow" />
            <IpRiskBadge level="red" />
          </div>
        </div>
      </section>
      </StudioOnly>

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
      <StudioOnly section="event-calendar">
      <section className="bg-white" aria-labelledby="calendar-title">
        <div className="mx-auto grid max-w-[1600px] gap-8 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:px-8">
          <div>
            <SectionHeading align="left" eyebrow={<T k="home.slideCalendarEyebrow" />} title="Event Calendar" description={<T k="home.calendarDesc" />} />
            <ul className="mt-6 space-y-2 text-sm text-slate-600"><li>✓ <T k="home.calendarBullet1" /></li><li>✓ <T k="home.calendarBullet2" /></li><li>✓ <T k="home.calendarBullet3" /></li></ul>
            <Link href="/event-calendar" className="mt-6 inline-block rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white"><T k="home.calendarLearnMore" /></Link>
          </div>
          <div className="rounded-xl border border-slate-200 bg-bg p-6" aria-label="Preview of the Event Calendar tool">
            <p className="rounded-md bg-cyan/10 px-3 py-2 text-xs font-medium text-navy"><T k="home.calendarWorkingTool" /></p>
            <p className="mt-4 text-sm text-slate-600"><strong className="text-navy"><T k="home.calendarStats" /></strong></p>
            <p className="mt-2 text-sm text-slate-600"><T k="home.calendarPick" /></p>
          </div>
        </div>
      </section>
      </StudioOnly>

      {/* Prompt Engineering Overview */}
      {/* Per-section switch (owner, 2026-12-12): hidden section = no overview block. */}
      <StudioOnly section="prompt-engineering">
      <section aria-labelledby="prompts-title">
        <div className="mx-auto grid max-w-[1600px] gap-8 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:px-8">
          <div className="order-2 rounded-xl border border-slate-200 bg-white p-6 lg:order-1" aria-label="Preview of the Prompt Engineering tool">
            <p className="rounded-md bg-cyan/10 px-3 py-2 text-xs font-medium text-navy"><T k="home.promptsWorkingTool" /></p>
            <p className="mt-4 text-sm text-slate-600"><strong className="text-navy"><T k="home.promptsStats" /></strong></p>
            <p className="mt-2 text-sm text-slate-600"><T k="home.promptsPick" /></p>
          </div>
          <div className="order-1 lg:order-2">
            <SectionHeading align="left" eyebrow={<T k="home.slidePromptsEyebrow" />} title="Prompt Engineering" description={<T k="home.promptsDesc" />} />
            <ul className="mt-6 space-y-2 text-sm text-slate-600"><li>✓ <T k="home.promptsBullet1" /></li><li>✓ <T k="home.promptsBullet2" /></li><li>✓ <T k="home.promptsBullet3" /></li></ul>
            <Link href="/prompt-engineering" className="mt-6 inline-block rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white"><T k="home.promptsLearnMore" /></Link>
          </div>
        </div>
      </section>
      </StudioOnly>

      {/* Free Design Download (owner, voice call 2026-12-12 ~16:45-16:54):
          the design library — hub entry beside the other sections;
          its main-menu link sits next to Creator Blog. */}
      <StudioOnly section="free-design-download">
      <section aria-labelledby="designs-title">
        <div className="mx-auto grid max-w-[1600px] gap-8 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:px-8">
          <div className="order-2 overflow-hidden rounded-xl border border-slate-200 bg-white lg:order-1">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/designs/previews/merry-christmas-santa-claus-village-poster.webp" alt="Free Design Download" className="aspect-[4/3] w-full object-cover object-top" />
          </div>
          <div className="order-1 lg:order-2">
            <SectionHeading align="left" eyebrow={<T k="designs.eyebrow" />} title={<T k="designs.title" />} description={<T k="designs.desc" />} />
            <Link href="/free-design-downloads" className="mt-6 inline-block rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white"><T k="designs.viewDesign" /></Link>
          </div>
        </div>
      </section>
      </StudioOnly>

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
          </StudioAdRails>
    </>
    </StudioGate>
  );
}
