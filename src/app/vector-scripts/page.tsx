import type { Metadata } from "next";
import SectionHeading from "@/components/SectionHeading";
import PanelWorkspace from "@/components/PanelWorkspace";
import ScriptLibrary from "@/components/ScriptLibrary";
import ToolGate from "@/components/ToolGate";
import { StudioAdBanner, StudioAdNative, StudioAdRectangle } from "@/components/StudioAds";
import { T } from "@/lib/language";
import { StudioGate } from "@/components/StudioGate";

export const metadata: Metadata = { title: "Script Collection — Vector & Photoshop Scripts", description: "Script Collection: Vector and Photoshop scripts — download the ZIP, unzip it, and use the .jsx file on your computer.", alternates: { canonical: "/vector-scripts" }, openGraph: { url: "/vector-scripts", type: "website", siteName: "Team IT Creator Studio", title: "Script Collection | Team IT Creator Studio", description: "Vector and Photoshop scripts — download the ZIP, unzip it, and use the .jsx file on your computer.", images: [{ url: "/og-image.jpg", width: 1200, height: 630, alt: "Team IT Creator Studio" }] }, twitter: { card: "summary_large_image", title: "Script Collection | Team IT Creator Studio", description: "Vector and Photoshop scripts — download the ZIP, unzip it, and use the .jsx file on your computer.", images: ["/og-image.jpg"] } };

export default function VectorScriptsPage() {
  return (
    <StudioGate section="vector-scripts">
    <>
      <section className="w-full px-4 py-8 sm:px-6 lg:px-8">
      {/* Adsterra ads (owner, 2026-12-12): Studio panels carry ads; institute pages never do. */}
        <StudioAdBanner className="pb-6" />
        <SectionHeading align="left" eyebrow={<T k="scripts.pageEyebrow" />} title={<T k="scripts.pageTitle" />} description={<T k="scripts.pageDescription" />} />
        <div className="mt-10">
          <PanelWorkspace
            id="vector-scripts-page"
            columns="lg:grid-cols-[minmax(0,1fr)_320px]"
            titles={["Script Library", "How to use a script"]}
          >
            <div className="p-6">
              <ToolGate tool="Script Collection" next="/vector-scripts">
                <ScriptLibrary />
              </ToolGate>
            </div>
            <div className="p-6">
              <h2 className="text-2xl font-bold text-navy"><T k="scripts.howTitle" /></h2>
              <ol className="mt-4 list-decimal space-y-2 pl-6 text-slate-600"><li><T k="scripts.how1" /></li><li><T k="scripts.how2" /></li><li><T k="scripts.how3" /></li><li><T k="scripts.how4" /></li></ol>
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
