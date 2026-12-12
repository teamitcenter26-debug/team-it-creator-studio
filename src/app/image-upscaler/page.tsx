import type { Metadata } from "next";
import SectionHeading from "@/components/SectionHeading";
import PanelWorkspace from "@/components/PanelWorkspace";
import ToolGate from "@/components/ToolGate";
import DownloadCard from "@/components/DownloadCard";
import { T } from "@/lib/language";
import { StudioAdBanner, StudioAdNative, StudioAdRectangle } from "@/components/StudioAds";
import { StudioGate } from "@/components/StudioGate";

export const metadata: Metadata = { title: "Image Upscaler", description: "The Team IT Creator Studio Image Upscaler for Windows — AI super-resolution on your own computer. Download version 1.1.0 for Windows 10 and 11.", alternates: { canonical: "/image-upscaler" }, openGraph: { url: "/image-upscaler", type: "website", siteName: "Team IT Creator Studio", title: "Image Upscaler | Team IT Creator Studio", description: "Windows desktop Image Upscaler (version 1.1.0) for Windows 10 and 11 — AI super-resolution on your own computer.", images: [{ url: "/og-image.jpg", width: 1200, height: 630, alt: "Team IT Creator Studio" }] }, twitter: { card: "summary_large_image", title: "Image Upscaler | Team IT Creator Studio", description: "Windows desktop Image Upscaler (version 1.1.0) for Windows 10 and 11 — AI super-resolution on your own computer.", images: ["/og-image.jpg"] } };

export default function ImageUpscalerPage() {
  return (
    <StudioGate section="image-upscaler">
    <>
      <section className="w-full px-4 py-8 sm:px-6 lg:px-8">
      {/* Adsterra ads (owner, 2026-12-12): Studio panels carry ads; institute pages never do. */}
        <StudioAdBanner className="pb-6" />
        <SectionHeading align="left" eyebrow={<T k="upscaler.eyebrow" />} title={<T k="upscaler.title" />} description={<T k="upscaler.description" />} />

        <div className="mt-4">
          <PanelWorkspace
            id="image-upscaler-page"
            columns="lg:grid-cols-2"
            wide={[true, false]}
            titles={["Download for Windows", "Before you download"]}
            hideHeaderFor={["Download for Windows", "Before you download"]}
          >
            <div className="p-4 sm:p-5">
              <ToolGate tool="Image Upscaler" next="/image-upscaler">
                <DownloadCard />
              </ToolGate>
            </div>
          <div className="p-6">
            <h2 className="text-2xl font-bold text-navy"><T k="upscaler.beforeTitle" /></h2>
            <ul className="mt-4 space-y-3 text-slate-600">
              <li>• <T k="upscaler.point1Start" /> <strong><T k="upscaler.activePlan" /></strong><T k="upscaler.point1End" /></li>
              <li>• <T k="upscaler.point2Start" /> <strong><T k="upscaler.freeUpcales" /></strong><T k="upscaler.point2End" /></li>
              <li>• <T k="upscaler.point3" /></li>
              <li>• <T k="upscaler.point4" /></li>
              <li>• <T k="upscaler.point5" /></li>
            </ul>
            <p className="mt-6 rounded-lg bg-bg px-4 py-3 text-sm text-slate-600"><strong><T k="upscaler.needHelp" /></strong> <T k="upscaler.helpText" /></p>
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
