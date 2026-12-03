import type { Metadata } from "next";
import SectionHeading from "@/components/SectionHeading";
import PanelWorkspace from "@/components/PanelWorkspace";
import ScriptLibrary from "@/components/ScriptLibrary";
import ToolGate from "@/components/ToolGate";

export const metadata: Metadata = { title: "Script Collection — Vector & Photoshop Scripts", description: "Script Collection: Vector and Photoshop scripts — download the ZIP, unzip it, and use the .jsx file on your computer. The owner adds new scripts with a title and description.", alternates: { canonical: "/vector-scripts" }, openGraph: { url: "/vector-scripts", type: "website", siteName: "Team IT Creator Studio", title: "Script Collection | Team IT Creator Studio", description: "Vector and Photoshop scripts — download the ZIP, unzip it, and use the .jsx file on your computer.", images: [{ url: "/team-it-centre-logo.jpg", width: 4096, height: 4096, alt: "Team IT Creator Studio" }] }, twitter: { card: "summary_large_image", title: "Script Collection | Team IT Creator Studio", description: "Vector and Photoshop scripts — download the ZIP, unzip it, and use the .jsx file on your computer.", images: ["/team-it-centre-logo.jpg"] } };

export default function VectorScriptsPage() {
  return (
    <>
      <section className="w-full px-4 py-8 sm:px-6 lg:px-8">
        <SectionHeading align="left" eyebrow="Script Collection" title="Script Collection" description="Vector and Photoshop scripts, each with a description. Download the ZIP, unzip it, and use the .jsx file on your computer." />
        <div className="mt-10">
          <PanelWorkspace
            id="vector-scripts-page"
            columns="lg:grid-cols-[minmax(0,1fr)_320px]"
            titles={["Script Library", "How to use a script"]}
          >
            <div className="p-6">
              <ToolGate tool="Script Collection" next="/vector-scripts" paidOnly>
                <ScriptLibrary />
              </ToolGate>
            </div>
            <div className="p-6">
              <h2 className="text-2xl font-bold text-navy">How to use a script</h2>
              <ol className="mt-4 list-decimal space-y-2 pl-6 text-slate-600"><li>Click Download ZIP on the script you want.</li><li>Unzip the downloaded file on your computer — inside is the original .jsx file.</li><li>In Illustrator, use File &gt; Scripts &gt; Other Script — in Photoshop, use File &gt; Scripts &gt; Browse — and choose the .jsx file.</li><li>Save your artwork first — scripts change the document.</li></ol>
            </div>
          </PanelWorkspace>
        </div>
      </section>
    </>
  );
}
