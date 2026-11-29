import type { Metadata } from "next";
import SectionHeading from "@/components/SectionHeading";
import ProductCard from "@/components/ProductCard";
import CtaSection from "@/components/CtaSection";

export const metadata: Metadata = { title: "Features", description: "Features of Team IT Creator Studio: AI Motion Video Studio, Windows AI Image Upscaler, Stock Metadata Generator with IP Risk Checker, and Illustrator Script Library.", openGraph: { title: "Features | Team IT Creator Studio", description: "All four studio products at a glance." } };

const FEATURES = [
  { t: "Motion video previews", d: "See motion styles before you commit to a video workflow." },
  { t: "Desktop image upscaling", d: "Upscale on Windows, on your own PC — no upload needed in the planned app." },
  { t: "Four-marketplace metadata", d: "Titles, descriptions and keywords shaped for Adobe Stock, Shutterstock, Freepik and Dreamstime." },
  { t: "IP Risk Checker warnings", d: "GREEN, YELLOW and RED warnings for Adobe Stock drafts — a warning aid, never a guarantee." },
  { t: "Illustrator scripts, copy-ready", d: "View the code, copy it or download the .jsx file, and run it in your own Illustrator." },
  { t: "Light and mobile-first", d: "Clean pages that load fast and stay usable on phones and low-memory PCs." },
];

export default function FeaturesPage() {
  return (
    <>
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <SectionHeading eyebrow="Features" title="Everything in the Studio" description="Four products, one consistent workflow." />
        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          <ProductCard icon="🎬" title="AI Motion Video Studio" description="Motion video from images and ideas, with guided steps." href="/video-studio" linkLabel="Explore Video Studio" />
          <ProductCard icon="🖼️" title="Windows AI Image Upscaler" description="Separate Windows desktop app for AI upscaling." href="/image-upscaler" linkLabel="Explore Image Upscaler" note="Windows desktop app" />
          <ProductCard icon="🏷️" title="Stock Metadata Generator" description="Metadata for four marketplaces, with IP risk warnings." href="/metadata-generator" linkLabel="Explore Metadata Generator" />
          <ProductCard icon="✒️" title="Illustrator Script Library" description="Code Viewer, Copy Code and Download." href="/vector-scripts" linkLabel="Explore Vector Scripts" note="Download .jsx included" />
        </div>
        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => (<article key={f.t} className="rounded-xl border border-slate-200 bg-white p-6"><h2 className="font-semibold text-navy">{f.t}</h2><p className="mt-2 text-sm text-slate-600">{f.d}</p></article>))}
        </div>
      </section>
      <CtaSection />
    </>
  );
}
