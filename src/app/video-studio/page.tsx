import type { Metadata } from "next";
import SectionHeading from "@/components/SectionHeading";
import CtaSection from "@/components/CtaSection";

export const metadata: Metadata = { title: "Video Studio — AI Motion Video Studio", description: "AI Motion Video Studio: turn images and ideas into motion videos for stock and social. Demo preview — the working tool arrives in a later phase.", openGraph: { title: "Video Studio | Team IT Creator Studio", description: "AI Motion Video Studio for creators." } };

export default function VideoStudioPage() {
  return (
    <>
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <SectionHeading align="left" eyebrow="Video Studio" title="AI Motion Video Studio" description="Turn still images and ideas into motion video — for stock portfolios and social content." />
        <p className="mt-6 max-w-3xl rounded-md bg-yellow-50 px-4 py-3 text-sm font-medium text-yellow-800">Demo preview — not a working tool. This page shows how the Video Studio will work. No video is generated here.</p>
        <div className="mt-10 grid gap-8 lg:grid-cols-2">
          <div>
            <h2 className="text-2xl font-bold text-navy">How it will work</h2>
            <ol className="mt-4 list-decimal space-y-3 pl-6 text-slate-600"><li><strong>Start:</strong> choose an image or describe a short scene.</li><li><strong>Choose motion:</strong> pick a motion style — slow zoom, pan, parallax or subtle animation.</li><li><strong>Preview:</strong> review the motion before anything is final.</li><li><strong>Export:</strong> export a video sized for your stock or social workflow.</li></ol>
            <h2 className="mt-8 text-2xl font-bold text-navy">Made for stock video</h2>
            <p className="mt-3 text-slate-600">Short, clean, loop-friendly motion that fits stock video libraries. You review every result before you use it.</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-6" role="img" aria-label="Preview placeholder showing a video timeline interface">
            <div className="flex h-56 items-center justify-center rounded-lg bg-navy text-5xl text-white" aria-hidden="true">▶</div>
            <p className="mt-4 text-sm text-slate-600">Timeline preview placeholder — clips, motion style and duration shown as a static mock-up.</p>
            <div className="mt-4 flex gap-2"><span className="rounded-full bg-bg px-3 py-1 text-xs">Slow zoom</span><span className="rounded-full bg-bg px-3 py-1 text-xs">Pan</span><span className="rounded-full bg-bg px-3 py-1 text-xs">Parallax</span></div>
          </div>
        </div>
      </section>
      <CtaSection />
    </>
  );
}
