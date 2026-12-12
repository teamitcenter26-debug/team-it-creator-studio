import type { Metadata } from "next";
import PanelWorkspace from "@/components/PanelWorkspace";
import ToolGate from "@/components/ToolGate";
import IpRiskDemo from "@/components/IpRiskDemo";
import { T } from "@/lib/language";
import { StudioAdBanner, StudioAdNative, StudioAdRectangle } from "@/components/StudioAds";
import { StudioGate } from "@/components/StudioGate";

export const metadata: Metadata = { title: "IP Risk Checker | Team IT Creator Studio", description: "Adobe Stock IP Risk Checker — paste your draft title and keywords, or upload an image, and the checker scans them for IP indicators. A warning aid only.", keywords: ["IP Risk Checker", "Adobe Stock IP checker", "trademark check", "stock IP risk", "brand check"], alternates: { canonical: "/ip-risk-checker" }, openGraph: { url: "/ip-risk-checker", type: "website", siteName: "Team IT Creator Studio", title: "IP Risk Checker | Team IT Creator Studio", description: "Adobe Stock IP Risk Checker — paste your draft title and keywords, or upload an image, and the checker scans them for obvious IP indicators. A warning aid only.", images: [{ url: "/og-image.jpg", width: 1200, height: 630, alt: "Team IT Creator Studio" }] }, twitter: { card: "summary_large_image", title: "IP Risk Checker | Team IT Creator Studio", description: "Adobe Stock IP Risk Checker — paste your draft title and keywords, or upload an image, and the checker scans them for obvious IP indicators. A warning aid only.", images: ["/og-image.jpg"] } };

/**
 * IP Risk Checker — its own tool page (owner, voice call 2026-12-06):
 * moved out of the Metadata Generator page completely, to sit beside
 * the Metadata Remover. The AI Disclaimer panel came along too, so it
 * sits beside the checker here. Paid plans only — same gate the
 * checker had under the Metadata Generator (ToolGate paidOnly here,
 * plus the checker's own paid-only gate inside IpRiskDemo).
 */
export default function IpRiskCheckerPage() {
  return (
    <StudioGate section="ip-risk-checker">
    <>
      <section className="w-full px-0 py-2">
      {/* Adsterra ads (owner, 2026-12-12): Studio panels carry ads; institute pages never do. */}
        <StudioAdBanner className="py-4" />
        <div>
          <PanelWorkspace
            id="ip-risk-page"
            columns="lg:grid-cols-2"
            bleed
            wide={[true, false]}
            titles={["Adobe Stock — IP Risk Checker", "AI Disclaimer — please read"]}
            hideHeaderFor={["Adobe Stock — IP Risk Checker", "AI Disclaimer — please read"]}
          >
            <div className="p-6">
              <h2 className="text-2xl font-bold text-navy"><T k="iprisk.pageTitle" /></h2>
              <p className="mt-3 text-slate-600"><T k="iprisk.pageIntro" /></p>
              <div className="mt-6">
                <ToolGate tool="IP Risk Checker" next="/ip-risk-checker" paidOnly>
                  <IpRiskDemo />
                </ToolGate>
              </div>
            </div>

            <div className="p-6">
              <h3 className="text-lg font-bold text-navy"><T k="iprisk.disclaimerTitle" /></h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600"><T k="iprisk.disclaimerText" /></p>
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
