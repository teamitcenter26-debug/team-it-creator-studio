import type { Metadata } from "next";
import SectionHeading from "@/components/SectionHeading";
import MotionStudio from "@/components/MotionStudio";
import CtaSection from "@/components/CtaSection";

export const metadata: Metadata = { title: "Video Studio — AI Motion Video Studio", description: "AI Motion Video Studio: turn a still image into a short motion video with slow zoom and pan, preview it, and export a video file — right in your browser.", openGraph: { title: "Video Studio | Team IT Creator Studio", description: "AI Motion Video Studio for creators." } };

export default function VideoStudioPage() {
  return (
    <>
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <SectionHeading align="left" eyebrow="Video Studio" title="AI Motion Video Studio" description="Turn still images and ideas into motion video — for stock portfolios and social content." />
        <div className="mt-10">
          <MotionStudio />
        </div>
        <div className="mt-10 grid gap-8 lg:grid-cols-2">
          <div>
            <h2 className="text-2xl font-bold text-navy">How it works</h2>
            <ol className="mt-4 list-decimal space-y-3 pl-6 text-slate-600"><li><strong>Start:</strong> choose an image or try the sample image.</li><li><strong>Choose motion:</strong> pick a motion style — slow zoom, pan, parallax or subtle animation.</li><li><strong>Preview:</strong> review the motion before anything is final.</li><li><strong>Export:</strong> export a video sized for your stock or social workflow.</li></ol>
            <h2 className="mt-8 text-2xl font-bold text-navy">Made for stock video</h2>
            <p className="mt-3 text-slate-600">Short, clean, loop-friendly motion that fits stock video libraries. You review every result before you use it.</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="text-2xl font-bold text-navy">About this tool</h2>
            <p className="mt-3 text-slate-600">The Motion Studio adds camera-style motion to your own still image and exports a real video file — all in your browser, with no upload and no AI service. It does not generate new video from text, and it does not use AI image generation. For AI-generated video from a prompt, a connected AI video service would be needed — that is a later step, not part of this tool.</p>
            <div className="mt-4 flex gap-2"><span className="rounded-full bg-bg px-3 py-1 text-xs">Slow zoom</span><span className="rounded-full bg-bg px-3 py-1 text-xs">Pan</span><span className="rounded-full bg-bg px-3 py-1 text-xs">Parallax</span></div>
          </div>
        </div>
      </section>
      <CtaSection />
    </>
  );
}
