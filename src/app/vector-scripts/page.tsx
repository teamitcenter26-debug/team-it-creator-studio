import type { Metadata } from "next";
import SectionHeading from "@/components/SectionHeading";
import ScriptLibrary from "@/components/ScriptLibrary";
import ToolGate from "@/components/ToolGate";
import CtaSection from "@/components/CtaSection";

export const metadata: Metadata = { title: "Vector Scripts — Adobe Illustrator Script Library", description: "Adobe Illustrator Script Library: view the code, copy it, or download the .jsx file and save it on your computer. The owner adds new scripts with a title and description.", openGraph: { title: "Vector Scripts | Team IT Creator Studio", description: "Illustrator scripts, copy-ready and downloadable." } };

export default function VectorScriptsPage() {
  return (
    <>
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <SectionHeading align="left" eyebrow="Vector Scripts" title="Adobe Illustrator Script Library" description="Ready-to-review Illustrator scripts, each with a description. View the code, copy it, or download the .jsx file and save it on your computer." />
        <ToolGate tool="Vector Scripts" next="/vector-scripts">
          <ScriptLibrary />
        </ToolGate>
        <h2 className="mt-12 text-2xl font-bold text-navy">How to use a script</h2>
        <ol className="mt-4 list-decimal space-y-2 pl-6 text-slate-600"><li>Read the description, then view the code in the Code Viewer.</li><li>Download the .jsx file, or copy the code with the Copy Code button and save it as a <code>.jsx</code> file on your computer.</li><li>In Illustrator, use File &gt; Scripts &gt; Other Script and choose the file.</li><li>Save your artwork first — scripts change the document.</li></ol>
      </section>
      <CtaSection />
    </>
  );
}
