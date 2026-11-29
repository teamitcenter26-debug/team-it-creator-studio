import type { Metadata } from "next";
import SectionHeading from "@/components/SectionHeading";
import CtaSection from "@/components/CtaSection";

export const metadata: Metadata = { title: "Image Upscaler — Windows Desktop AI Image Upscaler", description: "Download the Team IT Creator Studio Image Upscaler for Windows. AI super-resolution on your own computer — log in with your website email and password. Not a vector tool.", openGraph: { title: "Image Upscaler | Team IT Creator Studio", description: "Windows desktop AI Image Upscaler." } };

const DOWNLOAD_URL = "https://github.com/teamitcenter26-debug/team-it-creator-studio/releases/download/v1.0.0/Team-IT-Creator-Studio-Upscaler-Setup-1.0.0.exe";

export default function ImageUpscalerPage() {
  return (
    <>
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <SectionHeading align="left" eyebrow="Image Upscaler" title="Windows Desktop AI Image Upscaler" description="A separate downloadable Windows desktop application. It runs on your own computer — it is not a web tool, and it is not a vector tool." />

        <div className="mt-10 rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
          <div className="flex flex-col items-start gap-6 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 className="text-2xl font-bold text-navy">Download the desktop app</h2>
              <p className="mt-2 max-w-2xl text-slate-600">
                Version 1.0.0 for Windows 11 (64-bit). About 143 MB. Install it, then log in
                with the same email and password you use on this website — an active plan is required.
              </p>
              <p className="mt-2 text-sm text-slate-500">
                System: Windows 11, 8 GB RAM or more, SSD recommended.
              </p>
            </div>
            <a
              href={DOWNLOAD_URL}
              className="inline-flex shrink-0 items-center gap-2 rounded-full bg-cyan px-8 py-4 text-lg font-bold text-white shadow-lg transition hover:bg-cyan-dark"
            >
              ↓ Download for Windows
            </a>
          </div>
          <ol className="mt-8 grid gap-4 text-slate-600 md:grid-cols-3">
            <li className="rounded-xl bg-bg p-4"><strong className="text-navy">1. Download &amp; install</strong><br />Run the installer and follow the steps. It adds a Start menu and desktop shortcut.</li>
            <li className="rounded-xl bg-bg p-4"><strong className="text-navy">2. Log in</strong><br />Sign in inside the app with your website email and password. Only accounts with an active plan can use it — <a className="font-semibold text-cyan-dark hover:underline" href="/pricing">buy a plan</a> first if you have not.</li>
            <li className="rounded-xl bg-bg p-4"><strong className="text-navy">3. Upscale</strong><br />Drop in your images, pick a scale up to 16×, press Start Enhancement. Finished files save automatically into your output folder.</li>
          </ol>
        </div>

        <div className="mt-10 grid gap-8 lg:grid-cols-2">
          <div>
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
            <p className="mt-3 text-slate-600">It is an image upscaler for photos and raster artwork. It is <strong>not</strong> a vector tool and it does not edit Illustrator files — that is the job of the <a className="font-semibold text-cyan-dark hover:underline" href="/vector-scripts">Vector Script Library</a>.</p>
            <p className="mt-4 text-slate-600">Your files stay on your PC — upscaling happens locally on your computer, and nothing is uploaded anywhere.</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="text-2xl font-bold text-navy">Before you download</h2>
            <ul className="mt-4 space-y-3 text-slate-600">
              <li>• You need a Team IT Creator Studio account with an <strong>active plan</strong>. New here? <a className="font-semibold text-cyan-dark hover:underline" href="/signup">Create an account</a>, then <a className="font-semibold text-cyan-dark hover:underline" href="/pricing">buy a plan</a>.</li>
              <li>• The download is hosted on our GitHub Releases page. If the button does not start, check your browser&apos;s download bar or try again.</li>
              <li>• Windows may show a SmartScreen warning because the app is new and unsigned — click &quot;More info&quot; then &quot;Run anyway&quot;.</li>
              <li>• Very small or heavily compressed images will stay soft — upscaling cannot invent detail that is not there.</li>
            </ul>
            <p className="mt-6 rounded-lg bg-bg px-4 py-3 text-sm text-slate-600"><strong>Need help?</strong> Write to us on the <a className="font-semibold text-cyan-dark hover:underline" href="/contact">Contact page</a> or <a className="font-semibold text-cyan-dark hover:underline" href="/support">Support page</a>.</p>
          </div>
        </div>
      </section>
      <CtaSection />
    </>
  );
}
