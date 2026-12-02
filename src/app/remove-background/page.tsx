import type { Metadata } from "next";
import SectionHeading from "@/components/SectionHeading";
import ComingSoonBoard from "@/components/ComingSoonBoard";
import PanelWorkspace from "@/components/PanelWorkspace";
import RemoveBackgroundTool from "@/components/RemoveBackgroundTool";
import ToolGate from "@/components/ToolGate";

export const metadata: Metadata = { title: "Remove Background", description: "Remove the background from your images with your own Gemini API key. The background is removed automatically and the result downloads upscaled 4x as a PNG.", alternates: { canonical: "/remove-background" }, openGraph: { url: "/remove-background", type: "website", siteName: "Team IT Creator Studio", title: "Remove Background | Team IT Creator Studio", description: "Remove the background from your images with your own Gemini API key." } };

export default function RemoveBackgroundPage() {
  return (
    <>
      <section className="w-full px-4 py-8 sm:px-6 lg:px-8">
        <SectionHeading align="left" eyebrow="Remove Background" title="Remove Background" />

        <ComingSoonBoard />

        <div className="mt-10">
          <PanelWorkspace
            id="remove-background-page"
            columns="lg:grid-cols-1"
            titles={["Remove Background"]}
          >
            <div className="p-4 sm:p-5">
              <ToolGate tool="Remove Background" next="/remove-background" paidOnly>
                <RemoveBackgroundTool />
              </ToolGate>
            </div>
          </PanelWorkspace>
        </div>
      </section>
    </>
  );
}
