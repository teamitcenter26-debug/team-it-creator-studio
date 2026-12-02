"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import SectionHeading from "@/components/SectionHeading";
import { getSupabase } from "@/lib/supabase/client";

/**
 * Remove Background — full tool (owner, 2026-12-02, voice call).
 *
 * KEY: the contributor's OWN Gemini API key — the SAME key they use
 * for Generate Prompt in the trackers (localStorage
 * itcs_tracker_api_key). Save it once here and it works in the
 * trackers too, and vice versa. The key is never put in code, never
 * sent to our servers and never stored in Supabase — the browser calls
 * Google Gemini directly, and the contributor pays Google for their
 * own usage (Gemini's free tier covers this). Switched from OpenAI to
 * Gemini on the owner's instruction (voice call, 2026-12-02 ~19:26):
 * the tool previously called OpenAI POST /v1/images/edits
 * (gpt-image-2.5-sunburst) with the contributor's own OpenAI key.
 *
 * HONEST LIMIT — GEMINI CANNOT RETURN TRANSPARENCY (verified
 * 2026-12-02 against Google's docs and independent sources): Gemini's
 * image models output opaque RGB PNGs only — there is no transparent
 * background option, no alpha channel, and no background parameter.
 * Asking for "transparent" just gets the background painted in (often
 * white, grey, or even a fake checkerboard drawn as pixels). So this
 * tool recovers the alpha channel ITSELF, in the browser, with the
 * two-pass difference matte that production Gemini tools use: Gemini
 * renders the subject twice — once on a pure solid WHITE background,
 * once on a pure solid BLACK background, same seed — and the browser
 * compares the two frames pixel by pixel. Where the two frames match,
 * the pixel is opaque subject; where they differ, it is background,
 * and the difference gives the alpha. The subject colour is recovered
 * from the black-background frame. This is best-effort, NOT verified
 * live: no real Gemini key was available on this VM, so the owner
 * must try it once with his own key. Known risks: the two renders can
 * drift slightly (the model redraws the subject each time), which
 * shows as a faint fringe at the edges; a subject that is itself
 * white-on-white or black-on-black mattes less cleanly. If the second
 * (black) pass fails, the tool falls back to the white-background
 * render and says so plainly — the download is then an opaque PNG on
 * a plain white background, NOT a transparent cut-out.
 *
 * Model: gemini-2.5-flash-image (Nano Banana) via the classic
 * :generateContent REST endpoint, generationConfig.responseModalities
 * ["TEXT", "IMAGE"], imageConfig.aspectRatio set to the supported
 * ratio closest to the upload. Output is capped at ~1024px on the long
 * edge (the model's 1K cap) — the 4x download is 4x that. All Gemini
 * outputs carry an invisible SynthID watermark.
 *
 * Input: png / jpg / webp, under 20 MB (Gemini's inline-data limit —
 * the old 50 MB was OpenAI's). The upload is re-encoded to JPEG
 * (long edge capped at 2048px) before sending, so the base64 payload
 * stays well under the limit.
 *
 * ANY SIZE / ANY ASPECT RATIO (owner, 2026-12-02): square, landscape
 * and portrait are all accepted — no fixed aspect, no crop to square.
 * The requested aspect ratio is the supported Gemini ratio closest to
 * the upload, so square stays square, landscape stays landscape,
 * portrait stays portrait. The 4x upscale, the align and the download
 * then keep that same aspect ratio: 4x means 4x width AND 4x height
 * of the processed image.
 *
 * 4x UPSCALE (owner, 2026-12-02): the download is the processed
 * image upscaled 4x. Method: canvas-based high-quality smoothing
 * resample (imageSmoothingQuality "high") at download time — NOT AI
 * super-resolution. The desktop app's ESRGAN models cannot run in a
 * browser, and Gemini cannot output 4x arbitrary sizes, so canvas
 * resampling is the honest in-browser method. The preview stays at 1x
 * for speed; the download canvas is built at 4x with the same align
 * shift, so what you see is what you download, only bigger.
 *
 * Gating: login only at this component; the page wraps the tool in
 * ToolGate paidOnly, so a paid plan is required. Signed-out visitors
 * see the same locked screen wording as the other tools.
 *
 * Align: Left / Center / Right shifts the cut-out horizontally by
 * 20% of the canvas width (0 in the centre); the preview canvas is
 * exactly what the Download button exports, as a transparent PNG
 * (or, on the white-background fallback, an opaque PNG).
 * NOT live-tested: no real Gemini key was available on this VM, so
 * the API call path is code-verified only (tsc + build) — the owner
 * must try it once with his own key.
 */

const KEY_STORAGE = "itcs_tracker_api_key"; // same Gemini key as tracker Generate Prompt
const GEMINI_IMAGE_MODEL = "gemini-2.5-flash-image"; // Nano Banana
const GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_IMAGE_MODEL}:generateContent`;
const API_TIMEOUT_MS = 60000; // one Gemini call may run at most 60 seconds
const MAX_FILE_BYTES = 20 * 1024 * 1024; // 20 MB — Gemini's inline-data limit
const MAX_API_SIDE = 2048; // input re-encoded to JPEG, long edge capped here
const ACCEPTED_TYPES = ["image/png", "image/jpeg", "image/webp"];
const ALIGN_SHIFT = 0.2; // align shift = 20% of the canvas width

// Gemini imageConfig aspect ratios (the only values the API accepts).
const ASPECT_RATIOS = ["1:1", "2:3", "3:2", "3:4", "4:3", "4:5", "5:4", "9:16", "16:9", "21:9"] as const;

type Align = "left" | "center" | "right";
type Status = "idle" | "removing" | "done" | "error";

function readSavedKey(): string | null {
  try {
    const raw = window.localStorage.getItem(KEY_STORAGE);
    return raw && raw.trim() ? raw.trim() : null;
  } catch {
    return null;
  }
}

function maskKey(key: string): string {
  if (key.length <= 8) return "••••••••";
  return `${key.slice(0, 3)}••••••••${key.slice(-4)}`;
}

/** The supported Gemini aspect ratio closest to the uploaded image. */
function aspectRatioForImage(w: number, h: number): string {
  const ratio = w / h;
  let best = "1:1";
  let bestDiff = Number.POSITIVE_INFINITY;
  for (const r of ASPECT_RATIOS) {
    const [a, b] = r.split(":").map(Number);
    const diff = Math.abs(a / b - ratio);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = r;
    }
  }
  return best;
}

/** Re-encodes the upload to JPEG (long edge capped at 2048px) for the Gemini call. */
function prepareImageForGemini(file: File): Promise<{ mime: string; data: string }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const scale = Math.min(1, MAX_API_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
      const w = Math.max(1, Math.round(img.naturalWidth * scale));
      const h = Math.max(1, Math.round(img.naturalHeight * scale));
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        reject(new Error("Could not read this image."));
        return;
      }
      ctx.drawImage(img, 0, 0, w, h);
      const out = canvas.toDataURL("image/jpeg", 0.92);
      resolve({ mime: "image/jpeg", data: out.split(",")[1] ?? "" });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not read this image."));
    };
    img.src = url;
  });
}

function promptFor(background: "white" | "black"): string {
  const colour = background === "white" ? "pure solid white (#FFFFFF)" : "pure solid black (#000000)";
  return (
    `Keep the main subject of this image exactly as it is — same shape, same colours, same details, do not redraw it, do not move it, do not change its size or position. ` +
    `Replace the entire background with a ${colour} background: completely uniform and flat, no shadow, no gradient, no texture, no objects, no halo around the subject. ` +
    `The subject's edges must stay clean and sharp.`
  );
}

/**
 * One Gemini image edit: the uploaded image + a prompt to put the
 * subject on a pure solid background. Returns the rendered image as a
 * data URL. Throws plain-language errors for bad keys (400), quota
 * (429), overload (503) and forbidden (403).
 */
async function editWithGemini(
  key: string,
  image: { mime: string; data: string },
  background: "white" | "black",
  aspectRatio: string,
  seed: number
): Promise<string> {
  let res: Response;
  try {
    res = await fetch(`${GEMINI_URL}?key=${encodeURIComponent(key)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: promptFor(background) },
              { inlineData: { mimeType: image.mime, data: image.data } },
            ],
          },
        ],
        generationConfig: {
          responseModalities: ["TEXT", "IMAGE"],
          imageConfig: { aspectRatio },
          seed,
        },
      }),
      signal: AbortSignal.timeout(API_TIMEOUT_MS),
    });
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") {
      throw new Error("Google took too long to answer. Try again.");
    }
    throw e;
  }
  const data: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const detail =
      (data as { error?: { message?: string } } | null)?.error?.message ?? "";
    if (res.status === 400) {
      throw new Error(
        'Google rejected this API key. Check the key you pasted — it should start with "AIza" — and try again.' +
          (detail ? ` (${detail})` : "")
      );
    }
    if (res.status === 429) {
      throw new Error("Google says the key has hit its quota or rate limit. Wait a little and try again, or use another key.");
    }
    if (res.status === 503) {
      throw new Error("Google says this model is overloaded right now. Please wait a little and try again.");
    }
    if (res.status === 403) {
      throw new Error("Google refused this request for your key. Make sure the Generative Language API is enabled for it in Google AI Studio.");
    }
    throw new Error(`Google returned an error (${res.status}). ${detail}`.trim());
  }
  const parts = (data as { candidates?: { content?: { parts?: { inlineData?: { mimeType?: string; data?: string } }[] } }[] } | null)
    ?.candidates?.[0]?.content?.parts;
  const imagePart = (parts ?? []).find((p) => p.inlineData?.data);
  if (!imagePart?.inlineData?.data) {
    throw new Error("Gemini did not return an image. Please try again.");
  }
  const mime = imagePart.inlineData.mimeType || "image/png";
  return `data:${mime};base64,${imagePart.inlineData.data}`;
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not read the image Gemini returned."));
    img.src = url;
  });
}

/**
 * Two-pass difference matte: the subject rendered on pure white and on
 * pure black, compared pixel by pixel. Where the two frames match the
 * pixel is opaque subject; where they differ it is background, and the
 * difference gives the alpha. Subject colour is recovered from the
 * black frame (observed = colour × alpha on black). A small noise
 * threshold absorbs the model's redraw wobble between the two passes.
 * Returns a transparent PNG data URL.
 */
async function differenceMatte(whiteUrl: string, blackUrl: string): Promise<string> {
  const [whiteImg, blackImg] = await Promise.all([loadImage(whiteUrl), loadImage(blackUrl)]);
  const w = whiteImg.naturalWidth;
  const h = whiteImg.naturalHeight;
  const whiteCanvas = document.createElement("canvas");
  whiteCanvas.width = w;
  whiteCanvas.height = h;
  const blackCanvas = document.createElement("canvas");
  blackCanvas.width = w;
  blackCanvas.height = h;
  const wctx = whiteCanvas.getContext("2d");
  const bctx = blackCanvas.getContext("2d");
  if (!wctx || !bctx) throw new Error("Could not prepare the transparent cut-out.");
  wctx.drawImage(whiteImg, 0, 0, w, h);
  bctx.drawImage(blackImg, 0, 0, w, h);
  const whiteData = wctx.getImageData(0, 0, w, h);
  const blackData = bctx.getImageData(0, 0, w, h);
  const out = wctx.createImageData(w, h);
  const wp = whiteData.data;
  const bp = blackData.data;
  const op = out.data;
  for (let i = 0; i < wp.length; i += 4) {
    const d = Math.max(
      Math.abs(wp[i]! - bp[i]!),
      Math.abs(wp[i + 1]! - bp[i + 1]!),
      Math.abs(wp[i + 2]! - bp[i + 2]!)
    );
    let a: number;
    if (d <= 8) a = 255; // frames match — opaque subject
    else if (d >= 247) a = 0; // full white-vs-black difference — background
    else a = Math.round(255 * (1 - (d - 8) / (247 - 8)));
    if (a === 0) {
      op[i] = 0;
      op[i + 1] = 0;
      op[i + 2] = 0;
      op[i + 3] = 0;
    } else {
      // Un-premultiply from the black frame: observed = colour × alpha.
      op[i] = Math.min(255, Math.round((bp[i]! * 255) / a));
      op[i + 1] = Math.min(255, Math.round((bp[i + 1]! * 255) / a));
      op[i + 2] = Math.min(255, Math.round((bp[i + 2]! * 255) / a));
      op[i + 3] = a;
    }
  }
  wctx.putImageData(out, 0, 0);
  return whiteCanvas.toDataURL("image/png");
}

/** Draw the result at the given size, shifted left/center/right. */
function drawAligned(canvas: HTMLCanvasElement, img: HTMLImageElement, w: number, h: number, align: Align) {
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.clearRect(0, 0, w, h);
  const shift = align === "left" ? -ALIGN_SHIFT * w : align === "right" ? ALIGN_SHIFT * w : 0;
  ctx.drawImage(img, shift, 0, w, h);
}

export default function RemoveBackgroundTool() {
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [apiKey, setApiKey] = useState<string | null>(null);
  const [keyInput, setKeyInput] = useState("");
  const [editingKey, setEditingKey] = useState(false);
  const [keyNote, setKeyNote] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [originalUrl, setOriginalUrl] = useState<string | null>(null);
  const [originalName, setOriginalName] = useState("");
  const [originalDims, setOriginalDims] = useState<{ w: number; h: number } | null>(null);
  const [resultDims, setResultDims] = useState<{ w: number; h: number } | null>(null);
  const [resultTransparent, setResultTransparent] = useState(true);
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState("");
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [align, setAlign] = useState<Align>("center");
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const resultImgRef = useRef<HTMLImageElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Login-only gate: session check only, no plan check (owner's call).
  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) {
      setSignedIn(false);
      return;
    }
    supabase.auth.getSession().then(({ data }) => {
      setSignedIn(Boolean(data.session?.user));
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setSignedIn(Boolean(session?.user));
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    setApiKey(readSavedKey());
  }, []);

  // Load the returned image once, then draw the 1x preview canvas
  // from it at the result's own size and aspect ratio.
  useEffect(() => {
    if (!resultUrl) return;
    const img = new Image();
    img.onload = () => {
      resultImgRef.current = img;
      setResultDims({ w: img.naturalWidth, h: img.naturalHeight });
    };
    img.src = resultUrl;
  }, [resultUrl]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const img = resultImgRef.current;
    if (!canvas || !img || !resultDims) return;
    drawAligned(canvas, img, resultDims.w, resultDims.h, align);
  }, [resultUrl, resultDims, align]);

  function saveKey() {
    const value = keyInput.trim();
    if (!value) {
      setKeyNote("Paste your Gemini API key first.");
      return;
    }
    try {
      window.localStorage.setItem(KEY_STORAGE, value);
    } catch {
      setKeyNote("Could not save the key in this browser.");
      return;
    }
    setApiKey(value);
    setKeyInput("");
    setEditingKey(false);
    setKeyNote("Key saved in this browser.");
  }

  function removeKey() {
    try {
      window.localStorage.removeItem(KEY_STORAGE);
    } catch {
      // Key stays in memory only in this case; clear it anyway.
    }
    setApiKey(null);
    setKeyInput("");
    setEditingKey(false);
    setKeyNote("Key removed from this browser.");
  }

  async function startRemoval(nextFile: File, key: string, dims: { w: number; h: number }) {
    setStatus("removing");
    setError("");
    setResultUrl(null);
    setResultDims(null);
    resultImgRef.current = null;
    setResultTransparent(true);
    setAlign("center");
    try {
      const image = await prepareImageForGemini(nextFile);
      const aspectRatio = aspectRatioForImage(dims.w, dims.h);
      // One seed for both passes, so the two renders match as closely
      // as the model allows — the matte depends on them lining up.
      const seed = Math.floor(Math.random() * 1000000);
      const whiteUrl = await editWithGemini(key, image, "white", aspectRatio, seed);
      try {
        const blackUrl = await editWithGemini(key, image, "black", aspectRatio, seed);
        const cutout = await differenceMatte(whiteUrl, blackUrl);
        setResultUrl(cutout);
        setResultTransparent(true);
      } catch {
        // Second pass failed: fall back to the white-background render
        // and say so plainly instead of failing the whole removal.
        setResultUrl(whiteUrl);
        setResultTransparent(false);
      }
      setStatus("done");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Background removal failed. Please try again.");
      setStatus("error");
    }
  }

  async function onFileChosen(chosen: File | null) {
    setError("");
    if (!chosen) return;
    if (!ACCEPTED_TYPES.includes(chosen.type)) {
      setError("Please choose a PNG, JPG or WebP image.");
      return;
    }
    if (chosen.size > MAX_FILE_BYTES) {
      setError("This image is larger than 20 MB — Gemini accepts images up to 20 MB.");
      return;
    }
    if (!apiKey) {
      setError("Add your Gemini API key above first — the tool cannot run without it.");
      return;
    }
    const url = URL.createObjectURL(chosen);
    setOriginalUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return url;
    });
    setFile(chosen);
    setOriginalName(chosen.name.replace(/\.[^.]+$/, "") || "image");
    let dims: { w: number; h: number };
    try {
      dims = await loadImageDims(url);
    } catch {
      setError("Could not read this image. Please try another file.");
      return;
    }
    setOriginalDims(dims);
    startRemoval(chosen, apiKey, dims);
  }

  function loadImageDims(url: string): Promise<{ w: number; h: number }> {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve({ w: img.naturalWidth, h: img.naturalHeight });
      img.onerror = () => reject(new Error("Could not read this image."));
      img.src = url;
    });
  }

  function downloadResult() {
    const img = resultImgRef.current;
    const dims = resultDims;
    if (!img || !dims) return;
    // 4x export: a fresh canvas at 4x the processed size, same aspect
    // ratio, same align shift — canvas high-quality smoothing resample.
    const canvas = document.createElement("canvas");
    const w4 = dims.w * 4;
    const h4 = dims.h * 4;
    canvas.width = w4;
    canvas.height = h4;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      setError("Could not prepare the download. Please try again.");
      return;
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    drawAligned(canvas, img, w4, h4, align);
    canvas.toBlob((blob) => {
      if (!blob) {
        setError("Could not prepare the download. Please try again.");
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = resultTransparent
        ? `${originalName || "image"}-no-bg-4x.png`
        : `${originalName || "image"}-white-bg-4x.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }, "image/png");
  }

  function resetAll() {
    setOriginalUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    setFile(null);
    setOriginalName("");
    setOriginalDims(null);
    setResultUrl(null);
    setResultDims(null);
    resultImgRef.current = null;
    setResultTransparent(true);
    setStatus("idle");
    setError("");
    setAlign("center");
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  if (signedIn === null) {
    return (
      <div className="mx-auto max-w-md">
        <p className="text-sm text-slate-600">Checking your login…</p>
      </div>
    );
  }

  if (!signedIn) {
    return (
      <div className="mx-auto max-w-md">
        <SectionHeading align="left" eyebrow="Remove Background" title="This tool is locked" description="Sign in to continue." />
        <div className="mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <p className="text-sm text-slate-600">This tool is for contributors. Log in to use it.</p>
          <Link href="/login?next=%2Fremove-background" className="mt-4 inline-block rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navyDark">Login →</Link>
          <p className="mt-3 text-sm text-slate-600">No account yet? <Link className="font-semibold text-cyan-dark hover:underline" href="/signup">Sign up free →</Link></p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      {/* 1 — the contributor's own Gemini API key (browser only). */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold text-navy">Your Gemini API key</h2>
        <p className="mt-2 text-sm text-slate-600">
          This tool uses your own Gemini API key — the same key you use for Generate Prompt in the trackers.
          The key stays in this browser only — it is never sent to our servers and never stored in our
          database. The tool calls Google Gemini directly from your browser, and you pay Google for your own
          usage.
        </p>
        <p className="mt-3 text-sm">
          <a href="https://aistudio.google.com" target="_blank" rel="noopener noreferrer" className="font-semibold text-cyan-dark hover:underline">Get a Gemini key from Google AI Studio →</a>
          <span className="text-slate-600"> (opens Google AI Studio in a new tab — copy your key from there and paste it below).</span>
        </p>
        {apiKey && !editingKey ? (
          <div className="mt-4">
            <p className="text-sm text-slate-600">
              Key saved in this browser: <strong className="text-navy">{maskKey(apiKey)}</strong>
            </p>
            <div className="mt-3 flex gap-2">
              <button type="button" onClick={() => { setEditingKey(true); setKeyInput(""); setKeyNote(""); }} className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-navy hover:bg-bg">Change key</button>
              <button type="button" onClick={removeKey} className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-navy hover:bg-bg">Remove key</button>
            </div>
          </div>
        ) : (
          <div className="mt-4">
            <label htmlFor="removebg-api-key" className="block text-sm font-semibold text-navy">Gemini API key</label>
            <input
              id="removebg-api-key"
              type="password"
              value={keyInput}
              onChange={(e) => setKeyInput(e.target.value)}
              placeholder="AIza…"
              autoComplete="off"
              className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate"
            />
            <div className="mt-3 flex gap-2">
              <button type="button" onClick={saveKey} className="rounded-lg bg-navy px-5 py-2 text-sm font-semibold text-white hover:bg-navyDark">Save key</button>
              {apiKey && (
                <button type="button" onClick={() => { setEditingKey(false); setKeyInput(""); setKeyNote(""); }} className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-navy hover:bg-bg">Cancel</button>
              )}
            </div>
          </div>
        )}
        {keyNote && <p className="mt-3 text-sm text-slate-600">{keyNote}</p>}
      </section>

      {/* 2 — upload; the background is removed automatically. */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold text-navy">Upload an image</h2>
        <p className="mt-2 text-sm text-slate-600">
          Choose a PNG, JPG or WebP image (up to 20 MB) — any size, square, landscape or portrait. The
          background is removed automatically after upload.
        </p>
        {!apiKey && (
          <p className="mt-3 rounded-lg bg-bg px-4 py-3 text-sm text-slate-600">
            Add your Gemini API key above first — the tool cannot run without it.
          </p>
        )}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          disabled={!apiKey || status === "removing"}
          onChange={(e) => onFileChosen(e.target.files?.[0] ?? null)}
          className="mt-4 w-full text-sm text-slate-700 disabled:opacity-50"
        />
        {file && originalUrl && (
          <div className="mt-4 flex items-start gap-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={originalUrl} alt="Uploaded image" className="h-24 w-24 rounded-lg border border-slate-200 object-cover" />
            <div>
              <p className="text-sm font-semibold text-navy">{file.name}</p>
              <button type="button" onClick={resetAll} disabled={status === "removing"} className="mt-2 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold text-navy hover:bg-bg disabled:opacity-50">Upload another image</button>
            </div>
          </div>
        )}
        {status === "removing" && (
          <p className="mt-4 text-sm font-semibold text-navy">Removing background… Gemini renders the subject twice (white, then black) to recover the transparent cut-out — please wait.</p>
        )}
        {status === "error" && error && (
          <p className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
        )}
      </section>

      {/* 3 — preview with align, then download the transparent PNG. */}
      {resultUrl && (
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-navy">Result</h2>
          {resultTransparent ? (
            <p className="mt-2 text-sm text-slate-600">
              The background is removed. Choose where the subject sits, then download — the download is exactly
              what you see here, upscaled 4x, as a transparent PNG.
            </p>
          ) : (
            <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
              Gemini could not return a transparent cut-out this time, so this download has a plain white
              background instead of transparency. Choose where the subject sits, then download — the download
              is exactly what you see here, upscaled 4x, as a PNG on a white background. Try again, or try
              another image, if you need a transparent cut-out.
            </p>
          )}
          {originalDims && resultDims && (
            <p className="mt-2 text-sm text-slate-600">
              Original: {originalDims.w} × {originalDims.h} · Processed: {resultDims.w} × {resultDims.h} ·
              Download (4x): {resultDims.w * 4} × {resultDims.h * 4}
            </p>
          )}
          <div
            className="mt-4 overflow-auto rounded-lg border border-slate-200 p-2"
            style={{ backgroundImage: "conic-gradient(#e2e8f0 25%, #ffffff 0 50%, #e2e8f0 0 75%, #ffffff 0)", backgroundSize: "20px 20px" }}
          >
            <canvas ref={canvasRef} className="mx-auto block h-auto max-h-[480px] max-w-full" />
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-navy">Align:</span>
            {(["left", "center", "right"] as Align[]).map((a) => (
              <button
                key={a}
                type="button"
                onClick={() => setAlign(a)}
                aria-pressed={align === a}
                className={`rounded-lg px-4 py-2 text-sm font-semibold ${align === a ? "bg-navy text-white" : "border border-slate-300 bg-white text-navy hover:bg-bg"}`}
              >
                {a === "left" ? "Left" : a === "center" ? "Center" : "Right"}
              </button>
            ))}
          </div>
          <button type="button" onClick={downloadResult} className="mt-4 rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navyDark">Download PNG (4x) ↓</button>
        </section>
      )}
    </div>
  );
}
