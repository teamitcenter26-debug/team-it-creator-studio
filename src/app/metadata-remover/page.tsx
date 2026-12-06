import type { Metadata } from "next";
import SectionHeading from "@/components/SectionHeading";
import PanelWorkspace from "@/components/PanelWorkspace";
import ToolGate from "@/components/ToolGate";

export const metadata: Metadata = { title: "Metadata Remover", description: "Inspect and clean private image metadata — GPS, camera and device details removed, original quality kept. Works entirely in your browser.", alternates: { canonical: "/metadata-remover" }, openGraph: { url: "/metadata-remover", type: "website", siteName: "Team IT Creator Studio", title: "Metadata Remover | Team IT Creator Studio", description: "Inspect and clean private image metadata — GPS, camera and device details removed, original quality kept." } };

export default function MetadataRemoverPage() {
  return (
    <>
      <section className="w-full px-4 py-8 sm:px-6 lg:px-8">
        <SectionHeading align="left" eyebrow="Metadata Remover" title="Metadata Remover" />

        <div className="mt-10">
          <PanelWorkspace
            id="metadata-remover-page"
            columns="lg:grid-cols-1"
            titles={["Metadata Remover"]}
          >
            <div className="p-4 sm:p-5">
              <ToolGate tool="Metadata Remover" next="/metadata-remover" paidOnly>
                <iframe
                  src="/metadata-remover/index.html"
                  title="Metadata Remover"
                  className="h-[calc(100vh-240px)] min-h-[700px] w-full border-0"
                />
              </ToolGate>
            </div>
          </PanelWorkspace>
        </div>
      </section>
    </>
  );
}
