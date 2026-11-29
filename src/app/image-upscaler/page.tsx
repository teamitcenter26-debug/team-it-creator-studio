import type { Metadata } from "next";
import SectionHeading from "@/components/SectionHeading";
import ImageUpscaler from "@/components/ImageUpscaler";
import ToolGate from "@/components/ToolGate";
import CtaSection from "@/components/CtaSection";

export const metadata: Metadata = { title: "Image Upscaler — Windows Desktop AI Image Upscaler", description: "Windows Desktop AI Image Upscaler: a separate downloadable desktop application for Windows. Try the working browser upscaler on this page now. Not a vector tool.", openGraph: { title: "Image Upscaler | Team IT Creator Studio", description: "Windows desktop AI Image Upscaler." } };

export default function ImageUpscalerPage() {
  return (
    <>
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <SectionHeading align="left" eyebrow="Image Upscaler" title="Windows Desktop AI Image Upscaler" description="A separate downloadable Windows desktop application. It runs on your own computer — it is not a web tool, and it is not a vector tool." />
        <div className="mt-10">
          <ToolGate tool="Image Upscaler" next="/image-upscaler">
            <ImageUpscaler />
          </ToolGate>
        </div>
        <div className="mt-10 grid gap-8 lg:grid-cols-2">
          <div>
            <h2 className="text-2xl font-bold text-navy">Why a desktop app?</h2>
            <ul className="mt-4 space-y-3 text-slate-600"><li>✓ <strong>Your files stay on your PC</strong> — upscaling happens locally in the planned app.</li><li>✓ <strong>Built for Windows 11</strong> — designed to run well on everyday computers, including 8 GB RAM machines.</li><li>✓ <strong>Batch-friendly</strong> — upscale many images in one session (planned).</li></ul>
            <h2 className="mt-8 text-2xl font-bold text-navy">What it is — and is not</h2>
            <p className="mt-3 text-slate-600">It is an image upscaler for photos and raster artwork. It is <strong>not</strong> a vector tool and it does not edit Illustrator files — that is the job of the <a className="font-semibold text-cyan-dark hover:underline" href="/vector-scripts">Vector Script Library</a>.</p>
            <p className="mt-4 rounded-lg bg-bg px-4 py-3 text-sm text-slate-600"><strong>System note (planned):</strong> Windows 11, 8 GB RAM or more, SSD recommended.</p>
            <p className="mt-4 text-sm text-slate-600"><strong>About the browser tool above:</strong> it upscales with high-quality resampling and sharpening in your browser — handy for a quick enlarge. The desktop app will add AI super-resolution and batch upscaling; it is a separate download, still in preparation, and there is no installer yet.</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="text-2xl font-bold text-navy">How to use the browser upscaler</h2>
            <ol className="mt-4 list-decimal space-y-2 pl-6 text-slate-600"><li>Choose a JPG or PNG image, or try the sample.</li><li>Pick 2×, 3× or 4× and turn sharpening on or off.</li><li>Press “Upscale image” and compare Before / After.</li><li>Press “Prepare PNG download”, then download your enlarged file.</li></ol>
            <p className="mt-4 text-sm text-slate-600">Best for photos and raster artwork. Very small or heavily compressed images will stay soft — upscaling cannot invent detail.</p>
          </div>
        </div>
      </section>
      <CtaSection />
    </>
  );
}
