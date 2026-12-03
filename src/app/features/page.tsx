import type { Metadata } from "next";
import SectionHeading from "@/components/SectionHeading";
import ProductCard from "@/components/ProductCard";
import CtaSection from "@/components/CtaSection";

export const metadata: Metadata = { title: "Features", description: "Features of Team IT Creator Studio: Video Studio, Image Upscaler, Metadata Generator with IP Risk Checker, Script Collection, All Stock Tracker, Remove Background, Event Calendar and Prompt Engineering.", alternates: { canonical: "/features" }, openGraph: { url: "/features", type: "website", siteName: "Team IT Creator Studio", title: "Features | Team IT Creator Studio", description: "All eight studio products at a glance: video, upscaler, metadata, scripts, trackers, Remove Background, Event Calendar and Prompt Engineering.", images: [{ url: "/team-it-centre-logo.jpg", width: 4096, height: 4096, alt: "Team IT Creator Studio" }] }, twitter: { card: "summary_large_image", title: "Features | Team IT Creator Studio", description: "All eight studio products at a glance: video, upscaler, metadata, scripts, trackers, Remove Background, Event Calendar and Prompt Engineering.", images: ["/team-it-centre-logo.jpg"] } };

const FEATURES = [
  { t: "Motion video previews", d: "See motion styles before you commit to a video workflow." },
  { t: "Desktop image upscaling", d: "Upscale on Windows, on your own PC — no upload needed in the planned app." },
  { t: "Four-marketplace metadata", d: "Titles, descriptions and keywords shaped for Adobe Stock, Shutterstock, Freepik and Dreamstime." },
  { t: "IP Risk Checker warnings", d: "GREEN, YELLOW and RED warnings for Adobe Stock drafts — a warning aid, never a guarantee." },
  { t: "Illustrator scripts, ZIP download", d: "Download the ZIP, unzip it, and use the .jsx file in your own Illustrator." },
  { t: "All Stock Tracker", d: "Adobe Stock and Shutterstock trackers in one place." },
  { t: "Remove Background, 4x", d: "Remove the background from any image and download the transparent PNG at 4x." },
  { t: "Light and mobile-first", d: "Clean pages that load fast and stay usable on phones and low-memory PCs." },
];

export default function FeaturesPage() {
  return (
    <>
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <SectionHeading eyebrow="Features" title="Everything in the Studio" description="Eight products, one consistent workflow." />
        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          <ProductCard icon="🎬" title="Video Studio" description="Motion video from images and ideas, with guided steps." href="/video-studio" linkLabel="Explore Video Studio" />
          <ProductCard icon="🖼️" title="Image Upscaler" description="Separate Windows desktop app for AI upscaling." href="/image-upscaler" linkLabel="Explore Image Upscaler" note="Windows desktop app" />
          <ProductCard icon="🏷️" title="Metadata Generator" description="Metadata for four marketplaces, with IP risk warnings." href="/metadata-generator" linkLabel="Explore Metadata Generator" />
          <ProductCard icon="✒️" title="Script Collection" description="Download the ZIP, unzip it, and use the .jsx file." href="/vector-scripts" linkLabel="Explore Script Collection" note="Download ZIP included" />
          <ProductCard icon="📊" title="All Stock Tracker" description="Adobe Stock and Shutterstock trackers in one place." href="/all-stock-tracker" linkLabel="Explore All Stock Tracker" />
          <ProductCard icon="✂️" title="Remove Background" description="Remove the background from any image and download the result at 4x." href="/remove-background" linkLabel="Explore Remove Background" note="Paid plans only" />
          <ProductCard icon="📅" title="Event Calendar" description="Master event map for 2026–2030 — plan uploads and copy the best keywords." href="/event-calendar" linkLabel="Explore Event Calendar" />
          <ProductCard icon="✨" title="Prompt Engineering" description="Stock image prompts from the local prompt engine — no API key needed." href="/prompt-engineering" linkLabel="Explore Prompt Engineering" />
        </div>
        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => (<article key={f.t} className="rounded-xl border border-slate-200 bg-white p-6"><h2 className="font-semibold text-navy">{f.t}</h2><p className="mt-2 text-sm text-slate-600">{f.d}</p></article>))}
        </div>
      </section>
      <CtaSection />
    </>
  );
}
