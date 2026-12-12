import type { Metadata } from "next";
import MotionStudio from "@/components/MotionStudio";
import PanelWorkspace from "@/components/PanelWorkspace";
import ToolGate from "@/components/ToolGate";
import { T } from "@/lib/language";
import { StudioAdBig, StudioAdRectangle } from "@/components/StudioAds";
import { StudioGate } from "@/components/StudioGate";

export const metadata: Metadata = { title: "Video Studio", description: "Video Studio: turn a still image into a short motion video with animation templates, a live preview and a real WebM export — right in your browser.", alternates: { canonical: "/video-studio" }, openGraph: { url: "/video-studio", type: "website", siteName: "Team IT Creator Studio", title: "Video Studio | Team IT Creator Studio", description: "Turn a still image into a short motion video with animation templates, a live preview, Gemini motion suggestions and a real WebM export. The new Image-to-Motion mode plans motion with AI and exports up to 4K for paid users.", images: [{ url: "/og-image.jpg", width: 1200, height: 630, alt: "Team IT Creator Studio" }] }, twitter: { card: "summary_large_image", title: "Video Studio | Team IT Creator Studio", description: "Turn a still image into a short motion video with animation templates, a live preview, Gemini motion suggestions and a real WebM export. The new Image-to-Motion mode plans motion with AI and exports up to 4K for paid users.", images: ["/og-image.jpg"] } };

export default function VideoStudioPage() {
  return (
    <StudioGate section="video-studio">
    <>
      <section className="w-full px-0 pb-2 pt-0">
        {/* BIG Adsterra placement immediately on panel entry
            (owner, 2026-12-12) — prominent, labelled, honest:
            never over the studio controls, never a click trap. */}
        <StudioAdBig className="my-4" />
        <div>
          <PanelWorkspace
            id="video-studio-page"
            columns="lg:grid-cols-2"
            bleed
            wide={[true, false, false]}
            hideHeaderFor={["Video Studio", "How it works", "About this tool"]}
            titles={["Video Studio", "How it works", "About this tool"]}
          >
            <ToolGate tool="Video Studio" next="/video-studio" paidOnly>
              <MotionStudio />
            </ToolGate>
            <div className="p-6">
              <h2 className="text-2xl font-bold text-navy"><T k="video.howTitle" /></h2>
              <ol className="mt-4 list-decimal space-y-3 pl-6 text-slate-600"><li><strong><T k="video.howStart" /></strong> <T k="video.howStep1" /></li><li><strong><T k="video.howMotion" /></strong> <T k="video.howStep2" /></li><li><strong><T k="video.howPreview" /></strong> <T k="video.howStep3" /></li><li><strong><T k="video.howExport" /></strong> <T k="video.howStep4" /></li><li><strong><T k="video.howItm" /></strong> <T k="video.howStep5" /></li></ol>
              <h2 className="mt-8 text-2xl font-bold text-navy"><T k="video.madeTitle" /></h2>
              <p className="mt-3 text-slate-600"><T k="video.madeText" /></p>
            </div>
            <div className="p-6">
              <h2 className="text-2xl font-bold text-navy"><T k="video.aboutTitle" /></h2>
              <p className="mt-3 text-slate-600"><T k="video.aboutText" /></p>
              <div className="mt-4 flex gap-2"><span className="rounded-full bg-bg px-3 py-1 text-xs"><T k="video.chipSlowZoom" /></span><span className="rounded-full bg-bg px-3 py-1 text-xs"><T k="video.chipPan" /></span><span className="rounded-full bg-bg px-3 py-1 text-xs"><T k="video.chipZoomPan" /></span><span className="rounded-full bg-bg px-3 py-1 text-xs"><T k="video.chipWebm" /></span></div>
            </div>
          </PanelWorkspace>
        </div>
      </section>
      {/* 300x250 (2026-12-12): fills in Bangladesh where the 728x90 does not. */}
      <StudioAdRectangle className="py-6" />
    </>
    </StudioGate>
  );
}
