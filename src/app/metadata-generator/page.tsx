import type { Metadata } from "next";
import { MetadataToolTabs } from "@/components/ImageToPrompt";
import PanelWorkspace from "@/components/PanelWorkspace";
import ToolGate from "@/components/ToolGate";
import { StudioAdBanner, StudioAdNative, StudioAdRectangle } from "@/components/StudioAds";
import { StudioGate } from "@/components/StudioGate";

export const metadata: Metadata = { title: "Metadata Generator", description: "Metadata Generator for Adobe Stock, Shutterstock, Freepik and Dreamstime, with CSV export. Works in your browser.", keywords: ["CSV", "CSVGen Pro", "CSVGen", "stock metadata generator", "CSV export", "Adobe Stock metadata", "Shutterstock keywords"], alternates: { canonical: "/metadata-generator" }, openGraph: { url: "/metadata-generator", type: "website", siteName: "Team IT Creator Studio", title: "Metadata Generator | Team IT Creator Studio", description: "Metadata Generator for Adobe Stock, Shutterstock, Freepik and Dreamstime, with CSV export.", images: [{ url: "/og-image.jpg", width: 1200, height: 630, alt: "Team IT Creator Studio" }] }, twitter: { card: "summary_large_image", title: "Metadata Generator | Team IT Creator Studio", description: "Metadata Generator for Adobe Stock, Shutterstock, Freepik and Dreamstime, with CSV export.", images: ["/og-image.jpg"] } };

export default function MetadataGeneratorPage() {
  return (
    <StudioGate section="metadata-generator">
    <>
      <section className="w-full px-0 py-2">
      {/* Adsterra ads (owner, 2026-12-12): Studio panels carry ads; institute pages never do. */}
        <StudioAdBanner className="py-4" />
        {/* Brand watermark — interface only (owner, 2026-12-02). Large, faint
            "Team IT Creator Studio" text, fixed so it stays visible while the
            long page scrolls. pointer-events-none + aria-hidden: it can never
            intercept a click, drag, or file drop, and screen readers ignore
            it. 5% navy keeps every label, button, input and result card
            fully readable. Text (not the JPG logo) is used on purpose: the
            JPG has a solid blue background, which would show as a faint blue
            square at watermark opacity. It touches no output — never the
            images, CSVs or downloaded files. */}
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-10 flex select-none items-center justify-center overflow-hidden"
        >
          <p className="rotate-[-12deg] text-center text-[clamp(2.75rem,9vw,7rem)] font-black leading-[0.95] tracking-tight text-navy/[0.05]">
            TEAM IT
            <span className="block">CREATOR STUDIO</span>
          </p>
        </div>
        <div>
          {/* The IP Risk Checker and the AI Disclaimer panel used to sit
              here beside the studio — owner, voice call 2026-12-06:
              both moved out completely to their own page beside the
              Metadata Remover (/ip-risk-checker). Only the studio stays. */}
          <PanelWorkspace
            id="metadata-page"
            columns="lg:grid-cols-2"
            bleed
            wide={[true]}
            titles={["Metadata & Prompts Studio"]}
            hideHeaderFor={["Metadata & Prompts Studio"]}
          >
            <div className="p-4 sm:p-5">
              <ToolGate tool="Metadata Generator" next="/metadata-generator">
                <MetadataToolTabs />
              </ToolGate>
            </div>
          </PanelWorkspace>
        </div>
        <StudioAdNative className="py-6" />
        {/* 300x250 (2026-12-12): fills in Bangladesh where the 728x90 does not. */}
        <StudioAdRectangle className="pb-6" />
      </section>
    </>
    </StudioGate>
  );
}
