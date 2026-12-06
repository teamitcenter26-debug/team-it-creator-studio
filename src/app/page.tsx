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
import { FAQS } from "@/lib/site";

export const metadata: Metadata = {
  title: { absolute: "Video, Image, Metadata & Vector Tools for Creators | Team IT Creator Studio" },
  description: "Video Studio, Image Upscaler, Metadata Generator with CSV export and IP Risk Checker, Script Collection, Metadata Remover, Event Calendar and Prompt Engineering — from Team IT Center.",
  alternates: { canonical: "/" },
  openGraph: { url: "/", type: "website", siteName: "Team IT Creator Studio", title: "Team IT Creator Studio", description: "Creator tools for stock contributors and designers." },
};

const HOW_IT_WORKS = [
  { n: "1", t: "Pick a product", d: "Choose Video Studio, Image Upscaler, Metadata Generator, Script Collection, Metadata Remover, Event Calendar or Prompt Engineering." },
  { n: "2", t: "Create and review", d: "Prepare your work, check metadata and the IP risk warning, and review every suggestion." },
  { n: "3", t: "Submit with confidence", d: "Use the reviewed titles, keywords and scripts in your own workflow — you stay in control." },
];

export default function HomePage() {
  return (
    <>
      <Hero
        title="Create faster. Submit smarter."
        subtitle="Team IT Creator Studio brings video, image upscaling, stock metadata and Vector and Photoshop scripts together for creators and stock contributors — from Team IT Center."
        primaryHref="/pricing" primaryLabel="See Pricing" secondaryHref="/features" secondaryLabel="Explore Features"
      />

      {/* Video Studio Overview (the "One studio, seven creator tools" product-cards
          section that used to sit here was removed 2026-11-29 — it duplicated
          the /features page, so the homepage now starts with the tool overviews) */}
      <section className="bg-white" aria-labelledby="video-title">
        <div className="mx-auto grid max-w-[1600px] gap-8 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:px-8">
          <div>
            <SectionHeading align="left" eyebrow="Video" title="Video Studio" description="Motion video, made approachable. Start from an image or a short prompt, preview the motion style, and export for your stock portfolio." />
            <ul className="mt-6 space-y-2 text-sm text-slate-600"><li>✓ Motion styles for stock video</li><li>✓ Guided, beginner-friendly steps</li><li>✓ Preview before you commit</li></ul>
            <Link href="/video-studio" className="mt-6 inline-block rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white">Learn more about Video Studio →</Link>
          </div>
          <div className="rounded-xl border border-slate-200 bg-bg p-6" aria-label="Preview of the Video Studio tool">
            <p className="rounded-md bg-cyan/10 px-3 py-2 text-xs font-medium text-navy">Working tool — make a motion video from your image</p>
            <MotionDemoLazy />
            <p className="mt-3 text-sm text-slate-600">Motion demo — made with Video Studio. Upload an image, pick a motion style, preview it and export a real video file — in your browser.</p>
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section className="bg-white" aria-labelledby="pricing-title">
        <div className="mx-auto max-w-[1600px] px-4 py-16 sm:px-6 lg:px-8">
          <SectionHeading eyebrow="Pricing" title="Simple plans" description="Pricing in Bangladeshi Taka (BDT). Payment and sign-up are open." />
          <PricingWithStudentCode />
          <p className="mt-6 text-center text-sm"><Link href="/pricing" className="font-semibold text-cyan-dark hover:underline">See full pricing details →</Link></p>
        </div>
      </section>

      {/* Paid Classes (owner, 2026-12-06) — video classes from
          Team IT Center. Every class stays locked until the owner
          approves that student's bKash payment. */}
      <section aria-labelledby="paid-classes-title">
        <div className="mx-auto max-w-[1600px] px-4 py-16 sm:px-6 lg:px-8">
          <SectionHeading eyebrow="Paid Classes" title="Learn with video classes" description="Video classes from Team IT Center — pay with bKash, and watch online from home once your payment is approved." />
          <div className="mt-10">
            <PaidClassList />
          </div>
          <p className="mt-6 text-center text-sm"><Link href="/paid-classes" className="font-semibold text-cyan-dark hover:underline">See all paid classes →</Link></p>
        </div>
      </section>

      {/* Image Upscaler Overview */}
      <section aria-labelledby="image-title">
        <div className="mx-auto grid max-w-[1600px] gap-8 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:px-8">
          <div className="order-2 rounded-xl border border-slate-200 bg-white p-6 lg:order-1" role="img" aria-label="Preview of the Image Upscaler tool">
            <p className="rounded-md bg-cyan/10 px-3 py-2 text-xs font-medium text-navy">Working tool — upscale an image in your browser</p>
            <UpscalerDemo />
            <p className="mt-3 text-sm text-slate-600">Try 2×, 3× or 4× with a before / after preview — and download the PNG. This is not a vector tool.</p>
          </div>
          <div className="order-1 lg:order-2">
            <SectionHeading align="left" eyebrow="Image" title="Image Upscaler" description="A separate downloadable Windows desktop application — not a web tool, not a vector tool. Upscale images on your own computer." />
            <ul className="mt-6 space-y-2 text-sm text-slate-600"><li>✓ Runs on Windows, on your PC</li><li>✓ AI upscaling for stock-ready images</li><li>✓ Batch-friendly workflow (planned)</li></ul>
            <Link href="/image-upscaler" className="mt-6 inline-block rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white">Learn more about Image Upscaler →</Link>
          </div>
        </div>
      </section>

      {/* Metadata Generator Overview */}
      <section className="bg-white" aria-labelledby="meta-title">
        <div className="mx-auto grid max-w-[1600px] gap-8 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:px-8">
          <div>
            <SectionHeading align="left" eyebrow="Metadata" title="Metadata Generator" description="Titles, descriptions and keywords tuned for Adobe Stock, Shutterstock, Freepik and Dreamstime — plus an IP Risk Checker warning for Adobe Stock." />
            <p className="mt-4 text-sm text-slate-600"><strong>AI disclaimer:</strong> generated metadata is a suggestion only. It never guarantees IP clearance or stock acceptance — you must review every file before submitting.</p>
            <Link href="/metadata-generator" className="mt-6 inline-block rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white">Learn more about Metadata Generator →</Link>
          </div>
          <div className="space-y-3">
            <p className="rounded-md bg-cyan/10 px-3 py-2 text-xs font-medium text-navy">Working tool — generate metadata and check IP risk</p>
            <IpRiskBadge level="green" />
            <IpRiskBadge level="yellow" />
            <IpRiskBadge level="red" />
          </div>
        </div>
      </section>

      {/* Script Collection Overview */}
      <section aria-labelledby="vector-title">
        <div className="mx-auto max-w-[1600px] px-4 py-16 sm:px-6 lg:px-8">
          <SectionHeading eyebrow="Scripts" title="Script Collection" description="Useful Vector and Photoshop scripts, each with a description. Download the ZIP, unzip it, and use the .jsx file on your computer." />
          <Link href="/vector-scripts" className="mt-6 inline-block rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white">Browse the Script Collection →</Link>
        </div>
      </section>

      {/* Metadata Remover Overview */}
      <section aria-labelledby="remove-bg-title">
        <div className="mx-auto max-w-[1600px] px-4 py-16 sm:px-6 lg:px-8">
          <SectionHeading eyebrow="Metadata Remover" title="Metadata Remover" description="Inspect and clean private image metadata — GPS, camera and device details removed, original quality kept. Works entirely in your browser. Paid plans only." />
          <Link href="/metadata-remover" className="mt-6 inline-block rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white">Learn more about Metadata Remover →</Link>
        </div>
      </section>

      {/* Event Calendar Overview */}
      <section className="bg-white" aria-labelledby="calendar-title">
        <div className="mx-auto grid max-w-[1600px] gap-8 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:px-8">
          <div>
            <SectionHeading align="left" eyebrow="Calendar" title="Event Calendar" description="A 2026–2030 master event map for stock contributors — plan uploads, spot major commercial peaks, and copy the best keyword stack for every event." />
            <ul className="mt-6 space-y-2 text-sm text-slate-600"><li>✓ 2026–2030 master events with commercial scores</li><li>✓ Filter by region, audience and category</li><li>✓ Copy keywords and download CSV / Word</li></ul>
            <Link href="/event-calendar" className="mt-6 inline-block rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white">Learn more about Event Calendar →</Link>
          </div>
          <div className="rounded-xl border border-slate-200 bg-bg p-6" aria-label="Preview of the Event Calendar tool">
            <p className="rounded-md bg-cyan/10 px-3 py-2 text-xs font-medium text-navy">Working tool — plan seasonal stock uploads</p>
            <p className="mt-4 text-sm text-slate-600"><strong className="text-navy">2026 — 58 events · Average score 84.</strong></p>
            <p className="mt-2 text-sm text-slate-600">Pick a year from 2026 to 2030, filter by region, audience and category, and copy the keyword stack for the event you want to shoot.</p>
          </div>
        </div>
      </section>

      {/* Prompt Engineering Overview */}
      <section aria-labelledby="prompts-title">
        <div className="mx-auto grid max-w-[1600px] gap-8 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:px-8">
          <div className="order-2 rounded-xl border border-slate-200 bg-white p-6 lg:order-1" aria-label="Preview of the Prompt Engineering tool">
            <p className="rounded-md bg-cyan/10 px-3 py-2 text-xs font-medium text-navy">Working tool — generate stock image prompts</p>
            <p className="mt-4 text-sm text-slate-600"><strong className="text-navy">Category Business · Type Photo · 6 prompts.</strong></p>
            <p className="mt-2 text-sm text-slate-600">Pick a category and type, set style, lighting and camera angle, then generate ready-to-use prompts — export CSV or TXT, no API key needed.</p>
          </div>
          <div className="order-1 lg:order-2">
            <SectionHeading align="left" eyebrow="Prompts" title="Prompt Engineering" description="Generate stock image prompts with the local prompt engine: pick a category and type, set style, lighting and camera angle, and generate ready-to-use prompts. No API key needed." />
            <ul className="mt-6 space-y-2 text-sm text-slate-600"><li>✓ 19 categories, 7 types and full style controls</li><li>✓ 6 prompts at a time, ready to copy</li><li>✓ Export CSV or TXT — no API key needed</li></ul>
            <Link href="/prompt-engineering" className="mt-6 inline-block rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white">Learn more about Prompt Engineering →</Link>
          </div>
        </div>
      </section>

      {/* Benefits */}
      <section className="bg-white" aria-labelledby="benefits-title">
        <div className="mx-auto max-w-[1600px] px-4 py-16 sm:px-6 lg:px-8">
          <SectionHeading eyebrow="Benefits" title="Why creators choose the Studio" />
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { t: "Built for stock", d: "Every product is shaped around stock contributor workflows." },
              { t: "Clear warnings", d: "The IP Risk Checker flags concerns early — never as a guarantee." },
              { t: "Simple and fast", d: "Clean, mobile-first pages that stay light on an 8 GB PC." },
              { t: "From Team IT Center", d: "Made by a training center that teaches creators every day." },
            ].map((b) => (
              <article key={b.t} className="rounded-xl border border-slate-200 bg-bg p-6"><h3 className="font-semibold text-navy">{b.t}</h3><p className="mt-2 text-sm text-slate-600">{b.d}</p></article>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section aria-labelledby="how-title">
        <div className="mx-auto max-w-[1600px] px-4 py-16 sm:px-6 lg:px-8">
          <SectionHeading eyebrow="How it works" title="Three simple steps" />
          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {HOW_IT_WORKS.map((s) => (
              <article key={s.n} className="rounded-xl border border-slate-200 bg-white p-6"><span className="flex h-10 w-10 items-center justify-center rounded-full bg-cyan text-lg font-bold text-white">{s.n}</span><h3 className="mt-4 font-semibold text-navy">{s.t}</h3><p className="mt-2 text-sm text-slate-600">{s.d}</p></article>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section aria-labelledby="faq-title">
        <div className="mx-auto max-w-5xl px-4 py-16 sm:px-6 lg:px-8">
          <SectionHeading eyebrow="FAQ" title="Frequently asked questions" />
          <div className="mt-8"><FaqAccordion items={FAQS.slice(0, 5)} /></div>
          <p className="mt-6 text-center text-sm"><Link href="/faq" className="font-semibold text-cyan-dark hover:underline">See all FAQs →</Link></p>
        </div>
      </section>

      <CtaSection />
    </>
  );
}
