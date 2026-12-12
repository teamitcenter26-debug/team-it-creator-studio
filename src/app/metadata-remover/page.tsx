import type { Metadata } from "next";
import ToolGate from "@/components/ToolGate";
import { StudioAdBig, StudioAdRectangle } from "@/components/StudioAds";
import { StudioGate } from "@/components/StudioGate";

export const metadata: Metadata = { title: "Metadata Remover", description: "Inspect and clean private image metadata — GPS, camera and device details removed, original quality kept. Works entirely in your browser.", alternates: { canonical: "/metadata-remover" }, openGraph: { url: "/metadata-remover", type: "website", siteName: "Team IT Creator Studio", title: "Metadata Remover | Team IT Creator Studio", description: "Inspect and clean private image metadata — GPS, camera and device details removed, original quality kept.", images: [{ url: "/og-image.jpg", width: 1200, height: 630, alt: "Team IT Creator Studio" }] }, twitter: { card: "summary_large_image", title: "Metadata Remover | Team IT Creator Studio", description: "Inspect and clean private image metadata — GPS, camera and device details removed, original quality kept.", images: ["/og-image.jpg"] } };

// Owner (voice call, 2026-12-06 ~14:38, from a screenshot of this page):
// no outer heading block and no PanelWorkspace card chrome — the tool
// itself sits at the top of the page, full width. ToolGate (paid-only
// gating) stays around it. The 64px in the iframe height is the sticky
// site header, so the tool fills the rest of the viewport.
export default function MetadataRemoverPage() {
  return (
    <StudioGate section="metadata-remover">
    <>
      {/* BIG Adsterra placement immediately on panel entry
          (owner, 2026-12-12) — prominent, labelled, honest:
          never over the tool, never a click trap. */}
      <StudioAdBig className="my-4" />
    <ToolGate tool="Metadata Remover" next="/metadata-remover" paidOnly>
      <iframe
        src="/metadata-remover/index.html"
        title="Metadata Remover"
        className="h-[calc(100vh-64px)] min-h-[700px] w-full border-0"
      />
    </ToolGate>
    {/* 300x250 (2026-12-12): fills in Bangladesh where the 728x90 does not. */}
    <StudioAdRectangle className="py-6" />
    </>
    </StudioGate>
  );
}
