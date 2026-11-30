import type { Metadata } from "next";
import SectionHeading from "@/components/SectionHeading";
import { MetadataToolTabs } from "@/components/ImageToPrompt";
import PanelWorkspace from "@/components/PanelWorkspace";
import ToolGate from "@/components/ToolGate";
import IpRiskDemo from "@/components/IpRiskDemo";

export const metadata: Metadata = { title: "Metadata Generator — Stock Metadata Generator", description: "Stock Metadata Generator for Adobe Stock, Shutterstock, Freepik and Dreamstime, with an IP Risk Checker warning system. Works in your browser — never a guarantee of IP clearance or acceptance.", openGraph: { title: "Metadata Generator | Team IT Creator Studio", description: "Metadata for four stock marketplaces, with IP risk warnings." } };

const SITES = [
  { name: "Adobe Stock", note: "Includes the IP Risk Checker warning below." },
  { name: "Shutterstock", note: "Titles, descriptions and keywords shaped for Shutterstock." },
  { name: "Freepik", note: "Keyword-first metadata for Freepik contributors." },
  { name: "Dreamstime", note: "Titles and keywords for Dreamstime submissions." },
];

export default function MetadataGeneratorPage() {
  return (
    <>
      <section className="w-full px-4 py-8 sm:px-6 lg:px-8">
        <SectionHeading align="left" eyebrow="Metadata Generator" title="Stock Metadata Generator" description="Titles, descriptions and keywords for four marketplaces — with an IP Risk Checker warning for Adobe Stock drafts." />
        <div className="mt-10">
          <PanelWorkspace
            id="metadata-page"
            columns="lg:grid-cols-2"
            wide={[true, true, false, false]}
            titles={["Metadata & Prompts Studio", "Supported marketplaces", "Adobe Stock — IP Risk Checker", "AI Disclaimer — please read"]}
          >
            <div className="p-4 sm:p-5">
              <ToolGate tool="Metadata Generator" next="/metadata-generator">
                <MetadataToolTabs />
              </ToolGate>
            </div>

            <div className="p-6">
              <h2 className="text-2xl font-bold text-navy">Supported marketplaces</h2>
              <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
                {SITES.map((s) => (<article key={s.name} className="rounded-xl border border-slate-200 bg-white p-6"><h3 className="font-semibold text-navy">{s.name}</h3><p className="mt-2 text-sm text-slate-600">{s.note}</p></article>))}
              </div>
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
