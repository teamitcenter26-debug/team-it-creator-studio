import type { Metadata } from "next";
import SectionHeading from "@/components/SectionHeading";
import CodeViewer from "@/components/CodeViewer";
import CtaSection from "@/components/CtaSection";

export const metadata: Metadata = { title: "Vector Scripts — Adobe Illustrator Script Library", description: "Adobe Illustrator Script Library: view the code and copy it. Code Viewer and Copy Code only — no download button.", openGraph: { title: "Vector Scripts | Team IT Creator Studio", description: "Illustrator scripts, copy-ready." } };

const SCRIPT_1 = `// Count selected objects — Adobe Illustrator (ExtendScript)
// Open in Illustrator: File > Scripts > Other Script, then paste or run.
var doc = app.activeDocument;
var sel = doc.selection;
alert("Selected: " + sel.length + " object(s)");`;

const SCRIPT_2 = `// Rename artboards with a prefix — Adobe Illustrator
// Review the code before running it on a real file.
var doc = app.activeDocument;
var prefix = "TI-";
for (var i = 0; i < doc.artboards.length; i++) {
  doc.artboards[i].name = prefix + (i + 1);
}
alert("Renamed " + doc.artboards.length + " artboard(s).");`;

export default function VectorScriptsPage() {
  return (
    <>
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <SectionHeading align="left" eyebrow="Vector Scripts" title="Adobe Illustrator Script Library" description="Ready-to-review Illustrator scripts. Use the Code Viewer, then Copy Code and run it in your own Adobe Illustrator. There is no download button." />
        <p className="mt-6 max-w-3xl rounded-md bg-yellow-50 px-4 py-3 text-sm font-medium text-yellow-800">Demo preview — scripts are shown for review. Always save your file before running a script.</p>
        <div className="mt-10 space-y-8">
          <CodeViewer title="Count Selected Objects" language="ExtendScript (.jsx)" code={SCRIPT_1} />
          <CodeViewer title="Rename Artboards with a Prefix" language="ExtendScript (.jsx)" code={SCRIPT_2} />
        </div>
        <h2 className="mt-12 text-2xl font-bold text-navy">How to use a script</h2>
        <ol className="mt-4 list-decimal space-y-2 pl-6 text-slate-600"><li>Copy the code with the Copy Code button.</li><li>Save it as a <code>.jsx</code> file on your computer.</li><li>In Illustrator, use File &gt; Scripts &gt; Other Script and choose the file.</li><li>Save your artwork first — scripts change the document.</li></ol>
      </section>
      <CtaSection />
    </>
  );
}
