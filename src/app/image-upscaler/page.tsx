import type { Metadata } from "next";
import SectionHeading from "@/components/SectionHeading";
import CtaSection from "@/components/CtaSection";

export const metadata: Metadata = { title: "Image Upscaler — Windows Desktop AI Image Upscaler", description: "Windows Desktop AI Image Upscaler: a separate downloadable desktop application for Windows. Not a web tool and not a vector tool. Download in a later phase.", openGraph: { title: "Image Upscaler | Team IT Creator Studio", description: "Windows desktop AI Image Upscaler." } };

export default function ImageUpscalerPage() {
  return (
    <>
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <SectionHeading align="left" eyebrow="Image Upscaler" title="Windows Desktop AI Image Upscaler" description="A separate downloadable Windows desktop application. It runs on your own computer — it is not a web tool, and it is not a vector tool." />
        <p className="mt-6 max-w-3xl rounded-md bg-yellow-50 px-4 py-3 text-sm font-medium text-yellow-800">Demo preview — not a working tool. No installer is provided in Phase 1. The desktop app download will be released in a later phase.</p>
        <div className="mt-10 grid gap-8 lg:grid-cols-2">
          <div>
            <h2 className="text-2xl font-bold text-navy">Why a desktop app?</h2>
            <ul className="mt-4 space-y-3 text-slate-600"><li>✓ <strong>Your files stay on your PC</strong> — upscaling happens locally in the planned app.</li><li>✓ <strong>Built for Windows 11</strong> — designed to run well on everyday computers, including 8 GB RAM machines.</li><li>✓ <strong>Batch-friendly</strong> — upscale many images in one session (planned).</li></ul>
            <h2 className="mt-8 text-2xl font-bold text-navy">What it is — and is not</h2>
            <p className="mt-3 text-slate-600">It is an image upscaler for photos and raster artwork. It is <strong>not</strong> a vector tool and it does not edit Illustrator files — that is the job of the <a className="font-semibold text-cyan-dark hover:underline" href="/vector-scripts">Vector Script Library</a>.</p>
            <p className="mt-4 rounded-lg bg-bg px-4 py-3 text-sm text-slate-600"><strong>System note (planned):</strong> Windows 11, 8 GB RAM or more, SSD recommended.</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-6" role="img" aria-label="Before and after preview placeholder for image upscaling">
            <div className="grid grid-cols-2 gap-3"><div className="flex h-48 items-center justify-center rounded-lg bg-slate-100 text-sm text-slate-500">Before<br />800 × 600</div><div className="flex h-48 items-center justify-center rounded-lg bg-navy text-sm text-white">After · upscaled<br />3200 × 2400</div></div>
            <p className="mt-4 text-sm text-slate-600">Before / after preview placeholder. Image quality in the real app will depend on the source file.</p>
          </div>
        </div>
      </section>
      <CtaSection />
    </>
  );
}
