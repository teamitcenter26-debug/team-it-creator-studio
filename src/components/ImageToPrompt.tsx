"use client";

import { useEffect, useRef, useState } from "react";
import MetadataStudio from "@/components/MetadataStudio";

const KEY_STORAGE = "itcs_gemini_api_key";
const MAX_API_SIDE = 1024;
const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp"];

const PROMPT_INSTRUCTION = [
  "Look at this image carefully and write a detailed image-generation prompt for it,",
  "suitable for stock and AI image work. Cover the subject, the scene and setting,",
  "the visual style, the lighting, the composition and the mood. Keep the main",
  "prompt to about 80-120 words, written as one flowing paragraph.",
  "After the main prompt, on its own line, write exactly \"Negative prompt:\"",
  "followed by a short negative prompt (things to avoid, e.g. blurry, distorted",
  "hands, watermark, low quality). Do not add any other headings or commentary.",
].join(" ");

/** Draws a small sample scene (mountain lake at sunset) for trying the tool. */
function makeSampleImage(): { dataUrl: string; mime: string } {
  const canvas = document.createElement("canvas");
  canvas.width = 800;
  canvas.height = 600;
  const ctx = canvas.getContext("2d");
  if (!ctx) return { dataUrl: "", mime: "image/png" };
  const sky = ctx.createLinearGradient(0, 0, 0, 420);
  sky.addColorStop(0, "#f59e0b");
  sky.addColorStop(0.6, "#fda4af");
  sky.addColorStop(1, "#bae6fd");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 800, 420);
  ctx.fillStyle = "#fef3c7";
  ctx.beginPath();
  ctx.arc(600, 150, 60, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#475569";
  ctx.beginPath();
  ctx.moveTo(0, 420);
  ctx.lineTo(220, 180);
  ctx.lineTo(430, 420);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#334155";
  ctx.beginPath();
  ctx.moveTo(300, 420);
  ctx.lineTo(540, 140);
  ctx.lineTo(800, 420);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.moveTo(540, 140);
  ctx.lineTo(490, 220);
  ctx.lineTo(590, 220);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#0ea5e9";
  ctx.fillRect(0, 420, 800, 180);
  ctx.fillStyle = "#0369a1";
  ctx.fillRect(0, 420, 800, 6);
  ctx.fillStyle = "#14532d";
  ctx.fillRect(120, 330, 14, 90);
  ctx.beginPath();
  ctx.arc(127, 320, 55, 0, Math.PI * 2);
  ctx.fill();
  return { dataUrl: canvas.toDataURL("image/png"), mime: "image/png" };
}

/** Downscales an image to at most MAX_API_SIDE on a side and returns JPEG base64. */
function prepareForApi(dataUrl: string): Promise<{ mime: string; data: string }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, MAX_API_SIDE / Math.max(img.width, img.height));
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        reject(new Error("Could not read this image."));
        return;
      }
      ctx.drawImage(img, 0, 0, w, h);
      const out = canvas.toDataURL("image/jpeg", 0.85);
      resolve({ mime: "image/jpeg", data: out.split(",")[1] ?? "" });
    };
    img.onerror = () => reject(new Error("Could not read this image."));
    img.src = dataUrl;
  });
}

type ApiImage = { mime: string; data: string };

function splitNegative(text: string): { prompt: string; negative: string } {
  const match = text.match(/\n\s*Negative prompt\s*:\s*([\s\S]*)$/i);
  if (!match) return { prompt: text.trim(), negative: "" };
  return {
    prompt: text.slice(0, match.index ?? 0).trim(),
    negative: (match[1] ?? "").trim(),
  };
}

/**
 * Image to Prompt Generator — a real, working tool.
 * Sends your image to Google Gemini using YOUR OWN Gemini API key,
 * straight from your browser. The key is stored in this browser only
 * (localStorage) — it is never sent to our server and never stored in
 * the site's code. The site has no AI service of its own.
 */
export default function ImageToPrompt() {
  const fileRef = useRef<HTMLInputElement | null>(null);

  const [previewUrl, setPreviewUrl] = useState("");
  const [imageName, setImageName] = useState("");
  const [apiImage, setApiImage] = useState<ApiImage | null>(null);
  const [apiKey, setApiKey] = useState("");
  const [keySaved, setKeySaved] = useState(false);
  const [showKey, setShowKey] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [prompt, setPrompt] = useState("");
  const [negative, setNegative] = useState("");
  const [copied, setCopied] = useState("");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(KEY_STORAGE);
      if (saved) {
        setApiKey(saved);
        setKeySaved(true);
      }
    } catch {
      // localStorage unavailable — the key simply will not be remembered.
    }
  }, []);

  const saveKey = () => {
    const key = apiKey.trim();
    if (!key) {
      setError("Paste your Gemini API key first — get one free from Google AI Studio.");
      return;
    }
    try {
      window.localStorage.setItem(KEY_STORAGE, key);
      setKeySaved(true);
      setError("");
    } catch {
      setError("Could not save the key in this browser — it will still work for this session.");
    }
  };

  const clearKey = () => {
    try {
      window.localStorage.removeItem(KEY_STORAGE);
    } catch {
      // Ignore — the key is already gone from state.
    }
    setApiKey("");
    setKeySaved(false);
    setShowKey(false);
  };

  const loadImageDataUrl = async (dataUrl: string, name: string) => {
    setPreviewUrl(dataUrl);
    setImageName(name);
    setPrompt("");
    setNegative("");
    setError("");
    try {
      const prepared = await prepareForApi(dataUrl);
      setApiImage(prepared);
    } catch {
      setApiImage(null);
      setError("That image could not be read. Please try a JPG, PNG or WebP file.");
    }
  };

  const onFile = (file: File | undefined) => {
    if (!file) return;
    if (!ACCEPTED_TYPES.includes(file.type)) {
      setError("Please choose a JPG, PNG or WebP image.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result ?? "");
      if (dataUrl) void loadImageDataUrl(dataUrl, file.name);
    };
    reader.onerror = () => setError("That image could not be read. Please try another file.");
    reader.readAsDataURL(file);
  };

  const useSample = () => {
    const sample = makeSampleImage();
    if (!sample.dataUrl) {
      setError("Could not create the sample image in this browser.");
      return;
    }
    void loadImageDataUrl(sample.dataUrl, "sample-image.png");
  };

  const generate = async () => {
    setError("");
    setCopied("");
    setPrompt("");
    setNegative("");
    if (!apiImage || !previewUrl) {
      setError("Choose an image first — upload one or try the sample image.");
      return;
    }
    const key = apiKey.trim();
    if (!key) {
      setError("Paste your own Gemini API key first — get one free from Google AI Studio (link below).");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(key)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  { text: PROMPT_INSTRUCTION },
                  { inlineData: { mimeType: apiImage.mime, data: apiImage.data } },
                ],
              },
            ],
            generationConfig: { temperature: 0.7, maxOutputTokens: 1024 },
          }),
        }
      );
      if (!res.ok) {
        let detail = "";
        try {
          const errBody = (await res.json()) as { error?: { message?: string } };
          detail = errBody?.error?.message ?? "";
        } catch {
          detail = "";
        }
        if (res.status === 400) {
          throw new Error(
            "Google rejected this API key. Check the key you pasted — it should start with \"AIza\" — and try again." +
              (detail ? ` (${detail})` : "")
          );
        }
        if (res.status === 429) {
          throw new Error("Google says the key has hit its quota or rate limit. Wait a little and try again, or use another key.");
        }
        if (res.status === 403) {
          throw new Error("Google refused this request for your key. Make sure the Generative Language API is enabled for it in Google AI Studio.");
        }
        throw new Error(`Google returned an error (${res.status}). ${detail}`.trim());
      }
      const data = (await res.json()) as {
        candidates?: { content?: { parts?: { text?: string }[] } }[];
      };
      const text = (data.candidates?.[0]?.content?.parts ?? [])
        .map((p) => p.text ?? "")
        .join("")
        .trim();
      if (!text) {
        throw new Error("Gemini returned no prompt. Try the image again.");
      }
      const split = splitNegative(text);
      setPrompt(split.prompt);
      setNegative(split.negative);
    } catch (e) {
      if (e instanceof TypeError) {
        setError("Could not reach Google — check your internet connection and try again.");
      } else if (e instanceof Error) {
        setError(e.message);
      } else {
        setError("Something went wrong. Please try again.");
      }
    } finally {
      setBusy(false);
    }
  };

  const copyText = async (label: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(label);
      setTimeout(() => setCopied(""), 2000);
    } catch {
      setCopied("");
    }
  };

  const downloadTxt = () => {
    if (!prompt) return;
    const text = [
      `Image prompt:`,
      prompt,
      ``,
      ...(negative ? [`Negative prompt:`, negative, ``] : []),
      `Image: ${imageName || "sample image"}`,
    ].join("\n");
    const blob = new Blob([text], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "image-prompt.txt";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-200 bg-bg px-4 py-3">
        <p className="text-sm font-semibold text-navy">Image to Prompt Generator — describe your image with AI</p>
        <p className="mt-1 text-xs text-slate-500">
          Uses your own Google Gemini API key, sent straight from your browser to Google.
          The site has no AI service of its own, never sees your key, and the key is stored in this browser only.
        </p>
      </div>

      <div className="p-4 sm:p-6">
        <p className="text-sm font-semibold text-navy">1. Your image</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <button type="button" onClick={() => fileRef.current?.click()} className="rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navyDark">
            Upload image
          </button>
          <button type="button" onClick={useSample} className="rounded-lg border border-navy bg-white px-5 py-3 text-sm font-semibold text-navy hover:bg-bg">
            Try a sample image
          </button>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(e) => {
            onFile(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        {previewUrl && (
          <div className="mt-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={previewUrl} alt="Your uploaded image" className="max-h-72 w-auto max-w-full rounded-lg border border-slate-200" />
            <p className="mt-2 text-xs text-slate-500">{imageName}</p>
          </div>
        )}
        {!previewUrl && <p className="mt-2 text-sm text-slate-600">Choose a JPG, PNG or WebP image, or try the sample, to see a preview here.</p>}

        <p className="mt-6 text-sm font-semibold text-navy">2. Your own Gemini API key</p>
        <p className="mt-1 text-xs text-slate-500">
          Get a free key from Google AI Studio —{" "}
          <a href="https://aistudio.google.com" target="_blank" rel="noreferrer" className="font-semibold text-cyan-dark hover:underline">
            aistudio.google.com
          </a>{" "}
          — then paste it here. It stays in this browser only and is never sent to our server.
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          <input
            type={showKey ? "text" : "password"}
            value={apiKey}
            onChange={(e) => {
              setApiKey(e.target.value);
              setKeySaved(false);
            }}
            placeholder="AIza… — your Gemini API key"
            autoComplete="off"
            className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700"
          />
          <button type="button" onClick={() => setShowKey((v) => !v)} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-bg">
            {showKey ? "Hide key" : "Show key"}
          </button>
          <button type="button" onClick={saveKey} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-bg">
            Save key in this browser
          </button>
          {keySaved && (
            <button type="button" onClick={clearKey} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-bg">
              Remove key
            </button>
          )}
        </div>
        {keySaved && <p className="mt-2 text-xs font-medium text-green-700">Key saved in this browser. Nothing is sent to our server.</p>}

        {error && <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{error}</p>}

        <button type="button" onClick={() => void generate()} disabled={busy} className="mt-4 rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-60">
          {busy ? "Generating prompt…" : "Generate prompt"}
        </button>
        <p className="mt-2 text-xs text-slate-500">The image and your key go straight from your browser to Google Gemini. No call is made until you press Generate prompt.</p>

        {prompt && (
          <div className="mt-6 space-y-5 border-t border-slate-200 pt-6">
            <div>
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold text-navy">Image prompt</p>
                <button type="button" onClick={() => void copyText("prompt", prompt)} className="rounded-lg border border-slate-300 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-bg">
                  {copied === "prompt" ? "Copied ✓" : "Copy prompt"}
                </button>
              </div>
              <p className="mt-2 whitespace-pre-wrap rounded-lg bg-bg px-3 py-2 text-sm leading-relaxed text-slate-700">{prompt}</p>
            </div>

            {negative && (
              <div>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-navy">Negative prompt</p>
                  <button type="button" onClick={() => void copyText("negative", negative)} className="rounded-lg border border-slate-300 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-bg">
                    {copied === "negative" ? "Copied ✓" : "Copy negative prompt"}
                  </button>
                </div>
                <p className="mt-2 whitespace-pre-wrap rounded-lg bg-bg px-3 py-2 text-sm leading-relaxed text-slate-700">{negative}</p>
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void copyText("all", negative ? `Prompt: ${prompt}\n\nNegative prompt: ${negative}` : prompt)}
                className="rounded-lg bg-cyan px-5 py-3 text-sm font-semibold text-white hover:opacity-90"
              >
                {copied === "all" ? "Copied all ✓" : "Copy all"}
              </button>
              <button type="button" onClick={downloadTxt} className="rounded-lg border border-navy bg-white px-5 py-3 text-sm font-semibold text-navy hover:bg-bg">
                Download as .txt ↓
              </button>
            </div>
            <p className="text-xs text-slate-500">The prompt is a suggestion from your own Gemini key — review every word before you use it, and remember the AI Disclaimer below.</p>
          </div>
        )}
      </div>
    </div>
  );
}

/** Tab switcher for the /metadata-generator page: Metadata Generator + Image to Prompt Generator. */
export function MetadataToolTabs() {
  const [tab, setTab] = useState<"metadata" | "prompt">("metadata");
  const tabButton = (active: boolean) =>
    `rounded-lg border px-4 py-2 text-sm font-semibold ${
      active ? "border-navy bg-navy text-white" : "border-slate-300 bg-white text-slate-700 hover:bg-bg"
    }`;
  return (
    <div>
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Generator tools">
        <button type="button" role="tab" aria-selected={tab === "metadata"} onClick={() => setTab("metadata")} className={tabButton(tab === "metadata")}>
          Metadata Generator
        </button>
        <button type="button" role="tab" aria-selected={tab === "prompt"} onClick={() => setTab("prompt")} className={tabButton(tab === "prompt")}>
          Image to Prompt Generator
        </button>
      </div>
      <div className="mt-6">{tab === "metadata" ? <MetadataStudio /> : <ImageToPrompt />}</div>
    </div>
  );
}
