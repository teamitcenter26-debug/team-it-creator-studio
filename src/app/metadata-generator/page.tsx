import type { Metadata } from "next";
import { MetadataToolTabs } from "@/components/ImageToPrompt";
import PanelWorkspace from "@/components/PanelWorkspace";
import ToolGate from "@/components/ToolGate";
import IpRiskDemo from "@/components/IpRiskDemo";

export const metadata: Metadata = { title: "Metadata Generator", description: "Metadata Generator for Adobe Stock, Shutterstock, Freepik and Dreamstime, with CSV export and an IP Risk Checker warning system. Works in your browser — never a guarantee of IP clearance or acceptance.", keywords: ["CSV", "CSVGen Pro", "CSVGen", "stock metadata generator", "CSV export", "Adobe Stock metadata", "Shutterstock keywords"], alternates: { canonical: "/metadata-generator" }, openGraph: { url: "/metadata-generator", type: "website", siteName: "Team IT Creator Studio", title: "Metadata Generator | Team IT Creator Studio", description: "Metadata Generator for Adobe Stock, Shutterstock, Freepik and Dreamstime, with CSV export and an IP Risk Checker warning system.", images: [{ url: "/team-it-centre-logo.jpg", width: 4096, height: 4096, alt: "Team IT Creator Studio" }] }, twitter: { card: "summary_large_image", title: "Metadata Generator | Team IT Creator Studio", description: "Metadata Generator for Adobe Stock, Shutterstock, Freepik and Dreamstime, with CSV export and an IP Risk Checker warning system.", images: ["/team-it-centre-logo.jpg"] } };

export default function MetadataGeneratorPage() {
  return (
    <>
      <section className="w-full px-0 py-2">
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
          <PanelWorkspace
            id="metadata-page"
            columns="lg:grid-cols-2"
            bleed
            wide={[true, false, true]}
            titles={["Metadata & Prompts Studio", "Adobe Stock — IP Risk Checker", "AI Disclaimer — please read"]}
            hideHeaderFor={["Metadata & Prompts Studio", "Adobe Stock — IP Risk Checker", "AI Disclaimer — please read"]}
          >
            <div className="p-4 sm:p-5">
              <ToolGate tool="Metadata Generator" next="/metadata-generator">
                <MetadataToolTabs />
              </ToolGate>
            </div>

            <div className="p-6">
              <h2 className="text-2xl font-bold text-navy">Adobe Stock — IP Risk Checker</h2>
              <p className="mt-3 text-slate-600">Before you submit to Adobe Stock, paste your draft title and keywords and the checker scans them for obvious IP indicators — such as recognisable brands, logos or protected characters — and tells you whether a manual review is needed.</p>
              <div className="mt-6">
                <ToolGate tool="Metadata Generator" next="/metadata-generator">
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
