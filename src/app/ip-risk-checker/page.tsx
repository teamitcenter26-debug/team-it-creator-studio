import type { Metadata } from "next";
import PanelWorkspace from "@/components/PanelWorkspace";
import ToolGate from "@/components/ToolGate";
import IpRiskDemo from "@/components/IpRiskDemo";

export const metadata: Metadata = { title: "IP Risk Checker | Team IT Creator Studio", description: "Adobe Stock IP Risk Checker — paste your draft title and keywords, or upload an image, and the checker scans them for obvious IP indicators such as recognisable brands, logos or protected characters. A warning aid only — never a guarantee of IP clearance or acceptance.", keywords: ["IP Risk Checker", "Adobe Stock IP checker", "trademark check", "stock IP risk", "brand check"], alternates: { canonical: "/ip-risk-checker" }, openGraph: { url: "/ip-risk-checker", type: "website", siteName: "Team IT Creator Studio", title: "IP Risk Checker | Team IT Creator Studio", description: "Adobe Stock IP Risk Checker — paste your draft title and keywords, or upload an image, and the checker scans them for obvious IP indicators. A warning aid only.", images: [{ url: "/team-it-centre-logo.jpg", width: 4096, height: 4096, alt: "Team IT Center" }] }, twitter: { card: "summary_large_image", title: "IP Risk Checker | Team IT Creator Studio", description: "Adobe Stock IP Risk Checker — paste your draft title and keywords, or upload an image, and the checker scans them for obvious IP indicators. A warning aid only.", images: ["/team-it-centre-logo.jpg"] } };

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
    <>
      <section className="w-full px-0 py-2">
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
              <h2 className="text-2xl font-bold text-navy">Adobe Stock — IP Risk Checker</h2>
              <p className="mt-3 text-slate-600">Before you submit to Adobe Stock, paste your draft title and keywords and the checker scans them for obvious IP indicators — such as recognisable brands, logos or protected characters — and tells you whether a manual review is needed.</p>
              <div className="mt-6">
                <ToolGate tool="IP Risk Checker" next="/ip-risk-checker" paidOnly>
                  <IpRiskDemo />
                </ToolGate>
              </div>
            </div>

            <div className="p-6">
              <h3 className="text-lg font-bold text-navy">AI Disclaimer — please read</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">AI-generated titles, descriptions, keywords and risk warnings are suggestions only. They do not clear intellectual property rights, and they do not guarantee that Adobe Stock, Shutterstock, Freepik, Dreamstime or any other marketplace will accept your file. Each marketplace makes its own decision. You are responsible for the rights to your work — review every title, keyword and image yourself before submitting, and do not submit work you do not have the right to sell.</p>
            </div>
          </PanelWorkspace>
        </div>
      </section>
    </>
  );
}
