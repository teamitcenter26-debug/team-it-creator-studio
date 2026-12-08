"use client";

import { useRef, useState } from "react";
import MetadataStudio from "@/components/MetadataStudio";
import {
  ACCEPTED_TYPES,
  csvEscape,
  downloadBlob,
  makeSampleImage,
  prepareForApi,
  splitNegative,
  type ApiImage,
} from "@/lib/gemini";
import { callWithProvider, type AiProvider } from "@/lib/mistral";
import { DEFAULT_PLATFORM, getPlatform, type PlatformId } from "@/lib/platforms";
import { useToolDailyQuota } from "@/lib/toolQuota";
import PanelWorkspace from "@/components/PanelWorkspace";
import {
  PlatformSelector,
  PlatformSettings,
  StudioTabs,
  Toggle,
  useActiveProvider,
  useGeminiKey,
  useMistralKey,
  type GeminiKeyState,
  type MistralKeyState,
} from "@/components/StudioControls";
import { useLanguage } from "@/lib/language";

type MediaType = "None / Auto-detect" | "Photo" | "Video" | "Vector" | "Illustration" | "Transparent PNG";
const MEDIA_TYPES: MediaType[] = ["None / Auto-detect", "Photo", "Video", "Vector", "Illustration", "Transparent PNG"];

type PromptFile = {
  id: string;
  name: string;
  dataUrl: string;
  apiImage: ApiImage | null;
  status: "ready" | "generating" | "done" | "error";
  prompt: string;
  negative: string;
  error: string;
};

type Controls = {
  whiteBackground: boolean;
  cameraParams: boolean;
  detailLength: number;
  mediaType: MediaType;
  prefixOn: boolean;
  prefixText: string;
  suffixOn: boolean;
  suffixText: string;
  negativeWords: boolean;
  customInstruction: string;
};

const DEFAULT_CONTROLS: Controls = {
  whiteBackground: false,
  cameraParams: false,
  detailLength: 466,
  mediaType: "None / Auto-detect",
  prefixOn: false,
  prefixText: "",
  suffixOn: false,
  suffixText: "",
  negativeWords: true,
  customInstruction: "",
};

/** Shapes the Gemini instruction from the Generation Controls + platform mode. */
function buildInstruction(c: Controls, platform: PlatformId, aiGenerated: boolean): string {
  const words = Math.max(30, Math.round(c.detailLength / 5));
  const lines: string[] = [
    "Look at this image carefully and write a detailed image-generation prompt for it, suitable for stock and AI image work.",
    `Keep the main prompt to about ${c.detailLength} characters (roughly ${words} words), written as one flowing paragraph.`,
    "Cover the subject, the scene and setting, the visual style, the lighting, the composition and the mood.",
    `The target marketplace is ${getPlatform(platform).name} — write the prompt for that kind of stock asset.`,
  ];
  if (c.mediaType !== "None / Auto-detect") {
    lines.push(`The stock asset type is ${c.mediaType.toLowerCase()} — write the prompt for that kind of asset.`);
  }
  if (c.mediaType === "Transparent PNG") {
    lines.push(
      "The asset is a transparent-background PNG — an isolated subject with no background, made for cut-out use. Write the prompt for a transparent PNG stock asset."
    );
  }
  if (platform === "freepik" && aiGenerated) {
    lines.push("This is an AI-generated image — write the prompt so it works as an AI image prompt.");
  }
  if (c.whiteBackground) {
    lines.push("The subject is isolated on a pure white background — describe it as a clean white-background studio shot.");
  }
  if (c.cameraParams) {
    lines.push("Include camera parameters in the prompt (camera, lens, aperture, shutter speed and ISO) that suit this scene.");
  }
  if (c.negativeWords) {
    lines.push(
      'After the main prompt, on its own line, write exactly "Negative prompt:" followed by a short negative prompt (things to avoid, e.g. blurry, distorted hands, watermark, low quality).'
    );
  } else {
    lines.push("Do not add a negative prompt.");
  }
  if (c.customInstruction.trim()) {
    lines.push(`Extra instruction from the contributor: ${c.customInstruction.trim()}`);
  }
  lines.push("Do not add any other headings or commentary.");
  return lines.join(" ");
}

/**
 * Prompts studio — a real, working tool.
 * Sends each image to your selected AI provider (Google Gemini or
 * Mistral AI) using YOUR OWN API key, straight from your browser.
 * The key is stored in this browser only (localStorage) — it is never
 * sent to our server and never stored in the site's code. The site has
 * no AI service of its own.
 */
export default function ImageToPrompt({
  gemini,
  mistral,
  provider,
  onProviderChange,
  platform,
  setPlatform,
  aiGenerated,
  setAiGenerated,
  onShowMetadata,
}: {
  gemini: GeminiKeyState;
  mistral: MistralKeyState;
  provider: AiProvider;
  onProviderChange: (p: AiProvider) => void;
  platform: PlatformId;
  setPlatform: (id: PlatformId) => void;
  aiGenerated: boolean;
  setAiGenerated: (v: boolean) => void;
  onShowMetadata: () => void;
}) {
  const { t } = useLanguage();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const stopRef = useRef(false);
  /** Sync double-click guard: setBusy(true) alone is not enough, a
      second click can land before React re-renders and disables the
      button. This ref blocks a second generateAll() outright. */
  const busyRef = useRef(false);
  /** Own daily limit (owner, 2026-12-06): Image to Prompt has its OWN
      Free-plan counter — 50 image prompts per day, paid users
      unlimited — separate from the Metadata Generator counter, so
      image prompts no longer eat the metadata quota (H3 fix). */
  const quota = useToolDailyQuota("image-to-prompt");

  const [controls, setControls] = useState<Controls>(DEFAULT_CONTROLS);
  const [files, setFiles] = useState<PromptFile[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [poolNote, setPoolNote] = useState("");
  const [copied, setCopied] = useState("");
  const [dragging, setDragging] = useState(false);
  const [showHowTo, setShowHowTo] = useState(false);
  const [editing, setEditing] = useState<{ id: string; field: "prompt" } | null>(null);
  const [editDraft, setEditDraft] = useState("");

  /** Display label for a media-type option; the option value stays English (it feeds the AI instruction). */
  const mediaTypeLabel = (m: MediaType) =>
    m === "None / Auto-detect"
      ? t("meta.mediaTypeNone")
      : m === "Photo"
        ? t("meta.mediaTypePhoto")
        : m === "Video"
          ? t("meta.mediaTypeVideo")
          : m === "Vector"
            ? t("meta.mediaTypeVector")
            : m === "Illustration"
              ? t("meta.mediaTypeIllustration")
              : t("meta.mediaTypeTransparentPng");

  const setControl = <K extends keyof Controls>(key: K, value: Controls[K]) =>
    setControls((c) => ({ ...c, [key]: value }));

  const resetControls = () => setControls(DEFAULT_CONTROLS);

  const updateFile = (id: string, patch: Partial<PromptFile>) =>
    setFiles((prev) => prev.map((f) => (f.id === id ? { ...f, ...patch } : f)));

  const addDataUrl = (dataUrl: string, name: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    setFiles((prev) => [...prev, { id, name, dataUrl, apiImage: null, status: "ready", prompt: "", negative: "", error: "" }]);
    void prepareForApi(dataUrl)
      .then((prepared) => updateFile(id, { apiImage: prepared }))
      .catch(() => updateFile(id, { status: "error", error: t("meta.errUnreadable") }));
  };

  const addFiles = (list: FileList | File[] | null | undefined) => {
    if (!list) return;
    const incoming = Array.from(list);
    if (incoming.length === 0) return;
    const rejected = incoming.filter((f) => !ACCEPTED_TYPES.includes(f.type)).map((f) => f.name);
    if (rejected.length > 0) {
      setError(t("img2prompt.errOnlyImages", { names: rejected.join(", ") }));
    } else {
      setError("");
    }
    incoming
      .filter((f) => ACCEPTED_TYPES.includes(f.type))
      .forEach((file) => {
        const reader = new FileReader();
        reader.onload = () => {
          const dataUrl = String(reader.result ?? "");
          if (dataUrl) addDataUrl(dataUrl, file.name);
        };
        reader.onerror = () => setError(t("meta.errReadFile"));
        reader.readAsDataURL(file);
      });
  };

  const useSample = () => {
    const sample = makeSampleImage();
    if (!sample.dataUrl) {
      setError(t("meta.errSample"));
      return;
    }
    setError("");
    addDataUrl(sample.dataUrl, "sample-image.png");
  };

  const removeFile = (id: string) => setFiles((prev) => prev.filter((f) => f.id !== id));
  const clearAll = () => {
    if (busy) return;
    setFiles([]);
    setError("");
  };

  const applyAffixes = (text: string) => {
    const pre = controls.prefixOn && controls.prefixText.trim() ? `${controls.prefixText.trim()} ` : "";
    const suf = controls.suffixOn && controls.suffixText.trim() ? ` ${controls.suffixText.trim()}` : "";
    return `${pre}${text}${suf}`;
  };

  const generateOne = async (file: PromptFile, instruction: string, signal: AbortSignal) => {
    if (!file.apiImage) throw new Error(t("meta.errUnreadable"));
    const result = await callWithProvider(provider, gemini, mistral, instruction, file.apiImage, signal);
    return { ...splitNegative(result.text), usedKeyMasked: result.usedKeyMasked, rotated: result.rotated, rotatedFromMasked: result.rotatedFromMasked, provider: result.provider };
  };

  const generateAll = async () => {
    // Double-click guard (see busyRef above): a second Generate click
    // while a run is in progress must not start a second run — and
    // must not bypass the daily-limit check below.
    if (busyRef.current) return;
    setError("");
    setPoolNote("");
    setCopied("");
    if (files.length === 0) {
      setError(t("meta.errNoFiles"));
      return;
    }
    const activeKeys = provider === "mistral" ? mistral.keys : gemini.keys;
    if (activeKeys.length === 0) {
      setError(t("meta.errNoKey", { provider: provider === "mistral" ? "Mistral" : "Gemini" }));
      return;
    }
    const targets = files.filter((f) => f.apiImage);
    if (targets.length === 0) {
      setError(t("meta.errUnreadableBatch"));
      return;
    }
    // Free-plan daily limit (N3, server-side): check today's usage
    // through the check_quota RPC before any Gemini call. Paid users
    // skip the gate entirely. When the server check cannot be read,
    // the gate CLOSES (fail closed) — never open on a guess.
    if (quota.isFree && quota.userId) {
      const check = await quota.checkLimit();
      if (!check.allowed) {
        setError(t("img2prompt.errDailyLimit", { limit: check.limit }));
        return;
      }
    }
    const instruction = buildInstruction(controls, platform, aiGenerated);
    const controller = new AbortController();
    abortRef.current = controller;
    stopRef.current = false;
    busyRef.current = true;
    setBusy(true);
    try {
      for (const file of targets) {
        if (stopRef.current) break;
        // Re-check the remaining quota inside the loop, before each
        // file, so a batch stops the moment the quota is exhausted
        // mid-batch.
        if (quota.isFree && quota.userId) {
          const check = await quota.checkLimit();
          if (!check.allowed) {
            setError(t("img2prompt.errDailyLimit", { limit: check.limit }));
            break;
          }
        }
        updateFile(file.id, { status: "generating", prompt: "", negative: "", error: "" });
        try {
          const split = await generateOne(file, instruction, controller.signal);
          if (split.rotated) {
            setPoolNote(
              t("meta.poolRotated", {
                from: split.rotatedFromMasked ?? "…",
                provider: split.provider === "mistral" ? "Mistral" : "Google",
                to: split.usedKeyMasked,
              })
            );
          }
          updateFile(file.id, { status: "done", prompt: applyAffixes(split.prompt), negative: split.negative });
          // Count this generation exactly once, right after it
          // succeeded — never on render, so re-renders cannot
          // double-count. A failed count never fails the result.
          if (quota.isFree && quota.userId) await quota.recordOne();
        } catch (e) {
          if (e instanceof DOMException && e.name === "AbortError") {
            updateFile(file.id, { status: "ready" });
            break;
          }
          const message =
            e instanceof TypeError
              ? t("meta.errNetwork", { provider: provider === "mistral" ? "Mistral" : "Google" })
              : e instanceof Error
                ? e.message
                : t("meta.errGeneric");
          updateFile(file.id, { status: "error", error: message });
          setError(message);
          break;
        }
      }
    } finally {
      busyRef.current = false;
      setBusy(false);
      abortRef.current = null;
    }
  };

  const stopGeneration = () => {
    stopRef.current = true;
    abortRef.current?.abort();
    setError(t("meta.errStopped"));
  };

  // Per-file Regenerate (demo card button): re-runs Gemini for one file
  // only, with the same quota check and counting as generateAll.
  const regenerateOne = async (file: PromptFile) => {
    if (busyRef.current) return;
    setError("");
    setPoolNote("");
    const activeKeys = provider === "mistral" ? mistral.keys : gemini.keys;
    if (activeKeys.length === 0) {
      setError(t("meta.errNoKey", { provider: provider === "mistral" ? "Mistral" : "Gemini" }));
      return;
    }
    if (quota.isFree && quota.userId) {
      const check = await quota.checkLimit();
      if (!check.allowed) {
        setError(t("img2prompt.errDailyLimit", { limit: check.limit }));
        return;
      }
    }
    const instruction = buildInstruction(controls, platform, aiGenerated);
    const controller = new AbortController();
    abortRef.current = controller;
    stopRef.current = false;
    busyRef.current = true;
    setBusy(true);
    updateFile(file.id, { status: "generating", prompt: "", negative: "", error: "" });
    try {
      const split = await generateOne(file, instruction, controller.signal);
      if (split.rotated) {
        setPoolNote(
          t("meta.poolRotated", {
            from: split.rotatedFromMasked ?? "…",
            provider: split.provider === "mistral" ? "Mistral" : "Google",
            to: split.usedKeyMasked,
          })
        );
      }
      updateFile(file.id, { status: "done", prompt: applyAffixes(split.prompt), negative: split.negative });
      if (quota.isFree && quota.userId) await quota.recordOne();
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") {
        updateFile(file.id, { status: "ready" });
      } else {
        const message =
          e instanceof TypeError
            ? t("meta.errNetwork", { provider: provider === "mistral" ? "Mistral" : "Google" })
            : e instanceof Error
              ? e.message
              : t("meta.errGeneric");
        updateFile(file.id, { status: "error", error: message });
        setError(message);
      }
    } finally {
      busyRef.current = false;
      setBusy(false);
      abortRef.current = null;
    }
  };

  // Inline edit (demo card pencil): edit a generated prompt, then Save
  // writes it back to the file.
  const startEdit = (f: PromptFile) => {
    setEditing({ id: f.id, field: "prompt" });
    setEditDraft(f.prompt);
  };
  const saveEdit = (f: PromptFile) => {
    if (!editing || editing.id !== f.id) return;
    updateFile(f.id, { prompt: editDraft });
    setEditing(null);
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

  const doneFiles = files.filter((f) => f.prompt);
  const generatedCount = doneFiles.length;
  const doneTotal = files.filter((f) => f.status === "done").length;
  const errorCount = files.filter((f) => f.status === "error").length;
  const pendingCount = files.length - doneTotal - errorCount;
  const allDone = files.length > 0 && doneTotal === files.length;

  const exportCsv = () => {
    if (doneFiles.length === 0) return;
    const header = ["filename", "prompt", "negative_prompt"].join(",");
    const rows = doneFiles.map((f) => [csvEscape(f.name), csvEscape(f.prompt), csvEscape(f.negative)].join(","));
    downloadBlob(new Blob([[header, ...rows].join("\n")], { type: "text/csv" }), "prompts.csv");
  };

  const downloadAllTxt = () => {
    if (doneFiles.length === 0) return;
    const text = doneFiles
      .map((f) => [`File: ${f.name}`, ``, `Prompt:`, f.prompt, ``, ...(f.negative ? [`Negative prompt:`, f.negative, ``] : []), `---`].join("\n"))
      .join("\n");
    downloadBlob(new Blob([text], { type: "text/plain" }), "prompts.txt");
  };

  const downloadFileTxt = (file: PromptFile) => {
    if (!file.prompt) return;
    const text = [
      `File: ${file.name}`,
      ``,
      `Prompt:`,
      file.prompt,
      ``,
      ...(file.negative ? [`Negative prompt:`, file.negative, ``] : []),
    ].join("\n");
    const safeName = file.name.replace(/\.[^.]+$/, "").replace(/[^a-zA-Z0-9-_]+/g, "-") || "image";
    downloadBlob(new Blob([text], { type: "text/plain" }), `prompt-${safeName}.txt`);
  };

  return (
    <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate text-slate-100 shadow-sm">
      <PanelWorkspace
        id="prompt-studio"
        tone="dark"
        columns="lg:grid-cols-[380px_minmax(0,1fr)]"
        titles={["Generation Controls", "Upload Files & Results"]}
        hideHeaderFor={["Generation Controls", "Upload Files & Results"]}
      >
        {/* LEFT — Generation Controls */}
        <div className="border-b border-slate-800 bg-slate p-4 sm:p-5 lg:border-b-0 lg:border-r">
          <div className="flex items-center justify-between gap-2">
            <p className="text-base font-semibold text-white">{t("meta.controlsTitle")}</p>
            <button
              type="button"
              onClick={resetControls}
              className="rounded-lg border border-slate-700 px-3 py-1 text-sm font-semibold text-slate-300 hover:bg-slate-800"
            >
              {t("meta.resetControls")}
            </button>
          </div>

          <StudioTabs active="prompt" onSelect={(t) => t === "metadata" && onShowMetadata()} gemini={gemini} mistral={mistral} provider={provider} onProviderChange={onProviderChange} />
          <PlatformSelector platform={platform} onSelect={setPlatform} />
          <PlatformSettings platform={platform} aiGenerated={aiGenerated} onAiGeneratedChange={setAiGenerated} />

          <div className="mt-4 rounded-xl border border-slate-800 bg-slate p-4">
            <Toggle label={t("img2prompt.whiteBackground")} checked={controls.whiteBackground} onChange={(v) => setControl("whiteBackground", v)} />
            <Toggle label={t("img2prompt.cameraParams")} checked={controls.cameraParams} onChange={(v) => setControl("cameraParams", v)} />

            <div className="py-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-base text-slate-200">{t("img2prompt.detailLength")}</span>
                <span className="text-sm text-slate-400">{t("img2prompt.detailLengthValue", { n: controls.detailLength })}</span>
              </div>
              <input
                type="range"
                min={200}
                max={800}
                step={1}
                value={controls.detailLength}
                onChange={(e) => setControl("detailLength", Number(e.target.value))}
                aria-label={t("img2prompt.detailLength")}
                className="mt-2 w-full accent-cyan"
              />
              <p className="mt-1 text-sm text-slate-500">{t("img2prompt.detailTip")}</p>
            </div>

            <div className="py-2">
              <label htmlFor="media-type" className="text-base text-slate-200">
                {t("meta.mediaType")}
              </label>
              <select
                id="media-type"
                value={controls.mediaType}
                onChange={(e) => setControl("mediaType", e.target.value as MediaType)}
                className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-base text-slate-100"
              >
                {MEDIA_TYPES.map((m) => (
                  <option key={m} value={m}>
                    {mediaTypeLabel(m)}
                  </option>
                ))}
              </select>
            </div>

            <Toggle label={t("meta.prefix")} checked={controls.prefixOn} onChange={(v) => setControl("prefixOn", v)} />
            {controls.prefixOn && (
              <input
                type="text"
                value={controls.prefixText}
                onChange={(e) => setControl("prefixText", e.target.value)}
                placeholder={t("img2prompt.prefixPlaceholder")}
                aria-label={t("meta.prefixTextAria")}
                className="mb-2 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-base text-slate-100 placeholder:text-slate-500"
              />
            )}
            <Toggle label={t("meta.suffix")} checked={controls.suffixOn} onChange={(v) => setControl("suffixOn", v)} />
            {controls.suffixOn && (
              <input
                type="text"
                value={controls.suffixText}
                onChange={(e) => setControl("suffixText", e.target.value)}
                placeholder={t("img2prompt.suffixPlaceholder")}
                aria-label={t("meta.suffixTextAria")}
                className="mb-2 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-base text-slate-100 placeholder:text-slate-500"
              />
            )}
            <Toggle label={t("img2prompt.negativeWords")} checked={controls.negativeWords} onChange={(v) => setControl("negativeWords", v)} />

            <div className="py-2">
              <label htmlFor="custom-instruction" className="text-base text-slate-200">
                {t("img2prompt.customInstruction")}
              </label>
              <textarea
                id="custom-instruction"
                value={controls.customInstruction}
                onChange={(e) => setControl("customInstruction", e.target.value)}
                rows={3}
                placeholder={t("img2prompt.customInstructionPlaceholder")}
                className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-base text-slate-100 placeholder:text-slate-500"
              />
            </div>
          </div>
        </div>

        {/* RIGHT — Upload Files + results.
            Owner (2026-11-30): the WHOLE panel is the drop target, not
            just the dashed box — files dropped anywhere here land in the
            "Uploaded images" list BELOW the dropzone, never on top. */}
        <div
          className="p-4 sm:p-6"
          onDragOver={(e) => {
            if (Array.from(e.dataTransfer.types || []).includes("Files")) {
              e.preventDefault();
              e.stopPropagation();
              setDragging(true);
            }
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setDragging(false);
            addFiles(e.dataTransfer.files);
          }}
        >
          <h2 className="text-xl font-bold text-white">{t("meta.uploadTitle")}</h2>
          <p className="mt-1 text-base text-slate-400">{t("img2prompt.uploadDesc")}</p>

          <div
            role="button"
            tabIndex={0}
            aria-label={t("meta.uploadAria")}
            onClick={() => fileRef.current?.click()}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") fileRef.current?.click();
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setDragging(false);
              addFiles(e.dataTransfer.files);
            }}
            className={`mt-4 flex cursor-pointer flex-col items-center rounded-xl border-2 border-dashed px-4 py-10 text-center transition-colors ${
              dragging ? "border-cyan bg-cyan/10" : "border-slate-700 hover:border-slate-500"
            }`}
          >
            <svg className="h-10 w-10 text-slate-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v1.5a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-1.5M7 10l5-5 5 5M12 5v11" />
            </svg>
            <p className="mt-3 text-base font-semibold text-slate-200">{t("meta.dropHint")}</p>
            <p className="mt-1 max-w-xl text-sm leading-relaxed text-slate-500">{t("img2prompt.dropNote")}</p>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            className="hidden"
            onChange={(e) => {
              addFiles(e.target.files);
              e.target.value = "";
            }}
          />
          <button type="button" onClick={useSample} className="mt-3 rounded-lg border border-slate-700 px-4 py-2 text-sm font-semibold text-slate-300 hover:bg-slate-800">
            {t("meta.sampleImage")}
          </button>


          <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-slate-800 bg-slate px-4 py-3">
            <p className="mr-auto text-base text-slate-400">
              {busy
                ? t("img2prompt.generatingStatus", { done: doneTotal, total: files.length })
                : files.length === 0
                  ? t("meta.noFiles")
                  : `${t("img2prompt.filesUploaded", { n: files.length })}${generatedCount > 0 ? t("img2prompt.promptsGenerated", { n: generatedCount }) : ""}.`}
            </p>
            {/* Phase 5 — Free-plan daily usage (from the DB row; "—" while
                the user_daily_tool_usage table is missing). Paid plans are
                unlimited, so no counter is shown for them. */}
            {quota.isFree && (
              <p className="text-base font-semibold text-slate-300">
                {t("meta.today", { used: quota.used === null ? "—" : quota.used, limit: quota.limit })}
              </p>
            )}
            <button
              type="button"
              onClick={clearAll}
              disabled={busy || files.length === 0}
              className="rounded-lg border border-slate-700 px-4 py-2 text-sm font-semibold text-slate-300 hover:bg-slate-800 disabled:opacity-40"
            >
              {t("meta.clearAll")}
            </button>
            {busy && (
              <button
                type="button"
                onClick={stopGeneration}
                className="rounded-lg bg-amber-500 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-600"
              >
                {t("meta.stop")}
              </button>
            )}
            <button
              type="button"
              onClick={() => void generateAll()}
              disabled={busy || files.length === 0 || allDone}
              className={
                allDone
                  ? "rounded-lg bg-emerald-500 px-5 py-2 text-base font-semibold text-white"
                  : "rounded-lg bg-cyan px-5 py-2 text-base font-semibold text-white hover:bg-cyan-dark disabled:opacity-40"
              }
            >
              {busy ? t("meta.generatingBtn") : allDone ? t("img2prompt.generatedBtn") : t("img2prompt.generate")}
            </button>
            <button
              type="button"
              onClick={exportCsv}
              disabled={generatedCount === 0}
              className="rounded-lg border border-slate-700 px-4 py-2 text-sm font-semibold text-slate-300 hover:bg-slate-800 disabled:opacity-40"
            >
              {t("img2prompt.exportCsv")}
            </button>
            <button
              type="button"
              onClick={downloadAllTxt}
              disabled={generatedCount === 0}
              className="rounded-lg border border-slate-700 px-4 py-2 text-sm font-semibold text-slate-300 hover:bg-slate-800 disabled:opacity-40"
            >
              {t("img2prompt.downloadTxt")}
            </button>
          </div>
          {files.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl border border-slate-800 bg-slate px-4 py-3 text-base">
              <p className="font-semibold text-white">{t("meta.summary")}</p>
              <p className="font-medium text-emerald-400">{t("meta.summaryDone", { n: doneTotal })}</p>
              <p className="font-medium text-amber-300">{t("meta.summaryPending", { n: pendingCount })}</p>
              <p className="font-medium text-red-400">{t("meta.summaryError", { n: errorCount })}</p>
            </div>
          )}
          <p className="mt-2 text-sm text-slate-500">
            {t("img2prompt.privacyNote", { provider: provider === "mistral" ? "Mistral AI" : "Google Gemini" })}
          </p>
          {/* Footer label for the tool (owner, 2026-11-30): the "Metadata Generator" heading was removed from the top of the page and moved here, into the Upload Files footer. */}
          <p className="mt-3 border-t border-slate-800 pt-3 text-sm font-semibold text-slate-400">{t("nav.metadataGenerator")}</p>

          {error && <p className="mt-4 rounded-md bg-red-500/10 px-3 py-2 text-base font-medium text-red-300">{error}</p>}
          {poolNote && <p className="mt-4 rounded-md bg-cyan/10 px-3 py-2 text-base font-medium text-cyan-200">{poolNote}</p>}

          {files.length === 0 ? (
            <div className="mt-6 rounded-xl border border-slate-800 bg-slate px-4 py-12 text-center">
              <p className="text-base font-medium text-slate-300">{t("meta.emptyResults")}</p>
              <p className="mt-1 text-sm text-slate-500">{t("img2prompt.emptyHint")}</p>
            </div>
          ) : (
            <div className="mt-6 space-y-4">
              {files.map((f, i) => (
                f.prompt ? (
                <article key={f.id} className="rounded-xl border border-slate-800 bg-slate p-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-slate-800 text-base font-semibold text-slate-200">
                      {i + 1}
                    </span>
                    <p className="min-w-0 flex-1 truncate text-base font-semibold text-white" title={f.name}>
                      {f.name}
                    </p>
                    <span className="shrink-0 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-3 py-1 text-sm font-semibold text-emerald-300">
                      {t("meta.statusDone")}
                    </span>
                    <button
                      type="button"
                      onClick={() => void regenerateOne(f)}
                      disabled={busy}
                      className="shrink-0 rounded-lg border border-slate-700 px-3 py-1 text-sm font-semibold text-slate-300 hover:bg-slate-800 disabled:opacity-40"
                    >
                      {t("meta.regenerate")}
                    </button>
                  </div>
                  <div className="mt-3 flex gap-4">
                    <div className="relative shrink-0">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={f.dataUrl} alt={f.name} className="h-[110px] w-[140px] rounded-md border border-slate-700 bg-white object-contain p-1" />
                      {!busy && (
                        <button
                          type="button"
                          onClick={() => removeFile(f.id)}
                          aria-label={t("meta.removeNamed", { name: f.name })}
                          title={t("meta.removeFile")}
                          className="absolute -right-2 -top-2 flex h-7 w-7 items-center justify-center rounded-full border border-slate-700 bg-slate-900 text-slate-300 shadow-md hover:border-red-500 hover:bg-red-500 hover:text-white"
                        >
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden="true">
                            <path d="M3 6h18" />
                            <path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2" />
                            <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                            <path d="M10 11v6" />
                            <path d="M14 11v6" />
                          </svg>
                        </button>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                  <div className="mt-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold uppercase tracking-wide text-slate-400">{t("img2prompt.promptLabel")}</p>
                      <button
                        type="button"
                        onClick={() => void copyText(`prompt-${f.id}`, f.prompt)}
                        className={`rounded-lg border px-3 py-1 text-sm font-semibold ${
                          copied === `prompt-${f.id}`
                            ? "border-emerald-400/60 bg-emerald-400/10 text-emerald-300"
                            : "border-slate-700 text-slate-300 hover:bg-slate-800"
                        }`}
                      >
                        {copied === `prompt-${f.id}` ? t("common.copied") : t("img2prompt.copyPrompt")}
                      </button>
                      <button
                        type="button"
                        onClick={() => startEdit(f)}
                        aria-label={t("img2prompt.editPrompt")}
                        className="rounded-lg border border-slate-700 px-2 py-1 text-sm font-semibold text-slate-300 hover:bg-slate-800"
                      >
                        ✎
                      </button>
                    </div>
                    {editing?.id === f.id && editing.field === "prompt" ? (
                      <div className="mt-2">
                        <textarea
                          value={editDraft}
                          onChange={(e) => setEditDraft(e.target.value)}
                          rows={4}
                          className="w-full rounded-lg border border-cyan/60 bg-slate px-3 py-2 text-base leading-relaxed text-slate-200"
                        />
                        <div className="mt-2 flex gap-2">
                          <button
                            type="button"
                            onClick={() => saveEdit(f)}
                            className="rounded-lg bg-cyan px-3 py-1 text-sm font-semibold text-white hover:bg-cyan-dark"
                          >
                            {t("common.save")}
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditing(null)}
                            className="rounded-lg border border-slate-700 px-3 py-1 text-sm font-semibold text-slate-300 hover:bg-slate-800"
                          >
                            {t("common.cancel")}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <p className="mt-2 whitespace-pre-wrap rounded-lg bg-slate px-3 py-2 text-base leading-relaxed text-slate-200">{f.prompt}</p>
                    )}
                  </div>
                  {f.negative && (
                    <div className="mt-3">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-semibold uppercase tracking-wide text-slate-400">{t("img2prompt.negativeLabel")}</p>
                        <button
                          type="button"
                          onClick={() => void copyText(`negative-${f.id}`, f.negative)}
                          className={`rounded-lg border px-3 py-1 text-sm font-semibold ${
                            copied === `negative-${f.id}`
                              ? "border-emerald-400/60 bg-emerald-400/10 text-emerald-300"
                              : "border-slate-700 text-slate-300 hover:bg-slate-800"
                          }`}
                        >
                          {copied === `negative-${f.id}` ? t("common.copied") : t("img2prompt.copyNegative")}
                        </button>
                      </div>
                      <p className="mt-2 whitespace-pre-wrap rounded-lg bg-slate px-3 py-2 text-base leading-relaxed text-slate-200">{f.negative}</p>
                    </div>
                  )}
                    </div>
                  </div>
                </article>
                ) : (
                <article key={f.id} className="rounded-xl border border-slate-800 bg-slate p-4">
                  <div className="flex items-center gap-3">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-slate-800 text-base font-semibold text-slate-200">
                      {i + 1}
                    </span>
                    <p className="min-w-0 flex-1 truncate text-base font-semibold text-white" title={f.name}>
                      {f.name}
                    </p>
                    <span className="shrink-0 rounded-full border border-slate-700 px-3 py-1 text-sm font-semibold text-slate-300">
                      {f.status === "generating" ? t("meta.statusGenerating") : f.status === "error" ? t("meta.statusFailed") : t("meta.statusPending")}
                    </span>
                  </div>
                  <div className="mt-3 flex gap-4">
                    <div className="relative shrink-0">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={f.dataUrl} alt={f.name} className="h-[110px] w-[140px] rounded-md border border-slate-700 bg-white object-contain p-1" />
                      {!busy && (
                        <button
                          type="button"
                          onClick={() => removeFile(f.id)}
                          aria-label={t("meta.removeNamed", { name: f.name })}
                          title={t("meta.removeFile")}
                          className="absolute -right-2 -top-2 flex h-7 w-7 items-center justify-center rounded-full border border-slate-700 bg-slate-900 text-slate-300 shadow-md hover:border-red-500 hover:bg-red-500 hover:text-white"
                        >
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden="true">
                            <path d="M3 6h18" />
                            <path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2" />
                            <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                            <path d="M10 11v6" />
                            <path d="M14 11v6" />
                          </svg>
                        </button>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold uppercase tracking-wide text-slate-400">{t("img2prompt.promptLabel")}</p>
                      <p className="mt-2 rounded-lg bg-slate px-3 py-2 text-base text-slate-500">
                        {f.status === "error" ? f.error : "—"}
                      </p>
                    </div>
                  </div>
                </article>
                )
              ))}
              <p className="text-sm text-slate-500">
                {t("img2prompt.disclaimer", { provider: provider === "mistral" ? "Mistral" : "Gemini" })}
              </p>
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-4">
            <p className="text-sm text-slate-500">{t("meta.noKeysNote")}</p>
            <button
              type="button"
              onClick={() => setShowHowTo((v) => !v)}
              className="rounded-full border border-cyan/60 px-3 py-1 text-sm font-semibold text-cyan hover:bg-cyan/10"
            >
              {t("meta.howToUse")}
            </button>
          </div>
          {showHowTo && (
            <ol className="mt-3 list-decimal space-y-1 rounded-lg bg-slate px-6 py-3 text-sm leading-relaxed text-slate-400">
              <li>{t("img2prompt.howTo1")}</li>
              <li>{t("meta.howToAddKey", { provider: provider === "mistral" ? "Mistral" : "Gemini", source: provider === "mistral" ? "Mistral Console" : "Google AI Studio" })}</li>
              <li>{t("img2prompt.howTo3")}</li>
              <li>{t("img2prompt.howTo4")}</li>
              <li>{t("img2prompt.howTo5")}</li>
            </ol>
          )}
        </div>
      </PanelWorkspace>
    </div>
  );
}

/**
 * Tab switcher for the /metadata-generator page: Metadata Generator + Prompts.
 * Owns the shared state both tabs use: the platform mode, the platform's
 * Title Length / Keywords Count sliders, the Freepik AI Generated toggle,
 * and the one shared Gemini API key.
 */
export function MetadataToolTabs() {
  const [tab, setTab] = useState<"metadata" | "prompt">("metadata");
  const gemini = useGeminiKey();
  // Mistral key pool + selected provider (owner, 2026-11-30): the two
  // pools are separate, and generation uses the selected provider's
  // active key. Gemini is the default, so existing users see no change.
  const mistral = useMistralKey();
  const { provider, setProvider } = useActiveProvider();
  const [platform, setPlatformState] = useState<PlatformId>(DEFAULT_PLATFORM);
  const [titleLength, setTitleLength] = useState(() => getPlatform(DEFAULT_PLATFORM).titleDefault);
  const [keywordsCount, setKeywordsCount] = useState(() => getPlatform(DEFAULT_PLATFORM).kwDefault);
  const [aiGenerated, setAiGenerated] = useState(false);

  /** Switching platform switches the whole mode: slider defaults/max and keyword cap. */
  const setPlatform = (id: PlatformId) => {
    const p = getPlatform(id);
    setPlatformState(id);
    setTitleLength(p.titleDefault);
    setKeywordsCount(p.kwDefault);
  };

  if (tab === "prompt") {
    return (
      <ImageToPrompt
        gemini={gemini}
        mistral={mistral}
        provider={provider}
        onProviderChange={setProvider}
        platform={platform}
        setPlatform={setPlatform}
        aiGenerated={aiGenerated}
        setAiGenerated={setAiGenerated}
        onShowMetadata={() => setTab("metadata")}
      />
    );
  }
  return (
    <MetadataStudio
      gemini={gemini}
      mistral={mistral}
      provider={provider}
      onProviderChange={setProvider}
      platform={platform}
      setPlatform={setPlatform}
      titleLength={titleLength}
      setTitleLength={setTitleLength}
      keywordsCount={keywordsCount}
      setKeywordsCount={setKeywordsCount}
      aiGenerated={aiGenerated}
      setAiGenerated={setAiGenerated}
      onShowPrompts={() => setTab("prompt")}
    />
  );
}
