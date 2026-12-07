"use client";

import { useCallback, useRef, useState } from "react";
import { DESKTOP_APP_DOWNLOAD_URL } from "./DownloadCard";
import { useUpscaleDailyQuota } from "@/lib/upscaleQuota";

const FACTORS = [2, 3, 4];
const MAX_SIDE = 8000;

/**
 * Image Upscaler — a real, working tool.
 * Upscales your image in the browser with high-quality resampling
 * plus a sharpening pass, then lets you download the result as PNG.
 * Everything runs locally: the image is never uploaded to a server.
 *
 * Honest scope: this is high-quality browser upscaling, not AI
 * super-resolution. The full Windows desktop app with AI upscaling
 * is available — see the Download for Windows section below
 * (version 1.1.0, Windows 10 and 11, 64-bit).
 */
export default function ImageUpscaler() {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const origCanvasRef = useRef<HTMLCanvasElement>(null);
  const upCanvasRef = useRef<HTMLCanvasElement>(null);

  const [hasImage, setHasImage] = useState(false);
  const [imageName, setImageName] = useState("");
  const [factor, setFactor] = useState(2);
  const [sharpen, setSharpen] = useState(true);
  const [origSize, setOrigSize] = useState("");
  const [newSize, setNewSize] = useState("");
  const [downloadUrl, setDownloadUrl] = useState("");
  const [downloadName, setDownloadName] = useState("upscaled.png");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // Free-plan daily upscale quota (H1, 2026-12-07): 50/day for Free,
  // unlimited for paid/owner — enforced server-side through the
  // check_upscale_use / record_upscale_use RPCs (same counter the
  // Windows desktop app uses). The gate runs in gatedUpscale below,
  // so every upscale path (file, sample, button) is counted once.
  const quota = useUpscaleDailyQuota();

  const sharpenCanvas = (canvas: HTMLCanvasElement) => {
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const { width: w, height: h } = canvas;
    const src = ctx.getImageData(0, 0, w, h);
    const dst = ctx.createImageData(w, h);
    const s = src.data;
    const d = dst.data;
    const kernel = [0, -1, 0, -1, 5, -1, 0, -1, 0];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        for (let c = 0; c < 3; c++) {
          let v = 0;
          for (let ky = -1; ky <= 1; ky++) {
            for (let kx = -1; kx <= 1; kx++) {
              const px = Math.min(w - 1, Math.max(0, x + kx));
              const py = Math.min(h - 1, Math.max(0, y + ky));
              v += s[(py * w + px) * 4 + c] * kernel[(ky + 1) * 3 + (kx + 1)];
            }
          }
          d[(y * w + x) * 4 + c] = Math.min(255, Math.max(0, v));
        }
        d[(y * w + x) * 4 + 3] = s[(y * w + x) * 4 + 3];
      }
    }
    ctx.putImageData(dst, 0, 0);
  };

  const runUpscale = useCallback((img: HTMLImageElement, f: number, doSharpen: boolean): boolean => {
    const orig = origCanvasRef.current;
    const up = upCanvasRef.current;
    if (!orig || !up) return false;
    const ow = img.width;
    const oh = img.height;
    const nw = ow * f;
    const nh = oh * f;
    if (nw > MAX_SIDE || nh > MAX_SIDE || nw * nh > 64_000_000) {
      setError(`That image is too large to upscale ${f}× in the browser (over ${MAX_SIDE}px on a side). Try a smaller factor or a smaller image.`);
      return false;
    }
    setError("");
    setOrigSize(`${ow} × ${oh}`);
    setNewSize(`${nw} × ${nh}`);
    const octx = orig.getContext("2d");
    if (octx) {
      orig.width = ow;
      orig.height = oh;
      octx.drawImage(img, 0, 0);
    }
    const uctx = up.getContext("2d");
    if (uctx) {
      up.width = nw;
      up.height = nh;
      uctx.imageSmoothingEnabled = true;
      uctx.imageSmoothingQuality = "high";
      uctx.drawImage(img, 0, 0, nw, nh);
      if (doSharpen) sharpenCanvas(up);
    }
    setDownloadUrl("");
    return true;
  }, []);

  /**
   * The only upscale entry point: checks the Free daily quota
   * server-side before upscaling, and records one use after a
   * successful upscale. Paid/owner users skip the gate entirely.
   * The plan is read BEFORE the button can act (2026-12-07): while
   * the plan is still loading (planKnown false) the upscale is
   * refused instead of running uncounted on a guess — a failed
   * quota check blocks the upscale (fail closed). A too-large image
   * costs nothing because runUpscale returns false and nothing is
   * recorded.
   */
  const gatedUpscale = useCallback(async (img: HTMLImageElement, f: number, doSharpen: boolean) => {
    if (!quota.planKnown) {
      setError("Checking your plan — please wait a moment, then try again.");
      return;
    }
    if (quota.isFree && quota.userId) {
      const check = await quota.checkLimit();
      if (!check.allowed) {
        setError(`You have reached today's limit of ${check.limit} free image upscales. It resets tomorrow — or upgrade to a paid plan for unlimited upscales.`);
        return;
      }
    }
    const ok = runUpscale(img, f, doSharpen);
    if (ok && quota.isFree && quota.userId) await quota.recordOne();
  }, [quota, runUpscale]);

  const loadImage = useCallback((src: string, name: string) => {
    const img = new Image();
    img.onload = () => {
      imgRef.current = img;
      setHasImage(true);
      setImageName(name);
      setDownloadName(name.replace(/\.[^.]+$/, "") + `-upscaled-${factor}x.png`);
      void gatedUpscale(img, factor, sharpen);
    };
    img.onerror = () => setError("That image could not be read. Please try a JPG or PNG file.");
    img.src = src;
  }, [factor, gatedUpscale, sharpen]);

  const onFile = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Please choose an image file (JPG or PNG).");
      return;
    }
    loadImage(URL.createObjectURL(file), file.name);
  };

  const useSample = () => {
    const c = document.createElement("canvas");
    c.width = 800; c.height = 600;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    const g = ctx.createLinearGradient(0, 0, 800, 600);
    g.addColorStop(0, "#08276a");
    g.addColorStop(0.6, "#4f46e5");
    g.addColorStop(1, "#00adf1");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 800, 600);
    ctx.fillStyle = "rgba(255,255,255,0.18)";
    ctx.beginPath(); ctx.arc(620, 150, 120, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(140, 470, 90, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 52px system-ui, sans-serif";
    ctx.fillText("Team IT", 70, 290);
    ctx.fillText("Creator Studio", 70, 355);
    ctx.font = "22px system-ui, sans-serif";
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.fillText("Sample image — 800 × 600. Try it at 2×, 3× or 4×.", 70, 400);
    loadImage(c.toDataURL("image/png"), "Sample image.png");
  };

  const applySettings = () => {
    const img = imgRef.current;
    if (!img) return;
    setBusy(true);
    setTimeout(() => {
      void gatedUpscale(img, factor, sharpen);
      setBusy(false);
    }, 30);
  };

  const download = () => {
    const up = upCanvasRef.current;
    const img = imgRef.current;
    if (!up || !img) return;
    up.toBlob((blob) => {
      if (!blob) { setError("Could not prepare the download. Please try again."); return; }
      if (downloadUrl) URL.revokeObjectURL(downloadUrl);
      setDownloadUrl(URL.createObjectURL(blob));
    }, "image/png");
  };

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-200 bg-bg px-4 py-3">
        <p className="text-sm font-semibold text-navy">Image Upscaler — enlarge your image, right here</p>
        <p className="mt-1 text-xs text-slate-500">Runs entirely in your browser. Your image is never uploaded. This is high-quality resampling plus sharpening — not AI super-resolution. The Windows desktop app with AI upscaling is available below — Download for Windows, version 1.1.0.</p>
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

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <p className="text-sm font-semibold text-navy">Before {origSize && <span className="font-normal text-slate-500">· {origSize}</span>}</p>
            <div className="mt-2 overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
              <canvas ref={origCanvasRef} className="block h-auto w-full" aria-label="Original image preview" />
            </div>
          </div>
          <div>
            <p className="text-sm font-semibold text-navy">After — upscaled {newSize && <span className="font-normal text-slate-500">· {newSize}</span>}</p>
            <div className="mt-2 overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
              <canvas ref={upCanvasRef} className="block h-auto w-full" aria-label="Upscaled image preview" />
            </div>
          </div>
        </div>
        {!hasImage && <p className="mt-2 text-sm text-slate-600">Choose an image, or try the sample, to see the before / after preview here.</p>}

        <div className="mt-4">
          <p className="text-sm font-semibold text-navy">Upscale size</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {FACTORS.map((f) => (
              <button key={f} type="button" onClick={() => setFactor(f)} aria-pressed={factor === f} className={`rounded-lg border px-4 py-2 text-sm font-semibold ${factor === f ? "border-navy bg-navy text-white" : "border-slate-300 bg-white text-slate-700 hover:bg-bg"}`}>
                {f}× bigger
              </button>
            ))}
          </div>
        </div>

        <label className="mt-4 flex cursor-pointer items-center gap-2 text-sm text-slate-700">
          <input type="checkbox" checked={sharpen} onChange={(e) => setSharpen(e.target.checked)} className="h-4 w-4 accent-[#08276a]" />
          Sharpen after upscaling (crisper edges)
        </label>

        {error && <p className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{error}</p>}

        {quota.isFree && quota.planKnown && (
          <p className="mt-3 text-xs text-slate-500">
            Free plan — today: {quota.used === null ? "—" : quota.used} / {quota.limit} upscales
            {quota.used !== null && quota.used >= quota.limit ? " — limit reached, resets tomorrow." : ""}
          </p>
        )}

        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" onClick={applySettings} disabled={!hasImage || busy || !quota.planKnown} className="rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50">
            {busy ? "Upscaling…" : "Upscale image"}
          </button>
          <button type="button" onClick={download} disabled={!hasImage} className="rounded-lg bg-cyan px-5 py-3 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50">
            Prepare PNG download
          </button>
          {downloadUrl && (
            <a href={downloadUrl} download={downloadName} className="rounded-lg border border-navy bg-white px-5 py-3 text-sm font-semibold text-navy hover:bg-bg">
              Download upscaled PNG ↓
            </a>
          )}
        </div>
        <p className="mt-3 text-xs text-slate-500">Tip: upscaling cannot add detail that was never in the photo — it enlarges cleanly for print and stock use. Check the downloaded file before you submit it anywhere.</p>

        {/* Windows desktop app — Download for Windows (owner, 2026-12-06):
            every contributor can download it whenever they want, Free
            plan included. The app itself enforces sign-in and plan
            limits after install. */}
        <div className="mt-6 rounded-xl border border-navy/20 bg-bg p-4">
          <p className="text-sm font-semibold text-navy">Want the full desktop app?</p>
          <p className="mt-1 text-xs text-slate-600">Version 1.1.0 for Windows 10 and 11 (64-bit). About 146 MB. AI upscaling up to 16×, batch folders, and automatic saving — log in inside the app with the same email and password you use here.</p>
          <a href={DESKTOP_APP_DOWNLOAD_URL} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-2 rounded-lg bg-cyan px-5 py-3 text-sm font-semibold text-white hover:opacity-90">
            Download for Windows
          </a>
        </div>
      </div>
    </div>
  );
}
