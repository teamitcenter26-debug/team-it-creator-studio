import type { Metadata } from "next";
import MotionStudio from "@/components/MotionStudio";
import PanelWorkspace from "@/components/PanelWorkspace";
import ToolGate from "@/components/ToolGate";

export const metadata: Metadata = { title: "Video Studio", description: "Video Studio: turn a still image into a short motion video with animation templates, a live preview, a Gemini key pool for motion suggestions, and a real WebM export — right in your browser. The new Image-to-Motion mode reads your image with AI, plans the motion in one of 4 categories (Financial Graph, Business Infographic, Abstract Background, Technology Graphics) and exports up to 4K for paid users.", alternates: { canonical: "/video-studio" }, openGraph: { url: "/video-studio", type: "website", siteName: "Team IT Creator Studio", title: "Video Studio | Team IT Creator Studio", description: "Turn a still image into a short motion video with animation templates, a live preview, Gemini motion suggestions and a real WebM export. The new Image-to-Motion mode plans motion with AI and exports up to 4K for paid users.", images: [{ url: "/team-it-centre-logo.jpg", width: 4096, height: 4096, alt: "Team IT Creator Studio" }] }, twitter: { card: "summary_large_image", title: "Video Studio | Team IT Creator Studio", description: "Turn a still image into a short motion video with animation templates, a live preview, Gemini motion suggestions and a real WebM export. The new Image-to-Motion mode plans motion with AI and exports up to 4K for paid users.", images: ["/team-it-centre-logo.jpg"] } };

export default function VideoStudioPage() {
  return (
    <>
      <section className="w-full px-0 pb-2 pt-0">
        <div>
          <PanelWorkspace
            id="video-studio-page"
            columns="lg:grid-cols-2"
            bleed
            wide={[true, false, false]}
            hideHeaderFor={["Video Studio", "How it works", "About this tool"]}
            titles={["Video Studio", "How it works", "About this tool"]}
          >
            <ToolGate tool="Video Studio" next="/video-studio" paidOnly>
              <MotionStudio />
            </ToolGate>
            <div className="p-6">
              <h2 className="text-2xl font-bold text-navy">How it works</h2>
              <ol className="mt-4 list-decimal space-y-3 pl-6 text-slate-600"><li><strong>Start:</strong> drag in an image, paste one, or try a random image.</li><li><strong>Choose motion:</strong> pick an animation template — slow zoom, pan, or a combo — or save your own preset. Your own Gemini keys (shared with the Metadata page) can suggest the best motion for your image.</li><li><strong>Preview:</strong> watch it live in 16:9, 9:16 or 1:1 before anything is final.</li><li><strong>Export:</strong> set duration, resolution, frame rate and quality, then Start Render — the video downloads directly when rendering finishes.</li><li><strong>Image-to-Motion (new mode, paid only):</strong> switch to the new mode, upload an image, let AI analyse it and plan the motion in one of 4 categories, then render — with a Download 4K button for paid users.</li></ol>
              <h2 className="mt-8 text-2xl font-bold text-navy">Made for stock video</h2>
              <p className="mt-3 text-slate-600">Short, clean, loop-friendly motion that fits stock video libraries. You review every result before you use it.</p>
            </div>
            <div className="p-6">
              <h2 className="text-2xl font-bold text-navy">About this tool</h2>
              <p className="mt-3 text-slate-600">The Video Studio adds camera-style motion to your own still image and exports a real video file — all in your browser, with no upload. The video is made by the in-browser motion engine, not by AI: your own Gemini key is only used to suggest a motion style. MP4 is the export where this browser can record it (otherwise WebM) — a real file, never a renamed one — and MOV is not yet available. For AI-generated video from a prompt, a connected AI video service would be needed — that is a later step, not part of this tool. The new Image-to-Motion mode (same page, paid only) uses Gemini to read your image and write a motion plan — Financial Graph, Business Infographic, Abstract Background or Technology Graphics — then the same engine draws the video, with a Download 4K button for paid users. Numbers in an infographic are only the ones Gemini read from your image or you typed; template numbers are labelled illustrative.</p>
              <div className="mt-4 flex gap-2"><span className="rounded-full bg-bg px-3 py-1 text-xs">Slow zoom</span><span className="rounded-full bg-bg px-3 py-1 text-xs">Pan</span><span className="rounded-full bg-bg px-3 py-1 text-xs">Zoom + Pan</span><span className="rounded-full bg-bg px-3 py-1 text-xs">WebM export</span></div>
            </div>
          </PanelWorkspace>
        </div>
      </section>
    </>
  );
}
