"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type MotionStyle = "zoom-in" | "zoom-out" | "pan-left" | "pan-right";

const STYLES: { id: MotionStyle; label: string }[] = [
  { id: "zoom-in", label: "Slow zoom in" },
  { id: "zoom-out", label: "Slow zoom out" },
  { id: "pan-left", label: "Pan left" },
  { id: "pan-right", label: "Pan right" },
];

const DURATIONS = [5, 10, 15];
const W = 1280;
const H = 720;

/**
 * Motion Studio — a real, working tool.
 * Turns one still image into a short motion video (slow zoom / pan),
 * previewed on a canvas and exported as a .webm video file.
 * Everything runs in the visitor's own browser: the image is never
 * uploaded to a server, and no AI service is involved — this is
 * motion effects on your image, not AI-generated video.
 */
export default function MotionStudio() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const rafRef = useRef<number>(0);
  const startRef = useRef<number>(0);
  const recorderRef = useRef<MediaRecorder | null>(null);

  const [hasImage, setHasImage] = useState(false);
  const [imageName, setImageName] = useState("");
  const [style, setStyle] = useState<MotionStyle>("zoom-in");
  const [duration, setDuration] = useState(10);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [recording, setRecording] = useState(false);
  const [downloadUrl, setDownloadUrl] = useState("");
  const [error, setError] = useState("");

  const drawFrame = useCallback((t: number) => {
    const canvas = canvasRef.current;
    const img = imgRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = "#08276a";
    ctx.fillRect(0, 0, W, H);
    if (!img) return;
    const base = Math.max(W / img.width, H / img.height);
    let scale = base;
    let dx = 0;
    if (style === "zoom-in") scale = base * (1.05 + 0.15 * t);
    if (style === "zoom-out") scale = base * (1.2 - 0.15 * t);
    if (style === "pan-left" || style === "pan-right") {
      scale = base * 1.15;
      const maxPan = (img.width * scale - W) / 2;
      const dir = style === "pan-left" ? 1 : -1;
      dx = dir * maxPan * (1 - 2 * t);
    }
    const dw = img.width * scale;
    const dh = img.height * scale;
    ctx.drawImage(img, (W - dw) / 2 + dx, (H - dh) / 2, dw, dh);
  }, [style]);

  const stopLoop = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = 0;
    setPlaying(false);
  }, []);

  const playLoop = useCallback((fromStart: boolean, onDone?: () => void) => {
    stopLoop();
    const canvas = canvasRef.current;
    if (!canvas || !imgRef.current) return;
    if (fromStart) startRef.current = performance.now();
    else startRef.current = performance.now() - progress * duration * 1000;
    setPlaying(true);
    const tick = (now: number) => {
      const t = Math.min((now - startRef.current) / (duration * 1000), 1);
      drawFrame(t);
      setProgress(t);
      if (t < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        setPlaying(false);
        onDone?.();
      }
    };
    rafRef.current = requestAnimationFrame(tick);
  }, [drawFrame, duration, progress, stopLoop]);

  useEffect(() => () => stopLoop(), [stopLoop]);
  useEffect(() => { drawFrame(0); }, [drawFrame, hasImage]);

  const loadImage = useCallback((src: string, name: string) => {
    const img = new Image();
    img.onload = () => {
      imgRef.current = img;
      setHasImage(true);
      setImageName(name);
      setDownloadUrl("");
      setError("");
      setProgress(0);
      drawFrame(0);
    };
    img.onerror = () => setError("That image could not be read. Please try a JPG or PNG file.");
    img.src = src;
  }, [drawFrame]);

  const onFile = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Please choose an image file (JPG or PNG).");
      return;
    }
    const url = URL.createObjectURL(file);
    loadImage(url, file.name);
  };

  const useSample = () => {
    const c = document.createElement("canvas");
    c.width = W; c.height = H;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, "#08276a");
    g.addColorStop(0.6, "#4f46e5");
    g.addColorStop(1, "#00adf1");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "rgba(255,255,255,0.16)";
    ctx.beginPath(); ctx.arc(980, 180, 190, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(220, 560, 130, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 64px system-ui, sans-serif";
    ctx.fillText("Team IT", 90, 350);
    ctx.fillText("Creator Studio", 90, 430);
    ctx.font = "28px system-ui, sans-serif";
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.fillText("Sample image — replace it with your own photo.", 90, 490);
    loadImage(c.toDataURL("image/png"), "Sample image");
  };

  const exportVideo = () => {
    const canvas = canvasRef.current;
    if (!canvas || !imgRef.current || recording) return;
    if (typeof MediaRecorder === "undefined" || !canvas.captureStream) {
      setError("Sorry — this browser cannot record video. Please try Chrome or Edge.");
      return;
    }
    const mime = ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"].find((m) => {
      try { return MediaRecorder.isTypeSupported(m); } catch { return false; }
    }) || "";
    let stream: MediaStream;
    try {
      stream = canvas.captureStream(30);
    } catch {
      setError("Sorry — this browser cannot record video. Please try Chrome or Edge.");
      return;
    }
    const chunks: Blob[] = [];
    let recorder: MediaRecorder;
    try {
      recorder = mime ? new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 8_000_000 }) : new MediaRecorder(stream);
    } catch {
      setError("Sorry — this browser cannot record video. Please try Chrome or Edge.");
      return;
    }
    recorderRef.current = recorder;
    recorder.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: "video/webm" });
      if (downloadUrl) URL.revokeObjectURL(downloadUrl);
      setDownloadUrl(URL.createObjectURL(blob));
      setRecording(false);
    };
    setDownloadUrl("");
    setError("");
    setRecording(true);
    recorder.start();
    playLoop(true, () => {
      if (recorderRef.current && recorderRef.current.state !== "inactive") recorderRef.current.stop();
    });
  };

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-200 bg-bg px-4 py-3">
        <p className="text-sm font-semibold text-navy">Motion Studio — make a motion video from your image</p>
        <p className="mt-1 text-xs text-slate-500">Runs entirely in your browser. Your image is never uploaded, and no AI service is used — this adds motion to your photo, it does not generate video with AI.</p>
      </div>

      <div className="p-4 sm:p-6">
        <div className="flex flex-wrap items-center gap-2">
          <label className="cursor-pointer rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-navyDark">
            Choose an image
            <input type="file" accept="image/*" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
          </label>
          <button type="button" onClick={useSample} className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-bg">
            Use a sample image
          </button>
          {hasImage && <span className="text-xs text-slate-500">Loaded: {imageName}</span>}
        </div>

        <div className="mt-4 overflow-hidden rounded-lg border border-slate-200 bg-slate">
          <canvas ref={canvasRef} width={W} height={H} className="block h-auto w-full" aria-label="Motion video preview" />
        </div>
        {!hasImage && <p className="mt-2 text-sm text-slate-600">Choose an image, or try the sample, to see your motion preview here.</p>}

        <div className="mt-4">
          <p className="text-sm font-semibold text-navy">Motion style</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {STYLES.map((s) => (
              <button key={s.id} type="button" onClick={() => { setStyle(s.id); setProgress(0); drawFrame(0); }} aria-pressed={style === s.id} className={`rounded-lg border px-4 py-2 text-sm font-semibold ${style === s.id ? "border-navy bg-navy text-white" : "border-slate-300 bg-white text-slate-700 hover:bg-bg"}`}>
                {s.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4">
          <p className="text-sm font-semibold text-navy">Clip length</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {DURATIONS.map((d) => (
              <button key={d} type="button" onClick={() => setDuration(d)} aria-pressed={duration === d} className={`rounded-lg border px-4 py-2 text-sm font-semibold ${duration === d ? "border-navy bg-navy text-white" : "border-slate-300 bg-white text-slate-700 hover:bg-bg"}`}>
                {d} seconds
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
          <div className="h-full bg-cyan" style={{ width: `${Math.round(progress * 100)}%` }} />
        </div>

        {error && <p className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{error}</p>}

        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" onClick={() => (playing ? stopLoop() : playLoop(progress >= 1, undefined))} disabled={!hasImage || recording} className="rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50">
            {playing ? "Pause preview" : progress > 0 && progress < 1 ? "Resume preview" : "Play preview"}
          </button>
          <button type="button" onClick={exportVideo} disabled={!hasImage || recording} className="rounded-lg bg-cyan px-5 py-3 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50">
            {recording ? "Recording video…" : "Export video (.webm)"}
          </button>
          {downloadUrl && (
            <a href={downloadUrl} download="team-it-motion-video.webm" className="rounded-lg border border-navy bg-white px-5 py-3 text-sm font-semibold text-navy hover:bg-bg">
              Download your video ↓
            </a>
          )}
        </div>
        <p className="mt-3 text-xs text-slate-500">Exported video is 1280 × 720, {duration} seconds, WebM format — ready for stock or social. Check the file before you submit it anywhere.</p>
      </div>
    </div>
  );
}
