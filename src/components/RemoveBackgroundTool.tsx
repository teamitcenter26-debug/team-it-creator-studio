"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import SectionHeading from "@/components/SectionHeading";
import { getSupabase } from "@/lib/supabase/client";

/**
 * Remove Background — full tool (owner, 2026-12-02, voice call).
 *
 * The contributor's OWN OpenAI API key, stored in this browser only
 * (localStorage itcs_removebg_api_key), following the trackers' key
 * pattern (itcs_tracker_api_key). The key is never put in code, never
 * sent to our servers and never stored in Supabase — the browser calls
 * OpenAI directly, and the contributor pays OpenAI for their own usage.
 *
 * Removal: POST https://api.openai.com/v1/images/edits (multipart),
 * model gpt-image-1.5's successor gpt-image-2.5-sunburst — OpenAI's
 * API reference says gpt-image-1 was shut down on 2026-10-23 and to
 * use gpt-image-2.5-sunburst or gpt-image-2.5-flare instead.
 * background="transparent" + output_format="png" + a prompt that also
 * asks for a fully transparent background (the parameter alone is not
 * always honoured). gpt-image models always return base64 (b64_json).
 * Input: png / webp / jpg, under 50 MB (OpenAI's documented limit).
 *
 * ANY SIZE / ANY ASPECT RATIO (owner, 2026-12-02): square, landscape
 * and portrait are all accepted — no fixed aspect, no crop to square.
 * The requested OpenAI output size keeps the uploaded aspect ratio
 * (long edge capped at 1536px, sides rounded to multiples of 16,
 * aspect clamped to 1:3–3:1, per the edits endpoint's rules for
 * arbitrary resolutions). The 4x upscale, the align and the download
 * then keep that same aspect ratio: 4x means 4x width AND 4x height
 * of the processed image.
 *
 * 4x UPSCALE (owner, 2026-12-02): the download is the processed
 * image upscaled 4x. Method: canvas-based high-quality smoothing
 * resample (imageSmoothingQuality "high") at download time — NOT AI
 * super-resolution. The desktop app's ESRGAN models cannot run in a
 * browser, and OpenAI cannot output 4x arbitrary sizes, so canvas
 * resampling is the honest in-browser method. The preview stays at 1x
 * for speed; the download canvas is built at 4x with the same align
 * shift, so what you see is what you download, only bigger.
 *
 * Gating: login only, NO plan gate (owner's call for now — the
 * contributor pays their own OpenAI usage with their own key). If the
 * owner later wants it paid-only, wrap the tool in ToolGate with
 * paidOnly like Script Collection. Signed-out visitors see the same
 * locked screen wording as the other tools.
 *
 * Align: Left / Center / Right shifts the cut-out horizontally by
 * 20% of the canvas width (0 in the centre); the preview canvas is
 * exactly what the Download button exports, as a transparent PNG.
 * NOT live-tested: no real OpenAI key was available on this VM, so
 * the API call path is code-verified only (tsc + build) — the owner
 * must try it once with his own key.
 */

const KEY_STORAGE = "itcs_removebg_api_key";
const OPENAI_EDITS_URL = "https://api.openai.com/v1/images/edits";
const MODEL = "gpt-image-2.5-sunburst";
const MAX_FILE_BYTES = 50 * 1024 * 1024; // 50 MB — OpenAI's documented input limit
const ACCEPTED_TYPES = ["image/png", "image/jpeg", "image/webp"];
const ALIGN_SHIFT = 0.2; // align shift = 20% of the canvas width

const REMOVE_PROMPT =
  "Remove the background completely. Keep the main subject exactly as it is — same shape, same colours, same details, do not redraw it. The background must be fully transparent, with clean sharp edges around the subject and no shadow, no halo and no leftover background.";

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

async function removeBackground(file: File, key: string, size: string): Promise<string> {
  const form = new FormData();
  form.append("image", file);
  form.append("prompt", REMOVE_PROMPT);
  form.append("model", MODEL);
  form.append("background", "transparent");
  form.append("output_format", "png");
  form.append("size", size);
  const res = await fetch(OPENAI_EDITS_URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}` },
    body: form,
  });
  const data: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const message =
      (data as { error?: { message?: string } } | null)?.error?.message ||
      `OpenAI returned ${res.status}.`;
    throw new Error(message);
  }
  const b64 = (data as { data?: { b64_json?: string }[] } | null)?.data?.[0]?.b64_json;
  if (!b64) throw new Error("OpenAI did not return an image. Please try again.");
  return `data:image/png;base64,${b64}`;
}

function maskKey(key: string): string {
  if (key.length <= 8) return "••••••••";
  return `${key.slice(0, 3)}••••••••${key.slice(-4)}`;
}

/**
 * Requested OpenAI output size for the uploaded image: keeps the
 * uploaded aspect ratio (long edge capped at 1536px), each side
 * rounded to a multiple of 16, aspect clamped to 1:3–3:1 — the edits
 * endpoint's rules for arbitrary resolutions. Square stays square,
 * landscape stays landscape, portrait stays portrait.
 */
function sizeForImage(w: number, h: number): string {
  const scale = Math.min(1, 1536 / Math.max(w, h));
  let tw = Math.max(16, Math.round((w * scale) / 16) * 16);
  let th = Math.max(16, Math.round((h * scale) / 16) * 16);
  if (tw / th > 3) tw = th * 3;
  if (th / tw > 3) th = tw * 3;
  return `${tw}x${th}`;
}

function loadImageDims(url: string): Promise<{ w: number; h: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ w: img.naturalWidth, h: img.naturalHeight });
    img.onerror = () => reject(new Error("Could not read this image."));
    img.src = url;
  });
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
      setKeyNote("Paste your OpenAI API key first.");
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

  function startRemoval(nextFile: File, key: string, size: string) {
    setStatus("removing");
    setError("");
    setResultUrl(null);
    setResultDims(null);
    resultImgRef.current = null;
    setAlign("center");
    removeBackground(nextFile, key, size)
      .then((url) => {
        setResultUrl(url);
        setStatus("done");
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : "Background removal failed. Please try again.");
        setStatus("error");
      });
  }

  async function onFileChosen(chosen: File | null) {
    setError("");
    if (!chosen) return;
    if (!ACCEPTED_TYPES.includes(chosen.type)) {
      setError("Please choose a PNG, JPG or WebP image.");
      return;
    }
    if (chosen.size > MAX_FILE_BYTES) {
      setError("This image is larger than 50 MB — OpenAI accepts images up to 50 MB.");
      return;
    }
    if (!apiKey) {
      setError("Add your OpenAI API key above first — the tool cannot run without it.");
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
    // Any size, any aspect: the requested OpenAI size keeps the
    // uploaded aspect ratio (see sizeForImage).
    startRemoval(chosen, apiKey, sizeForImage(dims.w, dims.h));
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
      a.download = `${originalName || "image"}-no-bg-4x.png`;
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
      {/* 1 — the contributor's own OpenAI API key (browser only). */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold text-navy">Your OpenAI API key</h2>
        <p className="mt-2 text-sm text-slate-600">
          This tool uses your own ChatGPT (OpenAI) API key. The key stays in this browser only — it is never
          sent to our servers and never stored in our database. The tool calls OpenAI directly from your
          browser, and you pay OpenAI for your own usage.
        </p>
        <p className="mt-3 text-sm">
          <a href="https://platform.openai.com/api-keys" target="_blank" rel="noopener noreferrer" className="font-semibold text-cyan-dark hover:underline">Get your API key from OpenAI →</a>
          <span className="text-slate-600"> (opens ChatGPT&apos;s API key page in a new tab — copy your key from there and paste it below).</span>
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
            <label htmlFor="removebg-api-key" className="block text-sm font-semibold text-navy">OpenAI API key</label>
            <input
              id="removebg-api-key"
              type="password"
              value={keyInput}
              onChange={(e) => setKeyInput(e.target.value)}
              placeholder="sk-…"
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
          Choose a PNG, JPG or WebP image (up to 50 MB) — any size, square, landscape or portrait. The
          background is removed automatically after upload.
        </p>
        {!apiKey && (
          <p className="mt-3 rounded-lg bg-bg px-4 py-3 text-sm text-slate-600">
            Add your OpenAI API key above first — the tool cannot run without it.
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
          <p className="mt-4 text-sm font-semibold text-navy">Removing background… please wait.</p>
        )}
        {status === "error" && error && (
          <p className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
        )}
      </section>

      {/* 3 — preview with align, then download the transparent PNG. */}
      {resultUrl && (
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-navy">Result</h2>
          <p className="mt-2 text-sm text-slate-600">
            The background is removed. Choose where the subject sits, then download — the download is exactly
            what you see here, upscaled 4x, as a transparent PNG.
          </p>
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
