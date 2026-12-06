"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  callGeminiWithPoolAndFallback,
  makeSampleImage,
  maskKey,
  prepareForApi,
} from "@/lib/gemini";
import { callAdminGeminiFallback } from "@/lib/geminiFallback";
import { getSupabase } from "@/lib/supabase/client";
import {
  GeminiKeyModal,
  useActiveProvider,
  useGeminiKey,
  useMistralKey,
} from "@/components/StudioControls";
import { drawMotionFrame, type MotionDrawOpts, type MotionStyle } from "@/components/MotionStudio";
import { sceneIsUsable } from "@/components/referenceMotion";
import { detectMp4Mime, exportCanvasVideo, type ExportFormat } from "@/lib/motionExport";
import {
  MOTION_CATEGORIES,
  MOTION_DURATIONS,
  MOTION_STAGES,
  MOTION_TIER_LONG_SIDE,
  detectMotionPlanPrompt,
  generateMotionPromptPrompt,
  improveMotionPromptPrompt,
  motionDims,
  motionPreviewDims,
  parseMotionPlan,
  type MotionCategory,
  type MotionPlan,
  type MotionRatio,
  type MotionStage,
  type MotionStat,
  type MotionTier,
} from "@/lib/imageToMotion";

/**
 * Image-to-Motion Graphics — new mode INSIDE Video Studio (owner,
 * 2026-12-06). Same page, same paid-only gate as Video Studio
 * (ToolGate paidOnly wraps the whole studio, so free users never
 * reach this component).
 *
 * Two stages, visibly separate:
 *  STAGE A — AI ANALYSIS: Gemini Vision reads the image, classifies
 *  it into one of the 4 MVP categories and returns a motion plan
 *  (detected elements + stats). Own key first, admin key fallback.
 *  STAGE B — VIDEO RENDERING: the canvas engine draws the plan and
 *  MediaRecorder exports a real video. The engine never sees the
 *  Gemini key, and Gemini never sees the video.
 *
 * Honest limits (owner was told these plainly): the reference
 * image's pixels are NOT cut up and animated — the scene is redrawn
 * from Gemini's description. Numbers in infographics come from the
 * image or from fields the user types; template numbers are labelled
 * ILLUSTRATIVE. 4K export is included for paid users (owner,
 * 2026-12-06) — when the photo is smaller than 1920×1080 the 4K
 * export upscales it, and the UI says so.
 */

type SavedProject = {
  id: string;
  category: string;
  plan: MotionPlan;
  settings: Record<string, unknown>;
  created_at: string;
};

const ANALYSIS_TIMEOUT_MS = 60_000;

export default function ImageToMotionStudio() {
  const gemini = useGeminiKey();
  const mistral = useMistralKey();
  const { provider, setProvider } = useActiveProvider();
  const [keyOpen, setKeyOpen] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const rafRef = useRef<number>(0);
  const startRef = useRef<number>(0);
  const loopSecondsRef = useRef(10);
  const analysisAbortRef = useRef<AbortController | null>(null);
  const renderAbortRef = useRef<AbortController | null>(null);

  const [hasImage, setHasImage] = useState(false);
  const [imageName, setImageName] = useState("");
  const [imageDataUrl, setImageDataUrl] = useState("");
  const [sourceSize, setSourceSize] = useState<{ w: number; h: number } | null>(null);

  // Stage A state.
  const [plan, setPlan] = useState<MotionPlan | null>(null);
  const [manualCategory, setManualCategory] = useState<MotionCategory | null>(null);
  const [prompt, setPrompt] = useState("");
  const [analyzing, setAnalyzing] = useState(false);
  const [promptWorking, setPromptWorking] = useState<"generate" | "improve" | "regenerate" | null>(null);
  const [planNote, setPlanNote] = useState("");

  // Stage machine — each stage is set only when its step really starts.
  const [stage, setStage] = useState<MotionStage>("idle");
  const [stageError, setStageError] = useState("");

  // Settings.
  const [duration, setDuration] = useState(10);
  const [ratio, setRatio] = useState<MotionRatio>("16:9");
  const [customW, setCustomW] = useState(1280);
  const [customH, setCustomH] = useState(720);
  const [tier, setTier] = useState<MotionTier>("1080p");
  const [fps, setFps] = useState<30 | 60>(30);
  const [qualityMbps, setQualityMbps] = useState(8);
  const [speed, setSpeed] = useState(1);
  const [intensity, setIntensity] = useState(1);
  const [abstractVariant, setAbstractVariant] = useState<"starfield" | "flow">("starfield");
  const [format, setFormat] = useState<ExportFormat>("webm");
  const [mp4Mime, setMp4Mime] = useState("");
  const mp4Supported = mp4Mime !== "";

  // Preview.
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);

  // Render.
  const [renderState, setRenderState] = useState<"idle" | "rendering" | "done" | "failed">("idle");
  const [renderProgress, setRenderProgress] = useState(0);
  const [renderError, setRenderError] = useState("");
  const [downloadUrl, setDownloadUrl] = useState("");
  const [downloadFormat, setDownloadFormat] = useState<ExportFormat>("webm");
  const [downloadTier, setDownloadTier] = useState<MotionTier>("1080p");
  const [fourKUrl, setFourKUrl] = useState("");
  const [fourKFormat, setFourKFormat] = useState<ExportFormat>("webm");

  // History (plan + settings only — no video files are ever stored).
  const [projects, setProjects] = useState<SavedProject[]>([]);
  const [historyReady, setHistoryReady] = useState(true);
  const [historyNote, setHistoryNote] = useState("");

  useEffect(() => {
    setMp4Mime(detectMp4Mime());
  }, []);

  useEffect(() => {
    loopSecondsRef.current = duration;
  }, [duration]);

  const effectiveCategory: MotionCategory | null = manualCategory ?? plan?.category ?? null;
  const scene = plan?.scene ?? null;
  const sceneUsable = sceneIsUsable(scene);
  const palette = scene?.background.colors ?? [];

  /** Which canvas style renders the current category/plan. */
  const style: MotionStyle = ((): MotionStyle => {
    switch (effectiveCategory) {
      case "financial-graph":
        return sceneUsable ? "reference" : "finchart";
      case "business-infographic":
        return "infographic";
      case "abstract-background":
        return abstractVariant;
      case "technology-graphics":
        return sceneUsable ? "reference" : "tech";
      case "other":
        return sceneUsable ? "reference" : "zoom-pan";
      default:
        return "zoom-pan";
    }
  })();

  const styleNeedsImage =
    style === "zoom-pan" || style === "zoom-in" || style === "zoom-out" || style === "pan-left" ||
    style === "pan-right" || style === "drift" || style === "festive" || (style === "reference" && !sceneUsable);
  const previewDims = motionPreviewDims(ratio, { w: customW, h: customH });
  const drawOpts: MotionDrawOpts = { speed, intensity };
  const stageIndex = stage === "idle" ? -1 : stage === "done" ? MOTION_STAGES.length : MOTION_STAGES.findIndex((s) => s.id === stage);

  const drawPreview = useCallback(
    (t: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      const img = imgRef.current;
      if (!img && styleNeedsImage) {
        ctx.fillStyle = "#080b14";
        ctx.fillRect(0, 0, previewDims.w, previewDims.h);
        return;
      }
      drawMotionFrame(ctx, img, previewDims.w, previewDims.h, style, t, palette, scene, loopSecondsRef.current, plan, drawOpts);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [previewDims.w, previewDims.h, style, palette, scene, plan, speed, intensity, styleNeedsImage]
  );

  const stopLoop = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = 0;
    setPlaying(false);
  }, []);

  const playLoop = useCallback(() => {
    stopLoop();
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (!imgRef.current && styleNeedsImage) return;
    startRef.current = performance.now() - progress * loopSecondsRef.current * 1000;
    setPlaying(true);
    const tick = (now: number) => {
      const t = ((now - startRef.current) / (loopSecondsRef.current * 1000)) % 1;
      drawPreview(t);
      setProgress(t);
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  }, [drawPreview, progress, stopLoop, styleNeedsImage]);

  useEffect(() => () => stopLoop(), [stopLoop]);

  /* ---------------- upload ---------------- */

  const loadFile = (file: File) => {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setStageError("That file is not a JPG, PNG or WebP image.");
      return;
    }
    setStage("uploading");
    setStageError("");
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result ?? "");
      const im = new Image();
      im.onload = () => {
        imgRef.current = im;
        setImageDataUrl(dataUrl);
        setImageName(file.name);
        setSourceSize({ w: im.naturalWidth, h: im.naturalHeight });
        setHasImage(true);
        setPlan(null);
        setManualCategory(null);
        setStage("idle");
        setProgress(0);
        drawPreview(0);
      };
      im.onerror = () => {
        setStageError("That image could not be read. Try a different file.");
        setStage("idle");
      };
      im.src = dataUrl;
    };
    reader.onerror = () => {
      setStageError("That image could not be read. Try a different file.");
      setStage("idle");
    };
    reader.readAsDataURL(file);
  };

  const useSampleImage = () => {
    const sample = makeSampleImage();
    const im = new Image();
    im.onload = () => {
      imgRef.current = im;
      setImageDataUrl(sample.dataUrl);
      setImageName("Sample image");
      setSourceSize({ w: im.naturalWidth, h: im.naturalHeight });
      setHasImage(true);
      setPlan(null);
      setManualCategory(null);
      setStage("idle");
      setProgress(0);
      drawPreview(0);
    };
    im.src = sample.dataUrl;
  };

  /* ---------------- Stage A: AI analysis ---------------- */

  const analyzeImage = async (guidance?: string) => {
    if (!hasImage || !imageDataUrl || analyzing) return;
    if (!gemini.keySaved) {
      setKeyOpen(true);
      setStageError("Add your own Gemini API key first — it stays in this browser. The key setup opened for you.");
      return;
    }
    const ctrl = new AbortController();
    analysisAbortRef.current = ctrl;
    const timer = setTimeout(() => ctrl.abort(new DOMException("Timed out", "TimeoutError")), ANALYSIS_TIMEOUT_MS);
    setAnalyzing(true);
    setStageError("");
    setPlanNote("");
    setStage("analyzing");
    try {
      const image = await prepareForApi(imageDataUrl);
      const instruction = detectMotionPlanPrompt(guidance ?? prompt);
      const result = await callGeminiWithPoolAndFallback(
        gemini.keys,
        gemini.activeId,
        instruction,
        image,
        () => callAdminGeminiFallback(getSupabase(), instruction, image, ctrl.signal),
        ctrl.signal
      );
      if (ctrl.signal.aborted) return;
      setStage("detecting");
      const parsed = parseMotionPlan(result.text, guidance ?? prompt);
      if (!parsed) {
        throw new Error("Gemini replied, but no usable motion plan could be read from its answer. Try again, or pick a category by hand.");
      }
      setStage("planning");
      setPlan(parsed);
      setManualCategory(null);
      setStage("previewing");
      setProgress(0);
      drawPreview(0);
      if (result.usedFallback) {
        setPlanNote("This analysis used the owner's admin key (fallback) because your own key failed — it only lifts Google's limit for this analysis, it does not unlock features.");
      }
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") {
        setStageError("The analysis was stopped.");
      } else if (e instanceof DOMException && e.name === "TimeoutError") {
        setStageError("Gemini took too long to answer (60s). Wait a little and try again.");
      } else if (e instanceof TypeError) {
        setStageError("Could not reach Google — check your connection and try again.");
      } else {
        setStageError(e instanceof Error ? e.message : "The analysis failed. Try again.");
      }
      setStage("idle");
    } finally {
      clearTimeout(timer);
      analysisAbortRef.current = null;
      setAnalyzing(false);
    }
  };

  const stopAnalysis = () => {
    analysisAbortRef.current?.abort();
  };

  /* ---------------- Prompt assistant ---------------- */

  const runPromptAssistant = async (kind: "generate" | "improve") => {
    if (promptWorking) return;
    if (kind === "improve" && !prompt.trim()) {
      setStageError("Write a direction first, then ask Gemini to improve it.");
      return;
    }
    if (kind === "generate" && !hasImage) {
      setStageError("Upload an image first — Gemini writes the direction from what it sees.");
      return;
    }
    if (!gemini.keySaved) {
      setKeyOpen(true);
      setStageError("Add your own Gemini API key first — it stays in this browser. The key setup opened for you.");
      return;
    }
    setPromptWorking(kind);
    setStageError("");
    try {
      const instruction = kind === "generate" ? generateMotionPromptPrompt() : improveMotionPromptPrompt(prompt);
      const image = kind === "generate" ? await prepareForApi(imageDataUrl) : null;
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(new DOMException("Timed out", "TimeoutError")), ANALYSIS_TIMEOUT_MS);
      try {
        const result = await callGeminiWithPoolAndFallback(
          gemini.keys,
          gemini.activeId,
          instruction,
          image,
          () => callAdminGeminiFallback(getSupabase(), instruction, image, ctrl.signal),
          ctrl.signal
        );
        const text = result.text.trim().replace(/^["']|["']$/g, "");
        if (text) setPrompt(text);
      } finally {
        clearTimeout(timer);
      }
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") {
        setStageError("The prompt request was stopped.");
      } else if (e instanceof TypeError) {
        setStageError("Could not reach Google — check your connection and try again.");
      } else {
        setStageError(e instanceof Error ? e.message : "The prompt request failed. Try again.");
      }
    } finally {
      setPromptWorking(null);
    }
  };

  /* ---------------- Stage B: render + export ---------------- */

  const triggerDownload = (url: string, fileFormat: ExportFormat, tierLabel: string) => {
    const a = document.createElement("a");
    a.href = url;
    a.download = tierLabel === "4k" ? `team-it-motion-4k.${fileFormat === "mp4" ? "mp4" : "webm"}` : `team-it-motion-video.${fileFormat === "mp4" ? "mp4" : "webm"}`;
    a.click();
  };

  const startRender = async (tierOverride?: MotionTier) => {
    const renderTier = tierOverride ?? tier;
    if (renderState === "rendering") return;
    if (styleNeedsImage && !hasImage) {
      setRenderError("Upload an image first — this look needs one.");
      return;
    }
    const dims = motionDims(ratio, renderTier, { w: customW, h: customH });
    const outFormat: ExportFormat = mp4Supported ? format : "webm";
    const ctrl = new AbortController();
    renderAbortRef.current = ctrl;
    setRenderState("rendering");
    setRenderError("");
    setRenderProgress(0);
    setStage("rendering");
    try {
      const result = await exportCanvasVideo({
        width: dims.w,
        height: dims.h,
        durationSec: duration,
        format: outFormat,
        qualityMbps,
        drawFrame: (ctx, t) =>
          drawMotionFrame(ctx, imgRef.current, dims.w, dims.h, style, t, palette, scene, duration, plan, drawOpts),
        onProgress: (p) => setRenderProgress(p),
        onStage: (s) => setStage(s),
        signal: ctrl.signal,
      });
      setDownloadUrl(result.url);
      setDownloadFormat(result.format);
      setDownloadTier(renderTier);
      if (renderTier === "4k") {
        setFourKUrl(result.url);
        setFourKFormat(result.format);
      }
      setRenderState("done");
      setStage("done");
      triggerDownload(result.url, result.format, renderTier);
      void saveProject();
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") {
        setRenderError("The render was stopped.");
      } else {
        setRenderError(e instanceof Error ? e.message : "Rendering failed.");
      }
      setRenderState("failed");
      setStage("previewing");
    } finally {
      renderAbortRef.current = null;
    }
  };

  const stopRender = () => {
    renderAbortRef.current?.abort();
  };

  /** The visible Download 4K button (owner, 2026-12-06): if a 4K
      render is already done, it downloads that file at once; otherwise
      it renders the current plan at 4K and downloads it when done. */
  const download4K = async () => {
    if (fourKUrl) {
      triggerDownload(fourKUrl, fourKFormat, "4k");
      return;
    }
    await startRender("4k");
  };

  /* ---------------- Project history (plan + settings only) ---------------- */

  const loadHistory = useCallback(async () => {
    const supabase = getSupabase();
    if (!supabase) return;
    const { data, error } = await supabase
      .from("motion_projects")
      .select("id, category, plan, settings, created_at")
      .order("created_at", { ascending: false })
      .limit(20);
    if (error) {
      // The table does not exist until the owner runs
      // supabase-motion-projects.sql — history simply stays off.
      setHistoryReady(false);
      setHistoryNote("Project history is not set up yet — the owner needs to run supabase-motion-projects.sql once.");
      return;
    }
    setHistoryReady(true);
    setHistoryNote("");
    setProjects((data ?? []) as SavedProject[]);
  }, []);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  const saveProject = async () => {
    const supabase = getSupabase();
    if (!supabase || !plan) return;
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;
    const { error } = await supabase.from("motion_projects").insert({
      user_id: user.id,
      category: plan.category,
      plan,
      settings: {
        duration,
        ratio,
        customW,
        customH,
        tier,
        fps,
        qualityMbps,
        speed,
        intensity,
        style,
      },
      status: "done",
    });
    if (!error) void loadHistory();
  };

  const loadProject = (p: SavedProject) => {
    const savedPlan = p.plan;
    if (!savedPlan || typeof savedPlan !== "object") return;
    setPlan(savedPlan);
    setManualCategory(null);
    const s = (p.settings ?? {}) as Record<string, unknown>;
    if (typeof s.duration === "number") setDuration(Math.min(60, Math.max(5, s.duration)));
    if (typeof s.ratio === "string") setRatio(s.ratio as MotionRatio);
    if (typeof s.customW === "number") setCustomW(s.customW);
    if (typeof s.customH === "number") setCustomH(s.customH);
    if (typeof s.tier === "string") setTier(s.tier as MotionTier);
    if (typeof s.fps === "number") setFps(s.fps === 60 ? 60 : 30);
    if (typeof s.qualityMbps === "number") setQualityMbps(s.qualityMbps);
    if (typeof s.speed === "number") setSpeed(s.speed);
    if (typeof s.intensity === "number") setIntensity(s.intensity);
    setStage("previewing");
    setProgress(0);
    drawPreview(0);
  };

  /* ---------------- stats editing (user-typed numbers) ---------------- */

  const updateStat = (index: number, patch: Partial<MotionStat>) => {
    setPlan((prev) => {
      if (!prev) return prev;
      const stats = prev.stats.map((s, i) => (i === index ? { ...s, ...patch, illustrative: false } : s));
      return { ...prev, stats, statsIllustrative: false };
    });
  };

  const removeStat = (index: number) => {
    setPlan((prev) => {
      if (!prev) return prev;
      return { ...prev, stats: prev.stats.filter((_, i) => i !== index) };
    });
  };

  const addStat = () => {
    setPlan((prev) => {
      if (!prev) return prev;
      const next: MotionStat = { label: "New stat", value: 0, suffix: "", kind: "counter", color: "#16e58a" };
      return { ...prev, stats: [...prev.stats, next], statsIllustrative: false };
    });
  };

  /* Redraw a still frame whenever the plan/style changes while the
     preview is paused — the analysis step sets a new plan, and the
     preview must show it without the user pressing Play. */
  useEffect(() => {
    if (!playing) drawPreview(progress);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drawPreview, playing]);

  const activeKey = gemini.keys.find((k) => k.id === gemini.activeId);  const exportDims = motionDims(ratio, tier, { w: customW, h: customH });
  const fourKDims = motionDims(ratio, "4k", { w: customW, h: customH });
  const smallSource = hasImage && sourceSize !== null && (sourceSize.w < 1920 || sourceSize.h < 1080);
  const currentStageLabel =
    stage === "idle" ? "Ready" : stage === "done" ? "Done" : MOTION_STAGES.find((s) => s.id === stage)?.label ?? stage;

  return (
    <div className="bg-[#080b14] text-slate-100">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 px-4 py-3 sm:px-6">
        <div>
          <p className="text-sm font-bold text-white">✦ Image-to-Motion</p>
          <p className="text-xs text-slate-400">
            Upload an image → AI reads it and plans the motion → the engine draws the video → download MP4.
            Analysis and rendering are separate steps.
          </p>
        </div>
        <span className="rounded-full bg-[#101827] px-3 py-1 text-xs font-semibold text-emerald-400">
          {currentStageLabel}
        </span>
      </div>

      <div className="grid gap-4 p-4 sm:p-6 lg:grid-cols-[320px_minmax(0,1fr)_300px]">
        {/* ---------- LEFT: upload, category, settings ---------- */}
        <div className="space-y-4">
          <section className="rounded-xl border border-slate-800 bg-[#101827] p-4">
            <p className="mb-2 text-sm font-semibold text-white">1 · Upload an image</p>
            <div
              className="rounded-lg border-2 border-dashed border-slate-700 p-4 text-center"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const file = e.dataTransfer.files?.[0];
                if (file) loadFile(file);
              }}
            >
              <p className="text-xs text-slate-400">Drag an image here, or</p>
              <label className="mt-2 inline-block cursor-pointer rounded-lg bg-[#3987ff] px-4 py-2 text-sm font-semibold text-white hover:bg-[#2f77e8]">
                Choose an image
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) loadFile(file);
                    e.target.value = "";
                  }}
                />
              </label>
              <button type="button" onClick={useSampleImage} className="mt-2 block w-full text-xs text-cyan-400 hover:underline">
                or try a sample image
              </button>
            </div>
            {hasImage && (
              <div className="mt-2 text-xs text-slate-400">
                <p className="truncate text-slate-200">{imageName}</p>
                {sourceSize && (
                  <p>
                    {sourceSize.w}×{sourceSize.h}px
                  </p>
                )}
                {smallSource && (
                  <p className="mt-1 text-amber-300">
                    This photo is smaller than 1920×1080, so a 4K export upscales it — for true 4K detail use a larger source image.
                  </p>
                )}
              </div>
            )}
          </section>

          <section className="rounded-xl border border-slate-800 bg-[#101827] p-4">
            <p className="mb-2 text-sm font-semibold text-white">2 · Category</p>
            <p className="mb-2 text-xs text-slate-400">AI decides after analysis — or pick one yourself.</p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setManualCategory(null)}
                className={`rounded-lg px-3 py-2 text-xs font-semibold ${
                  manualCategory === null ? "bg-emerald-500 text-white" : "border border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700"
                }`}
              >
                Auto (AI decides)
              </button>
              {MOTION_CATEGORIES.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setManualCategory(c.id)}
                  className={`rounded-lg px-3 py-2 text-xs font-semibold ${
                    manualCategory === c.id ? "bg-emerald-500 text-white" : "border border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700"
                  }`}
                >
                  {c.name}
                </button>
              ))}
            </div>
            {effectiveCategory && (
              <p className="mt-2 text-xs text-emerald-400">
                Category: {MOTION_CATEGORIES.find((c) => c.id === effectiveCategory)?.name}
                {plan ? " (from AI analysis)" : " (your pick)"}
              </p>
            )}
            {effectiveCategory === "abstract-background" && (
              <div className="mt-3">
                <p className="mb-1 text-xs font-semibold text-slate-300">Background style</p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setAbstractVariant("starfield")}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${abstractVariant === "starfield" ? "bg-cyan-500 text-white" : "border border-slate-700 bg-slate-800 text-slate-300"}`}
                  >
                    Glowing stars
                  </button>
                  <button
                    type="button"
                    onClick={() => setAbstractVariant("flow")}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${abstractVariant === "flow" ? "bg-cyan-500 text-white" : "border border-slate-700 bg-slate-800 text-slate-300"}`}
                  >
                    Flowing shapes
                  </button>
                </div>
              </div>
            )}
          </section>

          <section className="rounded-xl border border-slate-800 bg-[#101827] p-4">
            <p className="mb-3 text-sm font-semibold text-white">3 · Settings</p>
            <p className="mb-1 text-xs font-semibold text-slate-300">Duration</p>
            <div className="mb-3 flex flex-wrap gap-2">
              {MOTION_DURATIONS.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDuration(d)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${duration === d ? "bg-cyan-500 text-white" : "border border-slate-700 bg-slate-800 text-slate-300"}`}
                >
                  {d}s
                </button>
              ))}
              <label className="flex items-center gap-1 text-xs text-slate-300">
                Custom
                <input
                  type="number"
                  min={5}
                  max={60}
                  value={duration}
                  onChange={(e) => setDuration(Math.min(60, Math.max(5, Number(e.target.value) || 5)))}
                  className="w-16 rounded-md border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-white"
                />
                s
              </label>
            </div>

            <p className="mb-1 text-xs font-semibold text-slate-300">Aspect ratio</p>
            <div className="mb-3 flex flex-wrap gap-2">
              {(["16:9", "9:16", "1:1", "4:5"] as MotionRatio[]).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRatio(r)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${ratio === r ? "bg-cyan-500 text-white" : "border border-slate-700 bg-slate-800 text-slate-300"}`}
                >
                  {r}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setRatio("custom")}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${ratio === "custom" ? "bg-cyan-500 text-white" : "border border-slate-700 bg-slate-800 text-slate-300"}`}
              >
                Custom
              </button>
            </div>
            {ratio === "custom" && (
              <div className="mb-3 flex items-center gap-2 text-xs text-slate-300">
                <input
                  type="number"
                  min={240}
                  max={3840}
                  value={customW}
                  onChange={(e) => setCustomW(Math.min(3840, Math.max(240, Number(e.target.value) || 240)))}
                  className="w-20 rounded-md border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-white"
                />
                ×
                <input
                  type="number"
                  min={240}
                  max={3840}
                  value={customH}
                  onChange={(e) => setCustomH(Math.min(3840, Math.max(240, Number(e.target.value) || 240)))}
                  className="w-20 rounded-md border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-white"
                />
                px
              </div>
            )}

            <p className="mb-1 text-xs font-semibold text-slate-300">Export resolution (paid)</p>
            <div className="mb-1 flex flex-wrap gap-2">
              {(["720p", "1080p", "4k"] as MotionTier[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTier(t)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${tier === t ? "bg-emerald-500 text-white" : "border border-slate-700 bg-slate-800 text-slate-300"}`}
                >
                  {t === "4k" ? "4K" : t}
                </button>
              ))}
            </div>
            <p className="mb-3 text-xs text-slate-400">
              Exports at {exportDims.w}×{exportDims.h}. 4K = {MOTION_TIER_LONG_SIDE["4k"]}px on the long side
              ({fourKDims.w}×{fourKDims.h} at {ratio}).
            </p>

            <p className="mb-1 text-xs font-semibold text-slate-300">Frame rate</p>
            <div className="mb-3 flex gap-2">
              {([30, 60] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFps(f)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${fps === f ? "bg-cyan-500 text-white" : "border border-slate-700 bg-slate-800 text-slate-300"}`}
                >
                  {f} FPS
                </button>
              ))}
            </div>

            <p className="mb-1 text-xs font-semibold text-slate-300">Quality</p>
            <select
              value={qualityMbps}
              onChange={(e) => setQualityMbps(Number(e.target.value))}
              className="mb-3 w-full rounded-md border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-white"
            >
              {[4, 8, 12, 16, 20].map((q) => (
                <option key={q} value={q}>
                  {q} Mbps {q === 8 ? "(balanced)" : q === 20 ? "(best)" : ""}
                </option>
              ))}
            </select>

            <label className="mb-1 flex items-center justify-between text-xs font-semibold text-slate-300">
              Motion speed <span className="text-white">{speed.toFixed(1)}×</span>
            </label>
            <input
              type="range"
              min={0.5}
              max={2}
              step={0.1}
              value={speed}
              onChange={(e) => setSpeed(Number(e.target.value))}
              className="mb-3 w-full accent-emerald-500"
            />
            <label className="mb-1 flex items-center justify-between text-xs font-semibold text-slate-300">
              Motion intensity <span className="text-white">{intensity.toFixed(1)}×</span>
            </label>
            <input
              type="range"
              min={0.5}
              max={2}
              step={0.1}
              value={intensity}
              onChange={(e) => setIntensity(Number(e.target.value))}
              className="w-full accent-emerald-500"
            />
          </section>
        </div>

        {/* ---------- CENTER: preview, stages, export ---------- */}
        <div className="space-y-4">
          <section className="rounded-xl border border-slate-800 bg-[#101827] p-4">
            <p className="mb-2 text-sm font-semibold text-white">Live preview</p>
            <div className="overflow-hidden rounded-lg border border-slate-800 bg-black">
              <canvas ref={canvasRef} width={previewDims.w} height={previewDims.h} className="h-auto w-full" />
            </div>
            {!hasImage && styleNeedsImage && (
              <p className="mt-2 text-xs text-slate-400">Upload an image to preview the motion.</p>
            )}
            <div className="mt-3 flex items-center gap-3">
              <button
                type="button"
                onClick={() => (playing ? stopLoop() : playLoop())}
                disabled={!hasImage && styleNeedsImage}
                className="rounded-lg bg-[#3987ff] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50 hover:bg-[#2f77e8]"
              >
                {playing ? "⏸ Pause" : "▶ Play preview"}
              </button>
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-800">
                <div className="h-full bg-emerald-500" style={{ width: `${Math.round(progress * 100)}%` }} />
              </div>
              <span className="text-xs text-slate-400">{duration}s</span>
            </div>
          </section>

          <section className="rounded-xl border border-slate-800 bg-[#101827] p-4">
            <p className="mb-2 text-sm font-semibold text-white">Progress — real stages, no fake progress</p>
            <ol className="space-y-1.5">
              {MOTION_STAGES.map((s, i) => {
                const done = i < stageIndex;
                const current = i === stageIndex;
                return (
                  <li key={s.id} className={`flex items-center gap-2 text-xs ${done ? "text-emerald-400" : current ? "font-semibold text-white" : "text-slate-500"}`}>
                    <span className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] ${done ? "bg-emerald-500 text-white" : current ? "animate-pulse bg-cyan-500 text-white" : "bg-slate-800 text-slate-400"}`}>
                      {done ? "✓" : i + 1}
                    </span>
                    {s.label}
                    {current && (stage === "rendering" || stage === "encoding" || stage === "finalizing") && renderState === "rendering" && (
                      <span className="ml-auto text-slate-400">{Math.round(renderProgress * 100)}%</span>
                    )}
                  </li>
                );
              })}
            </ol>
            {stageError && (
              <div className="mt-3 rounded-lg border border-red-900 bg-red-950/60 px-3 py-2 text-xs text-red-200">
                {stageError}
                <div className="mt-2 flex gap-2">
                  <button type="button" onClick={() => void analyzeImage()} disabled={!hasImage || analyzing} className="rounded-md bg-red-800 px-3 py-1 font-semibold text-white disabled:opacity-50">
                    Retry analysis
                  </button>
                  <button type="button" onClick={() => setStageError("")} className="rounded-md border border-red-800 px-3 py-1 font-semibold text-red-200">
                    Dismiss
                  </button>
                </div>
              </div>
            )}
            {planNote && (
              <div className="mt-3 rounded-lg border border-sky-900 bg-sky-950/60 px-3 py-2 text-xs text-sky-200">{planNote}</div>
            )}
          </section>

          <section className="rounded-xl border border-slate-800 bg-[#101827] p-4">
            <p className="mb-2 text-sm font-semibold text-white">Export</p>
            <div className="mb-3 flex flex-wrap items-center gap-2 text-xs text-slate-300">
              <span>Format:</span>
              <select
                value={format}
                onChange={(e) => setFormat(e.target.value as ExportFormat)}
                className="rounded-md border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-white"
              >
                <option value="webm">WebM</option>
                {mp4Supported && <option value="mp4">MP4</option>}
              </select>
              {!mp4Supported && <span className="text-slate-500">MP4 recording is not available in this browser — WebM is used instead.</span>}
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void startRender()}
                disabled={renderState === "rendering" || (styleNeedsImage && !hasImage)}
                className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50 hover:bg-emerald-600"
              >
                {renderState === "rendering" ? `Rendering… ${Math.round(renderProgress * 100)}%` : `Start Render (${tier === "4k" ? "4K" : tier})`}
              </button>
              <button
                type="button"
                onClick={() => void download4K()}
                disabled={renderState === "rendering" || (styleNeedsImage && !hasImage)}
                className="rounded-lg bg-[#3987ff] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50 hover:bg-[#2f77e8]"
              >
                {renderState === "rendering" ? "Rendering…" : fourKUrl ? "⬇ Download 4K again" : "⬇ Download 4K"}
              </button>
              {renderState === "rendering" && (
                <button type="button" onClick={stopRender} className="rounded-lg border border-red-700 bg-red-950 px-4 py-2 text-sm font-semibold text-red-200">
                  Stop
                </button>
              )}
            </div>
            {renderState === "rendering" && (
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-800">
                <div className="h-full bg-emerald-500 transition-[width]" style={{ width: `${Math.round(renderProgress * 100)}%` }} />
              </div>
            )}
            {renderError && <p className="mt-2 text-xs text-red-300">{renderError}</p>}
            {renderState === "done" && downloadUrl && (
              <p className="mt-2 text-xs text-emerald-400">
                Done — {downloadTier === "4k" ? "4K" : downloadTier} video downloaded as {downloadFormat.toUpperCase()}.{" "}
                <button type="button" onClick={() => triggerDownload(downloadUrl, downloadFormat, downloadTier)} className="underline">
                  Download it again
                </button>
              </p>
            )}
            <p className="mt-3 text-xs text-slate-500">
              The video is drawn by the motion engine from Gemini&apos;s description — the original photo&apos;s pixels are not cut up and
              animated. Export length can run a little short on slower machines while the encoder catches up.
            </p>
          </section>
        </div>

        {/* ---------- RIGHT: analysis, plan, prompt assistant, history ---------- */}
        <div className="space-y-4">
          <section className="rounded-xl border border-slate-800 bg-[#101827] p-4">
            <p className="mb-2 text-sm font-semibold text-white">4 · AI analysis</p>
            <p className="mb-3 text-xs text-slate-400">
              Gemini reads your image, works out which of the 4 categories it is, and writes a motion plan. Your key is
              used first; the owner&apos;s admin key only steps in if yours fails.
            </p>
            <div className="mb-3 text-xs text-slate-400">
              {gemini.keySaved && activeKey ? (
                <span>
                  Your Gemini key: <span className="font-mono text-slate-200">{maskKey(activeKey.key)}</span> ✓ Active
                </span>
              ) : (
                <span>No Gemini key saved yet.</span>
              )}{" "}
              <button type="button" onClick={() => setKeyOpen(true)} className="text-cyan-400 hover:underline">
                {gemini.keySaved ? "Manage key" : "Add your Gemini key"}
              </button>
            </div>
            <button
              type="button"
              onClick={() => void analyzeImage()}
              disabled={!hasImage || analyzing}
              className="w-full rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50 hover:bg-emerald-600"
            >
              {analyzing ? "Analyzing…" : plan ? "Re-analyze image" : "✦ Analyze image"}
            </button>
            {analyzing && (
              <button type="button" onClick={stopAnalysis} className="mt-2 w-full rounded-lg border border-red-700 bg-red-950 px-4 py-2 text-sm font-semibold text-red-200">
                Stop analysis
              </button>
            )}
            {plan && (
              <div className="mt-3 rounded-lg border border-slate-800 bg-[#080b14] p-3 text-xs">
                <p className="font-semibold text-white">Motion plan</p>
                <p className="mt-1 text-slate-300">{plan.summary}</p>
                <p className="mt-1 text-slate-400">
                  Category: <span className="text-emerald-400">{MOTION_CATEGORIES.find((c) => c.id === plan.category)?.name}</span>
                  {" · "}Confidence: {plan.confidence}
                </p>
                {plan.detected.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {plan.detected.map((d) => (
                      <span key={d} className="rounded-full bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300">
                        {d}
                      </span>
                    ))}
                  </div>
                )}
                {scene && (
                  <p className="mt-2 text-slate-500">
                    Scene: {scene.elements.length} element{scene.elements.length === 1 ? "" : "s"} detected
                    {scene.elements.length > 0 ? ` (${scene.elements.map((e) => e.kind).join(", ")})` : ""}.
                  </p>
                )}
              </div>
            )}
          </section>

          {plan && plan.stats.length > 0 && (
            <section className="rounded-xl border border-slate-800 bg-[#101827] p-4">
              <p className="mb-1 text-sm font-semibold text-white">Numbers in this video</p>
              {plan.statsIllustrative ? (
                <p className="mb-2 text-xs text-amber-300">
                  These numbers are illustrative samples — Gemini did not read real numbers from the image. Type your own below, or leave them as samples.
                </p>
              ) : (
                <p className="mb-2 text-xs text-slate-400">Read from your image (or typed by you). Edit anything — the video updates.</p>
              )}
              <div className="space-y-2">
                {plan.stats.map((s, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <input
                      value={s.label}
                      onChange={(e) => updateStat(i, { label: e.target.value })}
                      className="w-24 rounded-md border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-white"
                      aria-label="Stat label"
                    />
                    <input
                      type="number"
                      value={s.value}
                      onChange={(e) => updateStat(i, { value: Number(e.target.value) || 0 })}
                      className="w-20 rounded-md border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-white"
                      aria-label="Stat value"
                    />
                    <input
                      value={s.suffix}
                      onChange={(e) => updateStat(i, { suffix: e.target.value })}
                      className="w-12 rounded-md border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-white"
                      aria-label="Stat suffix"
                    />
                    <select
                      value={s.kind}
                      onChange={(e) => updateStat(i, { kind: e.target.value as MotionStat["kind"] })}
                      className="rounded-md border border-slate-700 bg-slate-900 px-1 py-1 text-xs text-white"
                      aria-label="Stat kind"
                    >
                      <option value="counter">Counter</option>
                      <option value="bar">Bar</option>
                      <option value="ring">Ring</option>
                    </select>
                    <button type="button" onClick={() => removeStat(i)} className="text-xs text-red-400 hover:underline" aria-label="Remove stat">
                      ✕
                    </button>
                  </div>
                ))}
              </div>
              <button type="button" onClick={addStat} className="mt-2 text-xs text-cyan-400 hover:underline">
                + Add a number
              </button>
            </section>
          )}

          <section className="rounded-xl border border-slate-800 bg-[#101827] p-4">
            <p className="mb-1 text-sm font-semibold text-white">Prompt assistant</p>
            <p className="mb-2 text-xs text-slate-400">Tell the motion how it should feel — Gemini writes or improves the direction.</p>
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              rows={3}
              placeholder="e.g. slow, calm rise — bars grow gently, line glows, nothing flashes"
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white placeholder:text-slate-500"
            />
            <div className="mt-2 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void runPromptAssistant("generate")}
                disabled={!!promptWorking || !hasImage}
                className="rounded-lg bg-[#3987ff] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
              >
                {promptWorking === "generate" ? "Writing…" : "Auto-generate"}
              </button>
              <button
                type="button"
                onClick={() => void runPromptAssistant("improve")}
                disabled={!!promptWorking || !prompt.trim()}
                className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 disabled:opacity-50"
              >
                {promptWorking === "improve" ? "Improving…" : "Improve"}
              </button>
              <button
                type="button"
                onClick={() => void analyzeImage(prompt)}
                disabled={!hasImage || analyzing || !prompt.trim()}
                className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 disabled:opacity-50"
              >
                Regenerate plan from prompt
              </button>
            </div>
          </section>

          <section className="rounded-xl border border-slate-800 bg-[#101827] p-4">
            <p className="mb-1 text-sm font-semibold text-white">Project history</p>
            <p className="mb-2 text-xs text-slate-400">Plans and settings only — finished videos are never stored on the server.</p>
            {!historyReady ? (
              <p className="text-xs text-amber-300">{historyNote}</p>
            ) : projects.length === 0 ? (
              <p className="text-xs text-slate-500">No projects yet — render a video and it appears here.</p>
            ) : (
              <ul className="space-y-2">
                {projects.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#080b14] px-3 py-2 text-xs">
                    <span>
                      <span className="font-semibold text-slate-200">{MOTION_CATEGORIES.find((c) => c.id === p.category)?.name ?? p.category}</span>
                      <span className="block text-slate-500">{new Date(p.created_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}</span>
                    </span>
                    <button type="button" onClick={() => loadProject(p)} className="rounded-md bg-cyan-600 px-2 py-1 font-semibold text-white">
                      Load
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      <GeminiKeyModal gemini={gemini} mistral={mistral} provider={provider} onProviderChange={setProvider} open={keyOpen} onClose={() => setKeyOpen(false)} />
    </div>
  );
}
