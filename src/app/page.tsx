import type { Metadata } from "next";
import Link from "next/link";
import Hero from "@/components/Hero";
import MotionDemoLazy from "@/components/MotionDemoLazy";
import UpscalerDemo from "@/components/UpscalerDemo";
import SectionHeading from "@/components/SectionHeading";
import PricingWithStudentCode from "@/components/PricingWithStudentCode";
import PaidClassList from "@/components/PaidClassList";
import FaqAccordion from "@/components/FaqAccordion";
import CtaSection from "@/components/CtaSection";
import IpRiskBadge from "@/components/IpRiskBadge";
import { T } from "@/lib/language";
import { FAQS } from "@/lib/site";
import { getSupabase } from "@/lib/supabase/client";

/** Student counts are read LIVE on every visit (owner, 2026-12-08
 *  ~18:42-18:43): as soon as the owner approves a student in the admin
 *  panel, the homepage must show the new number. A static prerender
 *  would freeze the counts at build time, so this page is dynamic. */
export const dynamic = "force-dynamic";

type StudentCounts = { online: number; offline: number; total: number };

/** Approved students only — public.get_student_counts() returns just
 *  the three numbers (no names, no personal data). Returns null when
 *  Supabase is not configured, the SQL has not run yet, or the call
 *  fails — the section is then hidden and the page never errors. */
async function getStudentCounts(): Promise<StudentCounts | null> {
  try {
    const supabase = getSupabase();
    if (!supabase) return null;
    const { data, error } = await supabase.rpc("get_student_counts");
    if (error || !data) return null;
    const online = Number((data as { online?: unknown }).online);
    const offline = Number((data as { offline?: unknown }).offline);
    if (!Number.isFinite(online) || !Number.isFinite(offline) || online < 0 || offline < 0) return null;
    return { online, offline, total: online + offline };
  } catch {
    return null;
  }
}

export const metadata: Metadata = {
  title: { absolute: "Video, Image, Metadata & Vector Tools for Creators | Team IT Creator Studio" },
  description: "Video Studio, Image Upscaler, Metadata Generator with CSV export and IP Risk Checker, Script Collection, Metadata Remover, Event Calendar and Prompt Engineering — from Team IT Center.",
  alternates: { canonical: "/" },
  openGraph: { url: "/", type: "website", siteName: "Team IT Creator Studio", title: "Team IT Creator Studio", description: "Creator tools for stock contributors and designers." },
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

export default async function HomePage() {
  const counts = await getStudentCounts();
  return (
    <>
      <Hero
        title={<T k="home.heroTitle" />}
        subtitle={<T k="home.heroSubtitle" />}
        primaryHref="/pricing" primaryLabel={<T k="home.heroPrimary" />} secondaryHref="/features" secondaryLabel={<T k="home.heroSecondary" />}
      />

      {/* Student counts (owner, 2026-12-08 ~18:42-18:43) — JUST the
          numbers, approved students only: online, offline and total.
          Hidden until supabase-student-counts.sql runs (getStudentCounts
          returns null), so the page never errors before then. */}
      {counts && (
        <section className="bg-navy" aria-labelledby="students-title">
          <div className="mx-auto max-w-[1600px] px-4 py-12 sm:px-6 lg:px-8">
            <h2 id="students-title" className="text-center text-2xl font-bold text-white sm:text-3xl"><T k="home.studentsTitle" /></h2>
            <p className="mt-2 text-center text-sm text-white/80"><T k="home.studentsDesc" /></p>
            <div className="mx-auto mt-8 grid max-w-3xl gap-4 sm:grid-cols-3">
              <div className="rounded-xl bg-white/10 px-6 py-6 text-center">
                <p className="text-4xl font-extrabold text-white sm:text-5xl">{counts.online}</p>
                <p className="mt-2 text-sm font-medium text-cyan"><T k="home.studentsOnline" /></p>
              </div>
              <div className="rounded-xl bg-white/10 px-6 py-6 text-center">
                <p className="text-4xl font-extrabold text-white sm:text-5xl">{counts.offline}</p>
                <p className="mt-2 text-sm font-medium text-cyan"><T k="home.studentsOffline" /></p>
              </div>
              <div className="rounded-xl bg-cyan px-6 py-6 text-center">
                <p className="text-4xl font-extrabold text-white sm:text-5xl">{counts.total}</p>
                <p className="mt-2 text-sm font-semibold text-white"><T k="home.studentsTotal" /></p>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Video Studio Overview (the "One studio, seven creator tools" product-cards
          section that used to sit here was removed 2026-11-29 — it duplicated
          the /features page, so the homepage now starts with the tool overviews) */}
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

      {/* Pricing */}
      <section className="bg-white" aria-labelledby="pricing-title">
        <div className="mx-auto max-w-[1600px] px-4 py-16 sm:px-6 lg:px-8">
          <SectionHeading eyebrow={<T k="home.pricingEyebrow" />} title={<T k="home.pricingTitle" />} description={<T k="home.pricingDesc" />} />
          <PricingWithStudentCode />
          <p className="mt-6 text-center text-sm"><Link href="/pricing" className="font-semibold text-cyan-dark hover:underline"><T k="home.pricingSeeFull" /></Link></p>
        </div>
      </section>

      {/* Paid Classes (owner, 2026-12-06) — video classes from
          Team IT Center. Every class stays locked until the owner
          approves that student's bKash payment. */}
      <section aria-labelledby="paid-classes-title">
        <div className="mx-auto max-w-[1600px] px-4 py-16 sm:px-6 lg:px-8">
          <SectionHeading eyebrow={<T k="home.classesEyebrow" />} title={<T k="home.classesTitle" />} description={<T k="home.classesDesc" />} />
          <div className="mt-10">
            <PaidClassList />
          </div>
          <p className="mt-6 text-center text-sm"><Link href="/paid-classes" className="font-semibold text-cyan-dark hover:underline"><T k="home.classesSeeAll" /></Link></p>
        </div>
      </section>

      {/* Image Upscaler Overview */}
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

      {/* Metadata Generator Overview */}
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

      {/* Script Collection Overview */}
      <section aria-labelledby="vector-title">
        <div className="mx-auto max-w-[1600px] px-4 py-16 sm:px-6 lg:px-8">
          <SectionHeading eyebrow={<T k="home.slideScriptsEyebrow" />} title="Script Collection" description={<T k="home.scriptsDesc" />} />
          <Link href="/vector-scripts" className="mt-6 inline-block rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white"><T k="home.scriptsBrowse" /></Link>
        </div>
      </section>

      {/* Metadata Remover Overview */}
      <section aria-labelledby="remove-bg-title">
        <div className="mx-auto max-w-[1600px] px-4 py-16 sm:px-6 lg:px-8">
          <SectionHeading eyebrow="Metadata Remover" title="Metadata Remover" description={<T k="home.removerDesc" />} />
          <Link href="/metadata-remover" className="mt-6 inline-block rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white"><T k="home.removerLearnMore" /></Link>
        </div>
      </section>

      {/* Event Calendar Overview */}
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

      {/* Prompt Engineering Overview */}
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
  );
}
