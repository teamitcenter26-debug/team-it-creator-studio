import type { Metadata } from "next";
import SectionHeading from "@/components/SectionHeading";
import PanelWorkspace from "@/components/PanelWorkspace";
import ToolGate from "@/components/ToolGate";
import DownloadCard from "@/components/DownloadCard";

export const metadata: Metadata = { title: "Image Upscaler — Windows Desktop AI Image Upscaler", description: "The Team IT Creator Studio Image Upscaler for Windows — AI super-resolution on your own computer. The Windows download will be available soon; log in with your website email and password. Not a vector tool.", alternates: { canonical: "/image-upscaler" }, openGraph: { url: "/image-upscaler", type: "website", siteName: "Team IT Creator Studio", title: "Image Upscaler | Team IT Creator Studio", description: "Windows desktop AI Image Upscaler." } };

export default function ImageUpscalerPage() {
  return (
    <>
      <section className="w-full px-4 py-8 sm:px-6 lg:px-8">
        <SectionHeading align="left" eyebrow="Image Upscaler" title="Windows Desktop AI Image Upscaler" description="A separate downloadable Windows desktop application. It runs on your own computer — it is not a web tool, and it is not a vector tool." />

        <div className="mt-10">
          <PanelWorkspace
            id="image-upscaler-page"
            columns="lg:grid-cols-2"
            wide={[true, false, false]}
            titles={["Download for Windows", "What is inside", "Before you download"]}
          >
            <div className="p-4 sm:p-5">
              <ToolGate tool="Image Upscaler" next="/image-upscaler">
                <DownloadCard />
              </ToolGate>
            </div>
            <div className="p-6">
            <h2 className="text-2xl font-bold text-navy">What is inside</h2>
            <ul className="mt-4 space-y-3 text-slate-600">
              <li>✓ <strong>AI Upscale (super-resolution)</strong> — a real ESRGAN neural model that runs offline on your own computer. No cloud service, no API key needed.</li>
              <li>✓ <strong>Enhanced Upscale</strong> — high-quality resampling with sharpening, for fast enlargements.</li>
              <li>✓ <strong>Batch Upscale</strong> — upscale many images in one session.</li>
              <li>✓ <strong>Scale 1×–16×</strong>, plus an exact output size setting. Original aspect ratio is always kept — no stretching or cropping.</li>
              <li>✓ <strong>Save as PNG, JPG or WebP</strong> — PNG lossless, JPG high quality. Your original file is never overwritten; output is always a new file.</li>
              <li>✓ <strong>Before / After preview (800×600)</strong> — automatically animates between Before and After after upscaling.</li>
              <li>✓ <strong>Auto-save</strong> — pick an output folder once; finished files go there automatically.</li>
            </ul>
            <h2 className="mt-8 text-2xl font-bold text-navy">What it is — and is not</h2>
            <p className="mt-3 text-slate-600">It is an image upscaler for photos and raster artwork. It is <strong>not</strong> a vector tool and it does not edit Illustrator files — that is the job of the <a className="font-semibold text-cyan-dark hover:underline" href="/vector-scripts">Script Collection</a>.</p>
            <p className="mt-4 text-slate-600">Your files stay on your PC — upscaling happens locally on your computer, and nothing is uploaded anywhere.</p>
          </div>
          <div className="p-6">
            <h2 className="text-2xl font-bold text-navy">Before you download</h2>
            <ul className="mt-4 space-y-3 text-slate-600">
              <li>• You need a Team IT Creator Studio account with an <strong>active plan</strong>. New here? Create an account, then buy a plan.</li>
              <li>• The Contributor Free Plan includes <strong>10 free image upscales, one-time</strong>; paid plans are unlimited.</li>
              <li>• The download is hosted on our GitHub Releases page. If the button does not start, check your browser&apos;s download bar or try again.</li>
              <li>• Windows may show a SmartScreen warning because the app is new and unsigned — click &quot;More info&quot; then &quot;Run anyway&quot;.</li>
              <li>• Very small or heavily compressed images will stay soft — upscaling cannot invent detail that is not there.</li>
            </ul>
            <p className="mt-6 rounded-lg bg-bg px-4 py-3 text-sm text-slate-600"><strong>Need help?</strong> Write to us — support is available for contributors with an active plan.</p>
          </div>
          </PanelWorkspace>
        </div>
      </section>
    </>
  );
}
