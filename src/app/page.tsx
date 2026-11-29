import type { Metadata } from "next";
import Link from "next/link";
import Hero from "@/components/Hero";
import SectionHeading from "@/components/SectionHeading";
import ProductCard from "@/components/ProductCard";
import PricingCard from "@/components/PricingCard";
import FaqAccordion from "@/components/FaqAccordion";
import CtaSection from "@/components/CtaSection";
import IpRiskBadge from "@/components/IpRiskBadge";
import { FAQS, PRICING_PLANS } from "@/lib/site";

export const metadata: Metadata = {
  title: "Team IT Creator Studio — Video, Image, Metadata & Vector Tools for Creators",
  description: "AI Motion Video Studio, Windows AI Image Upscaler, Stock Metadata Generator with IP Risk Checker, and Adobe Illustrator Script Library — from Team IT Center.",
  openGraph: { title: "Team IT Creator Studio", description: "Creator tools for stock contributors and designers." },
};

const HOW_IT_WORKS = [
  { n: "1", t: "Pick a product", d: "Choose Video Studio, Image Upscaler, Metadata Generator or Vector Scripts." },
  { n: "2", t: "Create and review", d: "Prepare your work, check metadata and the IP risk warning, and review every suggestion." },
  { n: "3", t: "Submit with confidence", d: "Use the reviewed titles, keywords and scripts in your own workflow — you stay in control." },
];

export default function HomePage() {
  return (
    <>
      <Hero
        title="Create faster. Submit smarter."
        subtitle="Team IT Creator Studio brings video, image upscaling, stock metadata and Illustrator scripts together for creators and stock contributors — from Team IT Center."
        primaryHref="/pricing" primaryLabel="See Pricing" secondaryHref="/features" secondaryLabel="Explore Features"
      />

      {/* Product Overview */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8" aria-labelledby="products-title">
        <SectionHeading eyebrow="Products" title="One studio, four creator tools" description="Everything a stock contributor needs, in one place." />
        <div id="products-title" className="sr-only">Product overview</div>
        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          <ProductCard icon="🎬" title="AI Motion Video Studio" description="Turn still images and ideas into motion videos for stock and social — with a clear, guided workflow." href="/video-studio" linkLabel="Explore Video Studio" />
          <ProductCard icon="🖼️" title="Windows AI Image Upscaler" description="A separate Windows desktop application that upscales images with AI. Desktop only — not a web or vector tool." href="/image-upscaler" linkLabel="Explore Image Upscaler" note="Windows desktop app · download in a later phase" />
          <ProductCard icon="🏷️" title="Stock Metadata Generator" description="Titles, descriptions and keywords for Adobe Stock, Shutterstock, Freepik and Dreamstime — with an IP Risk Checker warning." href="/metadata-generator" linkLabel="Explore Metadata Generator" />
          <ProductCard icon="✒️" title="Adobe Illustrator Script Library" description="Ready-to-review Illustrator scripts with a description, Code Viewer, Copy Code and Download. Save the .jsx file on your computer and run it in your own Illustrator." href="/vector-scripts" linkLabel="Explore Vector Scripts" note="Code Viewer + Copy Code + Download" />
        </div>
      </section>

      {/* Video Studio Overview */}
      <section className="bg-white" aria-labelledby="video-title">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:px-8">
          <div>
            <SectionHeading align="left" eyebrow="Video" title="AI Motion Video Studio" description="Motion video, made approachable. Start from an image or a short prompt, preview the motion style, and export for your stock portfolio." />
            <ul className="mt-6 space-y-2 text-sm text-slate-600"><li>✓ Motion styles for stock video</li><li>✓ Guided, beginner-friendly steps</li><li>✓ Preview before you commit</li></ul>
            <Link href="/video-studio" className="mt-6 inline-block rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white">Learn more about Video Studio →</Link>
          </div>
          <div className="rounded-xl border border-slate-200 bg-bg p-6" role="img" aria-label="Preview of the AI Motion Video Studio tool">
            <p className="rounded-md bg-cyan/10 px-3 py-2 text-xs font-medium text-navy">Working tool — make a motion video from your image</p>
            <div className="mt-4 flex h-48 items-center justify-center rounded-lg bg-navy text-5xl text-white" aria-hidden="true">▶</div>
            <p className="mt-3 text-sm text-slate-600">Upload an image, pick a motion style, preview it and export a real video file — in your browser.</p>
          </div>
        </div>
      </section>

      {/* Image Upscaler Overview */}
      <section aria-labelledby="image-title">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:px-8">
          <div className="order-2 rounded-xl border border-slate-200 bg-white p-6 lg:order-1" role="img" aria-label="Preview of the Image Upscaler tool">
            <p className="rounded-md bg-cyan/10 px-3 py-2 text-xs font-medium text-navy">Working tool — upscale an image in your browser</p>
            <div className="mt-4 grid grid-cols-2 gap-3"><div className="flex h-40 items-center justify-center rounded-lg bg-slate-100 text-sm text-slate-500">Before · 800 × 600</div><div className="flex h-40 items-center justify-center rounded-lg bg-navy text-sm text-white">After · upscaled</div></div>
            <p className="mt-3 text-sm text-slate-600">Try 2×, 3× or 4× with a before / after preview — and download the PNG. This is not a vector tool.</p>
          </div>
          <div className="order-1 lg:order-2">
            <SectionHeading align="left" eyebrow="Image" title="Windows Desktop AI Image Upscaler" description="A separate downloadable Windows desktop application — not a web tool, not a vector tool. Upscale images on your own computer." />
            <ul className="mt-6 space-y-2 text-sm text-slate-600"><li>✓ Runs on Windows, on your PC</li><li>✓ AI upscaling for stock-ready images</li><li>✓ Batch-friendly workflow (planned)</li></ul>
            <Link href="/image-upscaler" className="mt-6 inline-block rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white">Learn more about Image Upscaler →</Link>
          </div>
        </div>
      </section>

      {/* Metadata Generator Overview */}
      <section className="bg-white" aria-labelledby="meta-title">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:px-8">
          <div>
            <SectionHeading align="left" eyebrow="Metadata" title="Stock Metadata Generator" description="Titles, descriptions and keywords tuned for Adobe Stock, Shutterstock, Freepik and Dreamstime — plus an IP Risk Checker warning for Adobe Stock." />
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

      {/* Vector Script Library Overview */}
      <section aria-labelledby="vector-title">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <SectionHeading eyebrow="Vector" title="Adobe Illustrator Script Library" description="Useful Illustrator scripts, each with a description. Copy the code, or download the .jsx file and save it on your computer." />
          <div className="mt-8 rounded-xl border border-slate-200 bg-slate p-5 font-mono text-sm text-white">
            <p className="text-white/70">// Example — Illustrator script preview</p>
            <p>var doc = app.activeDocument;</p>
            <p>var sel = doc.selection;</p>
            <p>alert(&quot;Selected: &quot; + sel.length + &quot; objects&quot;);</p>
          </div>
          <Link href="/vector-scripts" className="mt-6 inline-block rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white">Browse the Script Library →</Link>
        </div>
      </section>

      {/* Benefits */}
      <section className="bg-white" aria-labelledby="benefits-title">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <SectionHeading eyebrow="Benefits" title="Why creators choose the Studio" />
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { t: "Built for stock", d: "Every product is shaped around stock contributor workflows." },
              { t: "Clear warnings", d: "The IP Risk Checker flags concerns early — never as a guarantee." },
              { t: "Simple and fast", d: "Clean, mobile-first pages that stay light on an 8 GB PC." },
              { t: "From Team IT Center", d: "Made by a training centre that teaches creators every day." },
            ].map((b) => (
              <article key={b.t} className="rounded-xl border border-slate-200 bg-bg p-6"><h3 className="font-semibold text-navy">{b.t}</h3><p className="mt-2 text-sm text-slate-600">{b.d}</p></article>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section aria-labelledby="how-title">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <SectionHeading eyebrow="How it works" title="Three simple steps" />
          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {HOW_IT_WORKS.map((s) => (
              <article key={s.n} className="rounded-xl border border-slate-200 bg-white p-6"><span className="flex h-10 w-10 items-center justify-center rounded-full bg-cyan text-lg font-bold text-white">{s.n}</span><h3 className="mt-4 font-semibold text-navy">{s.t}</h3><p className="mt-2 text-sm text-slate-600">{s.d}</p></article>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section className="bg-white" aria-labelledby="pricing-title">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <SectionHeading eyebrow="Pricing" title="Simple, proposed plans" description="Proposed / provisional pricing in BDT. Payment and sign-up open in a later phase." />
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {PRICING_PLANS.map((p) => <PricingCard key={p.name} plan={p} />)}
          </div>
          <p className="mt-6 text-center text-sm"><Link href="/pricing" className="font-semibold text-cyan-dark hover:underline">See full pricing details →</Link></p>
        </div>
      </section>

      {/* FAQ */}
      <section aria-labelledby="faq-title">
        <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6 lg:px-8">
          <SectionHeading eyebrow="FAQ" title="Frequently asked questions" />
          <div className="mt-8"><FaqAccordion items={FAQS.slice(0, 5)} /></div>
          <p className="mt-6 text-center text-sm"><Link href="/faq" className="font-semibold text-cyan-dark hover:underline">See all FAQs →</Link></p>
        </div>
      </section>

      <CtaSection />
    </>
  );
}
