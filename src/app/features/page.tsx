import type { Metadata } from "next";
import SectionHeading from "@/components/SectionHeading";
import ProductCard from "@/components/ProductCard";
import CtaSection from "@/components/CtaSection";
import { T } from "@/lib/language";
import { StudioGate, StudioOnly } from "@/components/StudioGate";

export const metadata: Metadata = { title: "Features", description: "Features: Video Studio, Image Upscaler, Metadata Generator, Script Collection, Metadata Remover, Event Calendar and Prompt Engineering.", alternates: { canonical: "/features" }, openGraph: { url: "/features", type: "website", siteName: "Team IT Creator Studio", title: "Features | Team IT Creator Studio", description: "All seven studio products at a glance: video, upscaler, metadata, scripts, Metadata Remover, Event Calendar and Prompt Engineering.", images: [{ url: "/og-image.jpg", width: 1200, height: 630, alt: "Team IT Creator Studio" }] }, twitter: { card: "summary_large_image", title: "Features | Team IT Creator Studio", description: "All seven studio products at a glance: video, upscaler, metadata, scripts, Metadata Remover, Event Calendar and Prompt Engineering.", images: ["/og-image.jpg"] } };

const FEATURES = [
  { tk: "features.feat1Title", dk: "features.feat1Desc" },
  { tk: "features.feat2Title", dk: "features.feat2Desc" },
  { tk: "features.feat3Title", dk: "features.feat3Desc" },
  { tk: "features.feat4Title", dk: "features.feat4Desc" },
  { tk: "features.feat5Title", dk: "features.feat5Desc" },
  { tk: "features.feat6Title", dk: "features.feat6Desc" },
  { tk: "features.feat7Title", dk: "features.feat7Desc" },
];

export default function FeaturesPage() {
  return (
    <StudioGate>
    <>
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <SectionHeading eyebrow={<T k="features.eyebrow" />} title={<T k="features.title" />} description={<T k="features.desc" />} />
        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          <StudioOnly section="video-studio"><ProductCard icon="🎬" title="Video Studio" description={<T k="features.cardVideoDesc" />} href="/video-studio" linkLabel={<T k="features.cardVideoLink" />} /></StudioOnly>
          <StudioOnly section="image-upscaler"><ProductCard icon="🖼️" title="Image Upscaler" description={<T k="features.cardUpscaleDesc" />} href="/image-upscaler" linkLabel={<T k="features.cardUpscaleLink" />} note={<T k="features.cardUpscaleNote" />} /></StudioOnly>
          <StudioOnly section="metadata-generator"><ProductCard icon="🏷️" title="Metadata Generator" description={<T k="features.cardMetaDesc" />} href="/metadata-generator" linkLabel={<T k="features.cardMetaLink" />} /></StudioOnly>
          <StudioOnly section="vector-scripts"><ProductCard icon="✒️" title="Script Collection" description={<T k="features.cardScriptsDesc" />} href="/vector-scripts" linkLabel={<T k="features.cardScriptsLink" />} note={<T k="features.cardScriptsNote" />} /></StudioOnly>
          <StudioOnly section="metadata-remover"><ProductCard icon="🧹" title="Metadata Remover" description={<T k="features.cardRemoverDesc" />} href="/metadata-remover" linkLabel={<T k="features.cardRemoverLink" />} note={<T k="features.cardRemoverNote" />} /></StudioOnly>
          <StudioOnly section="event-calendar"><ProductCard icon="📅" title="Event Calendar" description={<T k="features.cardCalendarDesc" />} href="/event-calendar" linkLabel={<T k="features.cardCalendarLink" />} /></StudioOnly>
          <StudioOnly section="prompt-engineering"><ProductCard icon="✨" title="Prompt Engineering" description={<T k="features.cardPromptsDesc" />} href="/prompt-engineering" linkLabel={<T k="features.cardPromptsLink" />} /></StudioOnly>
        </div>
        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => (<article key={f.tk} className="rounded-xl border border-slate-200 bg-white p-6"><h2 className="font-semibold text-navy"><T k={f.tk} /></h2><p className="mt-2 text-sm text-slate-600"><T k={f.dk} /></p></article>))}
        </div>
      </section>
      <CtaSection />
    </>
    </StudioGate>
  );
}
