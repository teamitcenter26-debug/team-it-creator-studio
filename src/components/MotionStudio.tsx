"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  callGeminiWithPool,
  makeSampleImage,
  maskKey,
  prepareForApi,
} from "@/lib/gemini";
import { GeminiKeyModal, useActiveProvider, useGeminiKey, useMistralKey } from "@/components/StudioControls";
import {
  drawObservedFrame,
  nearestDuration,
  parseObservedScene,
  referenceScenePrompt,
  resolveFrameStyle,
  sceneIsUsable,
  sceneTimelineEnd,
  type ObservedScene,
} from "@/components/referenceMotion";
import { ILLUSTRATIVE_STATS, type MotionPlan } from "@/lib/imageToMotion";
import ImageToMotionStudio from "@/components/ImageToMotionStudio";
import PanelWorkspace from "@/components/PanelWorkspace";
import { useMonthlyVideoQuota } from "@/lib/monthlyVideoLimit";
import { useLanguage } from "@/lib/language";
// CH-01/CH-02/CH-46 (Gate 1 / P1): frame-index scheduler, read-back
// verification, and the measured recorder flush.
import { runFrameScheduler, type SchedulerStats } from "@/lib/renderScheduler";
import { verifyExportedVideo, type VerificationResult } from "@/lib/exportVerify";
import { createRecorderFlushTracker } from "@/lib/motionExport";
// CH-03/CH-04/CH-16…CH-20/CH-50/CH-53 (Gate 1 / P2): export
// dimensions source of truth, duration floor, capability probe.
import {
  MIN_EXPORT_DURATION_SEC,
  clampDurationSeconds,
  getExportDimensions,
  nearestPresetDuration,
  validateDurationSeconds,
  type ExportFormat,
  type ExportRatio,
  type ExportTier,
} from "@/lib/renderConfig";
import {
  probeDecisionFor,
  recordProbeDecision,
  runRenderProbe,
  type ProbeChoice,
  type ProbeDecision,
  type RenderProbeResult,
} from "@/lib/renderProbe";
import { MOV_NOT_AVAILABLE_REASON, WEBCODECS_EXPORT_ENABLED, exportMp4WebCodecs, getMovAvailability } from "@/lib/webcodecsExport";
// CH-05/CH-06/CH-21/CH-22/CH-23/CH-24 (Gate 1 / P3): template
// scorer, auto canvas, 3-phase timeline, constrained Random.
import {
  PHOTO_BEHAVIOUR,
  bestTemplate,
  pickRandomTemplate,
  scoreTemplate,
  subjectToSceneCategory,
  type ScoreInput,
  type TemplateScore,
} from "@/lib/templateScore";
import { autoCanvas } from "@/lib/autoCanvas";
import { cameraSweep, loopPhase } from "@/lib/motionPhase";
// CH-25/CH-30 (Gate 1 / P4): presentation-wait video sampler,
// in-tab blob budget + live-URL cap.
import { sampleVideoReference } from "@/lib/videoReferenceSampler";
import {
  BLOB_BUDGET_BYTES,
  MAX_LIVE_OBJECT_URLS,
  estimateRenderBytes,
  formatBytes,
  pickEvictionVictims,
  wouldExceedBudget,
} from "@/lib/renderBudget";

export type MotionStyle = "zoom-in" | "zoom-out" | "pan-left" | "pan-right" | "zoom-pan" | "drift" | "festive" | "starfield" | "bargraph" | "finchart" | "sale" | "eid" | "newyear" | "reference" | "infographic" | "tech" | "flow";
type Ratio = "16:9" | "9:16" | "1:1" | "4:5";
/** Resolution tiers only (CH-17, Gate 1 / P2) — Square/Portrait are
    no longer independent entries; their sizes remain as the 1:1 and
    9:16 ratios at 1080p via getExportDimensions. */
type Resolution = ExportTier;
type Filter = "all" | "canvas" | "presets";

const TEMPLATES: { id: MotionStyle; name: string; descKey: string }[] = [
  { id: "zoom-in", name: "Slow Zoom In", descKey: "video.tplZoomInDesc" },
  { id: "zoom-out", name: "Slow Zoom Out", descKey: "video.tplZoomOutDesc" },
  { id: "pan-left", name: "Pan Left", descKey: "video.tplPanLeftDesc" },
  { id: "pan-right", name: "Pan Right", descKey: "video.tplPanRightDesc" },
  { id: "zoom-pan", name: "Zoom + Pan", descKey: "video.tplZoomPanDesc" },
  { id: "drift", name: "Gentle Drift", descKey: "video.tplDriftDesc" },
  { id: "festive", name: "Festive Lights", descKey: "video.tplFestiveDesc" },
  { id: "starfield", name: "Glowing Stars Background", descKey: "video.tplStarfieldDesc" },
  { id: "bargraph", name: "Rising Bar Graph", descKey: "video.tplBargraphDesc" },
  { id: "finchart", name: "Financial Growth Chart", descKey: "video.tplFinchartDesc" },
  { id: "infographic", name: "Business Infographic", descKey: "video.tplInfographicDesc" },
  { id: "tech", name: "Technology Network", descKey: "video.tplTechDesc" },
  { id: "flow", name: "Flowing Shapes", descKey: "video.tplFlowDesc" },
  { id: "reference", name: "Reference Match", descKey: "video.tplReferenceDesc" },
  { id: "sale", name: "Sale Banner", descKey: "video.tplSaleDesc" },
  { id: "eid", name: "Eid Mubarak", descKey: "video.tplEidDesc" },
  { id: "newyear", name: "New Year Countdown", descKey: "video.tplNewyearDesc" },
];

/** Preview dimensions at the 720p tier (preview only — export
    dimensions come from getExportDimensions, CH-18). */
const RATIO_DIMS: Record<Ratio, { w: number; h: number }> = {
  "16:9": { w: 1280, h: 720 },
  "9:16": { w: 720, h: 1280 },
  "1:1": { w: 720, h: 720 },
  "4:5": { w: 720, h: 900 },
};

/** Tier-only export sizes (CH-17): 720p / 1080p / 1440p (2K) / 4K.
    The tier fixes the SHORT edge; the ratio fixes the shape, so the
    label below is the 16:9 size and the real output size is
    getExportDimensions(tier, ratio). 1080p is the default. */
const RESOLUTIONS: { id: Resolution; label: string; dims: string }[] = [
  { id: "720p", label: "720p (1280×720)", dims: "1280 × 720" },
  { id: "1080p", label: "1080p (1920×1080)", dims: "1920 × 1080" },
  { id: "1440p", label: "1440p / 2K (2560×1440)", dims: "2560 × 1440" },
  { id: "4k", label: "4K UHD (3840×2160)", dims: "3840 × 2160" },
];

/** Duration presets (CH-16): the 30 s floor (R7). */
const DURATIONS = [30, 45, 60, 90];
// Reference matching budget: one AbortSignal timeout covers the whole
// match step (both Gemini passes). A key that is cooling down or a
// stalled call used to leave the panel on "Matching your reference…"
// for 45+ seconds with no result — now the step fails fast with a
// clear note and the photo falls back to Zoom+Pan instead of sitting
// on Reference Match with no scene.
const MATCH_TIMEOUT_MS = 45_000;
// The live preview loop follows the export duration exactly (owner,
// 2026-12-03): the preview shows precisely what the export will be —
// same length, same timing — so the trend line finishes in the preview
// just as it does in the export. There is no separate fixed loop length;
// the running loop reads it from loopSecondsRef, kept in sync with the
// duration state below.
const PRESETS_KEY = "itcs_video_presets";

type SavedPreset = {
  id: string;
  name: string;
  style: MotionStyle;
  duration: number;
  fps: 30 | 60;
  resolution: Resolution;
};

/** What Gemini observed in a reference image, and how the look is recreated. */
type ReferenceLook = {
  subject: string;
  summary: string;
  palette: string[];
  direction: "left" | "right" | null;
  pace: "slow" | "normal" | "fast";
  /** How many elements the generic engine observed (reference style only). */
  elements?: number;
};

/** One render in the sequential queue. Settings are snapshotted at queue time.
    CH-29/CH-52 (Gate 1 / P1): a job carries its verification result
    (`measured`) and a `verifying` flag; a file that fails verification
    is "incomplete", never "done". `retryCount` allows one Retry.
    CH-26 (Gate 1 / P4): `settings` is the whole ExportSettings
    snapshot (CH-04 type shape), frozen at queue time — a job's
    settings are immutable once queued, changing a control affects
    only later jobs, and the card shows the snapshotted settings.
    The palette / scene / scorer result are snapshotted with it, so a
    later reference match cannot change a queued job's picture either.
    CH-30 (Gate 1 / P4): a finished job keeps its `blob` in this tab
    so a revoked URL can be re-downloaded free; `urlRevoked` marks a
    URL the 10-URL cap took back. */
type RenderJob = {
  id: string;
  label: string;
  status: "queued" | "rendering" | "done" | "failed" | "incomplete";
  progress: number;
  downloadUrl: string;
  error: string;
  /** True while the finished file is being measured (CH-02). */
  verifying: boolean;
  /** Measured numbers from the verifier; null until verified. */
  measured: VerificationResult | null;
  /** Scheduler stats for the finished render (CH-56) — median/max
      draw ms, wall-clock and slow frames, so a slow-machine failure
      is measurable on the job card instead of guessed. Null until
      the scheduler finishes. */
  scheduler: SchedulerStats | null;
  /** Retries used (max 1, CH-52). */
  retryCount: number;
  /** ExportSettings snapshot, frozen at queue time (CH-26). `w`/`h`
      are the queue-time getExportDimensions(tier, ratio) result;
      `template` is the template id; `bitrate` is Mbps; `imageHash`
      identifies the queued image; `sceneId` the observed scene. */
  settings: Readonly<{
    template: MotionStyle;
    duration: number;
    fps: 30 | 60;
    /** Resolution tier + ratio (CH-18): export dimensions are
        getExportDimensions(tier, ratio) — w/h below are derived
        from that pair at queue time, never from a tier alone. */
    tier: ExportTier;
    ratio: ExportRatio;
    w: number;
    h: number;
    format: ExportFormat;
    bitrate: number;
    imageHash: string;
    sceneId: string;
  }>;
  /** Palette / scene / scorer result snapshotted at queue time
      (CH-26) — the draw guard scores the job, not whatever the
      picker shows by the time it renders. */
  palette: string[];
  scene: ObservedScene | null;
  score: (TemplateScore & { allowDiscard: boolean }) | null;
  /** Finished file kept in this tab for Re-download (CH-30). */
  blob: Blob | null;
  /** True when the live object URL was revoked by the 10-URL cap. */
  urlRevoked: boolean;
  imageDataUrl: string;
  imageName: string;
};

/** FNV-1a hash of a string, hex — snapshot identity for the queued
    image / observed scene (CH-26). */
function hashString(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16);
}

/** CH-51: draw the source image ONCE to an offscreen working canvas
    (capped at the export size, max 4K) and reuse that canvas for
    every frame, instead of re-scaling the full source image on every
    frame. A 12 MP source is scaled once, not 900–5,400 times. The
    working copy is never upscaled past the source's natural size, and
    the export canvas itself stays at full export resolution — the
    delivered file is never softened by a working-size downscale. */
export function prepareSourceCanvas(
  img: HTMLImageElement | HTMLCanvasElement,
  maxW: number,
  maxH: number,
): HTMLCanvasElement {
  const scale = Math.min(1, maxW / img.width, maxH / img.height);
  const c = document.createElement("canvas");
  c.width = Math.max(2, Math.round(img.width * scale));
  c.height = Math.max(2, Math.round(img.height * scale));
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("This browser cannot render video.");
  ctx.drawImage(img, 0, 0, c.width, c.height);
  return c;
}

/** CH-28: the no-image guard message — shown in the preview instead
    of a black canvas, and by the render path when it refuses to
    queue. One wording everywhere. */

/** Deterministic PRNG so the procedural backgrounds look identical on every render. */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** True for the procedural animated backgrounds, which need no uploaded image. */
function isProceduralStyle(style: MotionStyle) {
  return style === "starfield" || style === "bargraph" || style === "finchart" || style === "sale" || style === "eid" || style === "newyear" || style === "reference" || style === "infographic" || style === "tech" || style === "flow";
}

/** Soft radial glow sprite, pre-rendered once and reused for stars and glows. */
let glowSprite: HTMLCanvasElement | null = null;
function getGlowSprite() {
  if (glowSprite) return glowSprite;
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const g = c.getContext("2d");
  if (g) {
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, "rgba(255,255,255,1)");
    grad.addColorStop(0.25, "rgba(190,225,255,0.55)");
    grad.addColorStop(0.6, "rgba(120,180,255,0.14)");
    grad.addColorStop(1, "rgba(120,180,255,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
  }
  glowSprite = c;
  return c;
}

/** Small integer hash in [0, 1) — picks the few brighter halftone dots, stably. */
function hash2(x: number, y: number) {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (((h ^ (h >>> 16)) >>> 0) % 1000) / 1000;
}

type StarfieldStar = { x: number; y: number; size: number; phase: number; speed: number };
/** Twinkling 4-point stars (fraction coords, size as a fraction of the short side). */
const STARFIELD_STARS: StarfieldStar[] = (() => {
  const rnd = mulberry32(20261201);
  const stars: StarfieldStar[] = [];
  for (let i = 0; i < 64; i++) {
    stars.push({
      x: rnd(),
      y: rnd(),
      size: 0.006 + rnd() * rnd() * 0.03,
      phase: rnd() * Math.PI * 2,
      speed: 0.4 + rnd() * 1.1,
    });
  }
  return stars;
})();

/**
 * Procedural "Glowing Stars Background" — matches the owner's reference:
 * deep navy gradient, halftone square-dot grid, twinkling 4-point stars,
 * and a diagonal wave sweeping left -> right that flares the dots bright
 * cyan as it passes. `t` is the ambient loop phase (0..1 per 10 s
 * cycle, CH-21) — the caller passes loopPhase, not clip-`t`.
 */
function drawStarfieldFrame(ctx: CanvasRenderingContext2D, W: number, H: number, t: number) {
  const bg = ctx.createRadialGradient(W * 0.42, H * 0.38, 0, W * 0.42, H * 0.38, Math.max(W, H) * 0.75);
  bg.addColorStop(0, "#0e2a55");
  bg.addColorStop(0.55, "#0a1e42");
  bg.addColorStop(1, "#050d1f");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Halftone dot grid (square dots, like the reference).
  const spacing = W / 132;
  const cols = Math.ceil(W / spacing);
  const rows = Math.ceil(H / spacing);
  const dot = spacing * 0.27;
  ctx.fillStyle = "rgba(96,150,225,0.5)";
  for (let r = 0; r < rows; r++) {
    const y = (r + 0.5) * spacing;
    for (let c = 0; c < cols; c++) {
      const x = (c + 0.5) * spacing;
      ctx.fillRect(x - dot / 2, y - dot / 2, dot, dot);
    }
  }
  // A few dots are brighter even away from the wave.
  ctx.fillStyle = "rgba(190,220,255,0.85)";
  for (let r = 0; r < rows; r++) {
    const y = (r + 0.5) * spacing;
    for (let c = 0; c < cols; c++) {
      if (hash2(c, r) < 0.008) {
        const x = (c + 0.5) * spacing;
        ctx.fillRect(x - dot / 2, y - dot / 2, dot, dot);
      }
    }
  }
  // Diagonal wave sweeping left -> right: dots near the front flare cyan.
  const front = -0.05 + t * 1.35;
  for (let r = 0; r < rows; r++) {
    const y = (r + 0.5) * spacing;
    const yf = y / H;
    for (let c = 0; c < cols; c++) {
      const x = (c + 0.5) * spacing;
      const u = x / W + 0.32 * yf;
      const d = u - front;
      let boost = 0;
      if (d >= 0 && d < 0.03) boost = 1 - d / 0.03;
      else if (d < 0 && d >= -0.12) boost = 0.35 * (1 + d / 0.12);
      if (boost <= 0.05) continue;
      const s = dot * (1 + boost * 0.9);
      ctx.fillStyle = `rgba(90,215,255,${(0.25 + 0.75 * boost).toFixed(3)})`;
      ctx.fillRect(x - s / 2, y - s / 2, s, s);
    }
  }

  // Twinkling 4-point stars.
  const sprite = getGlowSprite();
  const unit = Math.min(W, H);
  for (const s of STARFIELD_STARS) {
    const tw = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(s.phase + t * Math.PI * 2 * s.speed));
    const x = s.x * W;
    const y = s.y * H;
    const arm = s.size * unit;
    const halo = arm * 3.4;
    ctx.globalAlpha = tw * 0.85;
    ctx.drawImage(sprite, x - halo / 2, y - halo / 2, halo, halo);
    ctx.globalAlpha = tw;
    ctx.strokeStyle = "#eaf6ff";
    ctx.lineWidth = Math.max(1, arm * 0.07);
    ctx.beginPath();
    ctx.moveTo(x - arm, y);
    ctx.lineTo(x + arm, y);
    ctx.moveTo(x, y - arm);
    ctx.lineTo(x, y + arm);
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(x, y, Math.max(1, arm * 0.1), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

type FestiveLight = { x: number; y: number; size: number; phase: number; speed: number; warm: boolean };
/** Warm fairy lights scattered over the photo (fraction coords). */
const FESTIVE_LIGHTS: FestiveLight[] = (() => {
  const rnd = mulberry32(20261203);
  const lights: FestiveLight[] = [];
  for (let i = 0; i < 48; i++) {
    lights.push({
      x: rnd(),
      y: rnd(),
      size: 0.004 + rnd() * rnd() * 0.016,
      phase: rnd() * Math.PI * 2,
      speed: 0.5 + rnd() * 1.2,
      warm: rnd() < 0.7,
    });
  }
  return lights;
})();

type SnowFlake = { x: number; y: number; r: number; speed: number; drift: number; phase: number };
/** Snowflakes: `speed` is the fraction of the frame height a flake
    falls over the whole clip, so the snowfall stays visible. */
const FESTIVE_SNOW: SnowFlake[] = (() => {
  const rnd = mulberry32(20261204);
  const flakes: SnowFlake[] = [];
  for (let i = 0; i < 90; i++) {
    flakes.push({
      x: rnd(),
      y: rnd(),
      r: 0.0012 + rnd() * rnd() * 0.0035,
      speed: 0.35 + rnd() * 0.6,
      drift: (rnd() - 0.5) * 0.04,
      phase: rnd() * Math.PI * 2,
    });
  }
  return flakes;
})();

/**
 * Living overlay for festive/snow photos: warm fairy lights twinkle
 * and snow falls gently over the photo. The photo itself is never
 * redrawn — this only animates light and snow on top of it, in the
 * same seeded style as the starfield template, so the preview and
 * the export show the same lights in the same places. `t` is the
 * ambient loop phase (0..1 per 10 s cycle, CH-21).
 */
function drawFestiveOverlay(ctx: CanvasRenderingContext2D, W: number, H: number, t: number) {
  const sprite = getGlowSprite();
  const unit = Math.min(W, H);
  for (const l of FESTIVE_LIGHTS) {
    const tw = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(l.phase + t * Math.PI * 2 * l.speed));
    const x = l.x * W;
    const y = l.y * H;
    const halo = l.size * unit * 6;
    ctx.globalAlpha = tw * 0.8;
    ctx.drawImage(sprite, x - halo / 2, y - halo / 2, halo, halo);
    ctx.globalAlpha = tw;
    ctx.fillStyle = l.warm ? "#ffd166" : "#eaf6ff";
    ctx.beginPath();
    ctx.arc(x, y, Math.max(1, l.size * unit * 0.55), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Falling snow: flakes wrap from the bottom back to the top.
  ctx.fillStyle = "#ffffff";
  for (const f of FESTIVE_SNOW) {
    const fall = (f.y + t * f.speed) % 1;
    const sway = Math.sin(f.phase + t * Math.PI * 2 * 0.7) * f.drift;
    const x = (((f.x + sway) % 1) + 1) % 1 * W;
    const y = fall * H;
    const r = Math.max(0.8, f.r * unit);
    ctx.globalAlpha = 0.35 + 0.45 * (0.5 + 0.5 * Math.sin(f.phase + t * Math.PI * 2));
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** Bar colours left -> right (blue -> teal -> green -> yellow-green -> gold). */
const BAR_COLORS = ["#3b82f6", "#2ea8c9", "#22b893", "#22c55e", "#4ade80", "#7cc24a", "#a3e635", "#c8d94a", "#d4b13c", "#d9a521"];
/** Bar heights as a fraction of H above the baseline, rising left -> right. */
const BAR_HEIGHTS = [0.1, 0.13, 0.16, 0.2, 0.24, 0.28, 0.32, 0.37, 0.42, 0.47];

type BarGraphParticle = { x: number; y: number; r: number; speed: number; phase: number; gold: boolean };
const BARGRAPH_PARTICLES: BarGraphParticle[] = (() => {
  const rnd = mulberry32(20261202);
  const ps: BarGraphParticle[] = [];
  for (let i = 0; i < 36; i++) {
    ps.push({ x: rnd(), y: rnd(), r: 0.001 + rnd() * 0.0025, speed: 0.02 + rnd() * 0.05, phase: rnd() * Math.PI * 2, gold: rnd() < 0.25 });
  }
  return ps;
})();

/**
 * Procedural "Rising Bar Graph" — matches the owner's second reference:
 * dark navy background with a faint grid and floating particles, ten bars
 * rising left -> right (blue -> green -> gold), a glowing cyan trend curve
 * sweeping up to a pulsing target ring, a dashed line across the bars, and
 * a thin white line chart continuing to the right. `t` is 0..1 across the clip.
 */
function drawBarGraphFrame(ctx: CanvasRenderingContext2D, W: number, H: number, t: number) {
  const u = Math.min(W, H) / 1080; // scale unit: 1 at 1080p, 2 at 4K
  const bg = ctx.createRadialGradient(W * 0.72, H * 0.25, 0, W * 0.72, H * 0.25, Math.max(W, H) * 0.85);
  bg.addColorStop(0, "#0c2247");
  bg.addColorStop(0.55, "#081226");
  bg.addColorStop(1, "#050b1c");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Faint grid.
  ctx.strokeStyle = "rgba(120,160,220,0.07)";
  ctx.lineWidth = 1;
  const stepX = W * 0.055;
  const stepY = H * 0.055;
  ctx.beginPath();
  for (let x = stepX; x < W; x += stepX) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
  }
  for (let y = stepY; y < H; y += stepY) {
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
  }
  ctx.stroke();

  // Soft bokeh blobs.
  const sprite = getGlowSprite();
  const bokehRnd = mulberry32(4242);
  for (let i = 0; i < 12; i++) {
    const bx = bokehRnd() * W;
    const by = bokehRnd() * H;
    const bs = (0.05 + bokehRnd() * 0.07) * W;
    ctx.globalAlpha = 0.05;
    ctx.drawImage(sprite, bx - bs / 2, by - bs / 2, bs, bs);
  }
  ctx.globalAlpha = 1;

  // Floating particles drifting slowly upward.
  for (const p of BARGRAPH_PARTICLES) {
    const py = (((p.y - t * p.speed) % 1) + 1) % 1;
    const a = 0.3 + 0.5 * (0.5 + 0.5 * Math.sin(p.phase + t * Math.PI * 2));
    ctx.globalAlpha = a;
    ctx.fillStyle = p.gold ? "#ffd97a" : "#bfe3ff";
    ctx.beginPath();
    ctx.arc(p.x * W, py * H, Math.max(1, p.r * Math.min(W, H)), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Bars.
  const baseline = H * 0.87;
  const x0 = W * 0.115;
  const x1 = W * 0.685;
  const gap = W * 0.011;
  const barW = (x1 - x0 - 9 * gap) / 10;
  const barCenters: number[] = [];
  for (let i = 0; i < 10; i++) {
    const bx = x0 + i * (barW + gap);
    barCenters.push(bx + barW / 2);
    const prog = Math.min(1, Math.max(0, (t * 1.1 - i * 0.055) / 0.5));
    const e = 1 - Math.pow(1 - prog, 3);
    const h = BAR_HEIGHTS[i]! * H * e;
    if (h <= 0) continue;
    const grad = ctx.createLinearGradient(0, baseline - h, 0, baseline);
    grad.addColorStop(0, BAR_COLORS[i]!);
    grad.addColorStop(1, "#0a1a2e");
    ctx.fillStyle = grad;
    ctx.fillRect(bx, baseline - h, barW, h);
    ctx.strokeStyle = "rgba(255,255,255,0.28)";
    ctx.lineWidth = Math.max(1, W * 0.0006);
    ctx.strokeRect(bx, baseline - h, barW, h);
  }

  // Dashed line across the bars, rising gently.
  const dashPts = barCenters.map((cx, i) => ({ x: cx, y: baseline - BAR_HEIGHTS[i]! * H * 0.62 }));
  const dashReveal = Math.min(1, Math.max(0, (t - 0.15) / 0.7));
  const dashCount = dashPts.length - 1;
  const dashDrawn = dashReveal * dashCount;
  ctx.strokeStyle = "rgba(180,220,255,0.8)";
  ctx.lineWidth = Math.max(1, 1.4 * u);
  ctx.setLineDash([7 * u, 6 * u]);
  ctx.beginPath();
  for (let i = 0; i < dashCount; i++) {
    if (i > dashDrawn) break;
    const a = dashPts[i]!;
    const b = dashPts[i + 1]!;
    const f = Math.min(1, dashDrawn - i);
    const ex = a.x + (b.x - a.x) * f;
    const ey = a.y + (b.y - a.y) * f;
    if (i === 0) ctx.moveTo(a.x, a.y);
    ctx.lineTo(ex, ey);
  }
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = "#dff1ff";
  for (let i = 0; i < dashPts.length; i++) {
    if (i > dashDrawn + 0.001) break;
    const p = dashPts[i]!;
    ctx.beginPath();
    ctx.arc(p.x, p.y, Math.max(1.5, 3 * u), 0, Math.PI * 2);
    ctx.fill();
  }

  // Glowing cyan trend curve sweeping up to the target.
  const p0 = { x: x0 + barW * 0.2, y: baseline - BAR_HEIGHTS[0]! * H * 0.75 };
  const pc = { x: W * 0.4, y: H * 0.74 };
  const p1 = { x: W * 0.7, y: H * 0.27 };
  const curveReveal = Math.min(1, t / 0.85);
  const SEG = 64;
  const curvePts: { x: number; y: number }[] = [];
  for (let i = 0; i <= SEG; i++) {
    const s = i / SEG;
    const q = 1 - s;
    curvePts.push({
      x: q * q * p0.x + 2 * q * s * pc.x + s * s * p1.x,
      y: q * q * p0.y + 2 * q * s * pc.y + s * s * p1.y,
    });
  }
  const drawn = curveReveal * SEG;
  const trace = (width: number, style: string) => {
    ctx.strokeStyle = style;
    ctx.lineWidth = width;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.beginPath();
    for (let i = 0; i < SEG; i++) {
      if (i > drawn) break;
      const a = curvePts[i]!;
      const b = curvePts[i + 1]!;
      const f = Math.min(1, drawn - i);
      const ex = a.x + (b.x - a.x) * f;
      const ey = a.y + (b.y - a.y) * f;
      if (i === 0) ctx.moveTo(a.x, a.y);
      ctx.lineTo(ex, ey);
    }
    ctx.stroke();
  };
  trace(12 * u, "rgba(34,211,238,0.16)");
  trace(5 * u, "rgba(34,211,238,0.55)");
  trace(2.2 * u, "rgba(255,255,255,0.95)");
  // Glowing head at the current end of the curve.
  const headIdx = Math.min(SEG, Math.floor(drawn));
  const head = curvePts[headIdx]!;
  const headSize = 26 * u;
  ctx.globalAlpha = 0.9;
  ctx.drawImage(sprite, head.x - headSize / 2, head.y - headSize / 2, headSize, headSize);
  ctx.globalAlpha = 1;

  // Target ring + starburst at the curve's end, with a warm glow behind it.
  if (curveReveal >= 0.99) {
    const pulse = 1 + 0.04 * Math.sin(t * Math.PI * 4);
    const glowR = W * 0.09;
    const warm = ctx.createRadialGradient(p1.x, p1.y, 0, p1.x, p1.y, glowR);
    warm.addColorStop(0, "rgba(255,180,60,0.14)");
    warm.addColorStop(1, "rgba(255,180,60,0)");
    ctx.fillStyle = warm;
    ctx.fillRect(p1.x - glowR, p1.y - glowR, glowR * 2, glowR * 2);
    ctx.strokeStyle = "rgba(80,200,255,0.8)";
    ctx.lineWidth = Math.max(1, 2 * u);
    ctx.beginPath();
    ctx.arc(p1.x, p1.y, W * 0.045 * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,0.85)";
    ctx.lineWidth = Math.max(1, 1.6 * u);
    ctx.beginPath();
    ctx.arc(p1.x, p1.y, W * 0.022 * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,0.9)";
    ctx.lineWidth = Math.max(1, 1.5 * u);
    ctx.beginPath();
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      const r0 = W * 0.008;
      const r1 = W * 0.02;
      ctx.moveTo(p1.x + Math.cos(a) * r0, p1.y + Math.sin(a) * r0);
      ctx.lineTo(p1.x + Math.cos(a) * r1, p1.y + Math.sin(a) * r1);
    }
    ctx.stroke();
  }

  // Thin white line chart continuing to the right of the target.
  const zig: { x: number; y: number }[] = [
    { x: 0.7, y: 0.27 },
    { x: 0.79, y: 0.42 },
    { x: 0.855, y: 0.33 },
    { x: 0.895, y: 0.49 },
    { x: 0.965, y: 0.25 },
  ].map((p) => ({ x: p.x * W, y: p.y * H }));
  const zigReveal = Math.min(1, Math.max(0, (t - 0.8) / 0.2));
  const zigDrawn = zigReveal * (zig.length - 1);
  ctx.strokeStyle = "rgba(255,255,255,0.85)";
  ctx.lineWidth = Math.max(1, 1.6 * u);
  ctx.beginPath();
  for (let i = 0; i < zig.length - 1; i++) {
    if (i > zigDrawn) break;
    const a = zig[i]!;
    const b = zig[i + 1]!;
    const f = Math.min(1, zigDrawn - i);
    const ex = a.x + (b.x - a.x) * f;
    const ey = a.y + (b.y - a.y) * f;
    if (i === 0) ctx.moveTo(a.x, a.y);
    ctx.lineTo(ex, ey);
  }
  ctx.stroke();
  ctx.fillStyle = "#ffffff";
  for (let i = 0; i < zig.length; i++) {
    if (i > zigDrawn + 0.001) break;
    const p = zig[i]!;
    ctx.beginPath();
    ctx.arc(p.x, p.y, Math.max(1.5, 3.5 * u), 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Quarterly bar heights as a fraction of the chart area above the baseline.
 * Q4 is > 1 on purpose: in the owner's reference the Q4 bar overflows above
 * the top edge of the card (its top sits at ~0.074H, above cardY0 = 0.10H). */
const FINCHART_HEIGHTS = [0.38, 0.56, 0.74, 1.19];
/** Default bar colours, top -> mid (owner's reference: pink, orange, yellow, purple/blue). */
const FINCHART_COLORS: [string, string][] = [
  ["#f472b6", "#be185d"],
  ["#fb923c", "#c2410c"],
  ["#facc15", "#a16207"],
  ["#818cf8", "#4338ca"],
];
const FINCHART_LABELS = ["Q1", "Q2", "Q3", "Q4"];
const FINCHART_FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

/** Darken a #rrggbb colour by factor f (0..1) — derives a bar's mid colour from a reference palette colour. */
function shadeHex(hex: string, f: number): string {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, Math.round(((n >> 16) & 255) * f)));
  const g = Math.max(0, Math.min(255, Math.round(((n >> 8) & 255) * f)));
  const b = Math.max(0, Math.min(255, Math.round((n & 255) * f)));
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, "0")}`;
}

/** Rounded-rectangle path (manual arcs — no reliance on ctx.roundRect). */
function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

/** Rounded-top-only rectangle path (bars, header strip). */
function rrTop(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rad = Math.max(0, Math.min(r, w / 2, h));
  ctx.beginPath();
  ctx.moveTo(x, y + h);
  ctx.lineTo(x, y + rad);
  ctx.arcTo(x, y, x + rad, y, rad);
  ctx.lineTo(x + w - rad, y);
  ctx.arcTo(x + w, y, x + w, y + rad, rad);
  ctx.lineTo(x + w, y + h);
  ctx.closePath();
}

/**
 * Procedural "Financial Growth Chart" — matches the owner's reference video:
 * dark navy grid backdrop, a rounded card with a header strip
 * ("FINANCIAL PERFORMANCE & GROWTH TRAJECTORY"), four bars rising one by
 * one (Q1 pink, Q2 orange, Q3 yellow, Q4 purple/blue, tallest — Q4 is tall
 * enough to overflow above the card's top edge, as in the reference), a glowing
 * cyan trend line with an arrow that draws across the bar tops as they rise
 * and STOPS at the top of Q3 (it never goes to Q4), Q1–Q4 axis labels, and a
 * "TOTAL GROWTH +284.5%" badge. `t` is 0..1 across the clip. `palette` (from reference matching) replaces the four bar-top
 * colours when supplied. The chart fills the frame — a supplied reference
 * image is NOT drawn over it, because the image's flat pixels cannot be
 * split into moving elements; the look is recreated procedurally.
 */
/** Geometry of the Financial Growth Chart — one source of truth for
    the static layer and the per-frame dynamic draws (CH-56). */
type FinChartGeometry = {
  u: number;
  cardX0: number;
  cardX1: number;
  cardY0: number;
  cardY1: number;
  cardW: number;
  cardH: number;
  cardR: number;
  headerH: number;
  chartTop: number;
  baseline: number;
  chartH: number;
  spacing: number;
  centers: number[];
  barW: number;
};
function finChartGeometry(W: number, H: number): FinChartGeometry {
  const u = Math.min(W, H) / 1080;
  const cardX0 = W * 0.06;
  const cardX1 = W * 0.94;
  const cardY0 = H * 0.1;
  const cardY1 = H * 0.9;
  const cardW = cardX1 - cardX0;
  const cardH = cardY1 - cardY0;
  const cardR = Math.min(W, H) * 0.02;
  const headerH = cardH * 0.085;
  const chartTop = cardY0 + headerH + cardH * 0.02;
  const baseline = cardY0 + cardH * 0.83;
  const chartH = baseline - chartTop;
  const spacing = cardW * 0.18;
  const centers = FINCHART_LABELS.map((_, i) => cardX0 + cardW * 0.18 + i * spacing);
  const barW = cardW * 0.062;
  return { u, cardX0, cardX1, cardY0, cardY1, cardW, cardH, cardR, headerH, chartTop, baseline, chartH, spacing, centers, barW };
}

/** The chart's `t`-independent layers (CH-56): backdrop gradient +
    grid, card + inner grid, header strip + dots + header text. These
    never change across a clip, so a 30 s export was re-painting them
    900 times — most of the per-frame cost at 1440p. Drawn once per
    render into a layer canvas by `buildFinChartStaticLayer` and
    blitted per frame. The baseline / Q-labels stay in the dynamic
    draw (paint order: they sit OVER the bar bottoms). */
function drawFinChartStatic(ctx: CanvasRenderingContext2D, W: number, H: number): void {
  const g = finChartGeometry(W, H);
  const { cardX0, cardX1, cardY0, cardY1, cardW, cardH, cardR, headerH } = g;
  // Dark navy backdrop + faint grid (brand navy / dark slate).
  const bg = ctx.createRadialGradient(W * 0.5, H * 0.32, 0, W * 0.5, H * 0.32, Math.max(W, H) * 0.85);
  bg.addColorStop(0, "#0c1e42");
  bg.addColorStop(0.55, "#081226");
  bg.addColorStop(1, "#04081a");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "rgba(120,160,220,0.06)";
  ctx.lineWidth = 1;
  const stepX = W * 0.055;
  const stepY = H * 0.055;
  ctx.beginPath();
  for (let x = stepX; x < W; x += stepX) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
  }
  for (let y = stepY; y < H; y += stepY) {
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
  }
  ctx.stroke();

  // Card.
  const cardGrad = ctx.createLinearGradient(0, cardY0, 0, cardY1);
  cardGrad.addColorStop(0, "#0e1828");
  cardGrad.addColorStop(1, "#0a1120");
  rr(ctx, cardX0, cardY0, cardW, cardH, cardR);
  ctx.fillStyle = cardGrad;
  ctx.fill();
  // Faint grid inside the card.
  ctx.save();
  rr(ctx, cardX0, cardY0, cardW, cardH, cardR);
  ctx.clip();
  ctx.strokeStyle = "rgba(120,160,220,0.05)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = cardX0 + stepX; x < cardX1; x += stepX) {
    ctx.moveTo(x, cardY0);
    ctx.lineTo(x, cardY1);
  }
  for (let y = cardY0 + stepY; y < cardY1; y += stepY) {
    ctx.moveTo(cardX0, y);
    ctx.lineTo(cardX1, y);
  }
  ctx.stroke();
  ctx.restore();

  // Header strip.
  rrTop(ctx, cardX0, cardY0, cardW, headerH, cardR);
  ctx.fillStyle = "#1b2536";
  ctx.fill();
  // Card outline (drawn after the header so the border stays on top).
  rr(ctx, cardX0, cardY0, cardW, cardH, cardR);
  ctx.strokeStyle = "rgba(148,163,184,0.30)";
  ctx.lineWidth = Math.max(1, 1.5 * g.u);
  ctx.stroke();
  // Three dots + header text.
  const dotR = headerH * 0.16;
  const dotY = cardY0 + headerH / 2;
  const dotX0 = cardX0 + cardW * 0.022;
  const dotColors = ["#ef4444", "#f59e0b", "#10b981"];
  dotColors.forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.arc(dotX0 + i * dotR * 2.6, dotY, dotR, 0, Math.PI * 2);
    ctx.fill();
  });
  const headerLabel = "FINANCIAL PERFORMANCE & GROWTH TRAJECTORY";
  const textX = dotX0 + 3 * dotR * 2.6 + dotR * 1.2;
  const maxTextW = cardX1 - cardW * 0.02 - textX;
  let fontPx = headerH * 0.36;
  ctx.font = `600 ${fontPx.toFixed(1)}px ${FINCHART_FONT}`;
  while (fontPx > 6 * g.u && ctx.measureText(headerLabel).width > maxTextW) {
    fontPx *= 0.94;
    ctx.font = `600 ${fontPx.toFixed(1)}px ${FINCHART_FONT}`;
  }
  ctx.fillStyle = "#cbd5e1";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(headerLabel, textX, dotY);
}

/** Pre-render the chart's static layers once per render (CH-56).
    Exported for the test-video-export harness page, which checks
    the layer blit against a fresh paint pixel-for-pixel. Returns
    null when no 2D context is available — the caller then draws
    the static layers fresh per frame, as before. */
export function buildFinChartStaticLayer(W: number, H: number): HTMLCanvasElement | null {
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d");
  if (!g) return null;
  drawFinChartStatic(g, W, H);
  return c;
}

/** Pre-rendered per-colour glow sprites (CH-56) — the bars used to
    get their halo from `ctx.shadowBlur`, the most expensive canvas
    op in software rendering. A radial-gradient sprite blitted behind
    the bar costs one drawImage and looks the same at video size. */
const barGlowSprites = new Map<string, HTMLCanvasElement>();
function getBarGlowSprite(color: string): HTMLCanvasElement {
  const hit = barGlowSprites.get(color);
  if (hit) return hit;
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const g = c.getContext("2d");
  if (g) {
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, hexWithAlpha(color, 0.55));
    grad.addColorStop(0.5, hexWithAlpha(color, 0.18));
    grad.addColorStop(1, hexWithAlpha(color, 0));
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
  }
  barGlowSprites.set(color, c);
  return c;
}

function drawFinChartFrame(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  t: number,
  palette?: string[],
  /** Pre-rendered static layer (CH-56) — when supplied, the backdrop /
      card / header are blitted instead of re-painted per frame. */
  staticLayer?: HTMLCanvasElement | null
) {
  const { u, cardX0, cardX1, cardY0, cardW, headerH, baseline, chartH, spacing, centers, barW } =
    finChartGeometry(W, H);
  // CH-56: the static layers (backdrop, grids, card, header) are
  // pre-rendered once per render and blitted here — re-painting them
  // 900 times was most of the per-frame cost at 1440p. Without a
  // layer (live preview) they are drawn fresh, as before.
  if (staticLayer) {
    ctx.drawImage(staticLayer, 0, 0);
  } else {
    drawFinChartStatic(ctx, W, H);
  }

  // Bars, rising one by one — stretched across the whole clip
  // (owner, voice call 2026-12-07: the chart animation must span the
  // full video, not finish early and freeze). Q1 0.05–0.25, Q2
  // 0.27–0.47, Q3 0.49–0.69, Q4 0.71–0.91 — the last bar finishes
  // near the end, with the same 0.02 gap and ease as before. The
  // frame at t = 1 is unchanged: every bar is at full height.
  for (let i = 0; i < 4; i++) {
    const start = 0.05 + i * 0.22;
    const prog = Math.min(1, Math.max(0, (t - start) / 0.2));
    const e = 1 - Math.pow(1 - prog, 3);
    const h = FINCHART_HEIGHTS[i]! * chartH * e;
    if (h <= 0) continue;
    const cx = centers[i]!;
    const bx = cx - barW / 2;
    const top = baseline - h;
    // Soft shadow under the bar.
    ctx.fillStyle = "rgba(0,0,0,0.45)";
    ctx.beginPath();
    ctx.ellipse(cx, baseline + 4 * u, barW * 0.7, 5 * u, 0, 0, Math.PI * 2);
    ctx.fill();
    // Body: reference palette colour on top, fading to dark navy at the base.
    const topColor = palette?.[i] ?? FINCHART_COLORS[i]![0];
    const midColor = palette?.[i] ? shadeHex(palette[i]!, 0.55) : FINCHART_COLORS[i]![1];
    const grad = ctx.createLinearGradient(0, top, 0, baseline);
    grad.addColorStop(0, topColor);
    grad.addColorStop(0.55, midColor);
    grad.addColorStop(1, "#0a1322");
    // Soft glow behind the bar — a pre-rendered sprite (CH-56), not
    // shadowBlur: the blur was the most expensive canvas op in
    // software rendering at 1440p/4K.
    const glow = getBarGlowSprite(topColor);
    const gw = barW * 2.6;
    const gh = Math.max(h * 1.25, barW * 2.6);
    ctx.globalAlpha = 0.9;
    ctx.drawImage(glow, cx - gw / 2, top + h / 2 - gh / 2, gw, gh);
    ctx.globalAlpha = 1;
    rrTop(ctx, bx, top, barW, h, barW * 0.14);
    ctx.fillStyle = grad;
    ctx.fill();
    // Thin light edge on the left side, like the reference.
    ctx.strokeStyle = "rgba(255,255,255,0.45)";
    ctx.lineWidth = Math.max(1, 1.5 * u);
    ctx.beginPath();
    ctx.moveTo(bx + Math.max(2, barW * 0.06), top + barW * 0.14);
    ctx.lineTo(bx + Math.max(2, barW * 0.06), baseline - 2 * u);
    ctx.stroke();
  }

  // Baseline, ticks and Q1–Q4 labels.
  const axisX0 = cardX0 + cardW * 0.1;
  const axisX1 = cardX0 + cardW * 0.88;
  ctx.strokeStyle = "rgba(203,213,225,0.55)";
  ctx.lineWidth = Math.max(1, 1.5 * u);
  ctx.beginPath();
  ctx.moveTo(axisX0, baseline);
  ctx.lineTo(axisX1, baseline);
  ctx.stroke();
  ctx.font = `600 ${Math.max(9 * u, cardW * 0.016).toFixed(1)}px ${FINCHART_FONT}`;
  ctx.fillStyle = "#94a3b8";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  centers.forEach((cx, i) => {
    ctx.strokeStyle = "rgba(203,213,225,0.55)";
    ctx.lineWidth = Math.max(1, 1.5 * u);
    ctx.beginPath();
    ctx.moveTo(cx, baseline);
    ctx.lineTo(cx, baseline + 6 * u);
    ctx.stroke();
    ctx.fillText(FINCHART_LABELS[i]!, cx, baseline + 10 * u);
  });
  ctx.textAlign = "left";

  // Glowing cyan trend line, drawn across the bar tops as they rise — but it
  // STOPS at the top of Q3, like the owner's reference (it never goes to Q4).
  const topPts = centers.slice(0, 3).map((cx, i) => ({
    x: cx,
    y: baseline - FINCHART_HEIGHTS[i]! * chartH - H * 0.015,
  }));
  const startPt = {
    x: centers[0]! - spacing * 0.55,
    y: baseline - FINCHART_HEIGHTS[0]! * chartH * 0.42,
  };
  const ctrl = [startPt, ...topPts];
  const linePts: { x: number; y: number }[] = [];
  const SEG_PER = 24;
  for (let s = 0; s < ctrl.length - 1; s++) {
    const p0 = ctrl[Math.max(0, s - 1)]!;
    const p1 = ctrl[s]!;
    const p2 = ctrl[s + 1]!;
    const p3 = ctrl[Math.min(ctrl.length - 1, s + 2)]!;
    for (let k = 0; k < SEG_PER; k++) {
      const f = k / SEG_PER;
      linePts.push({
        x: 0.5 * (2 * p1.x + (-p0.x + p2.x) * f + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * f * f + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * f * f * f),
        y: 0.5 * (2 * p1.y + (-p0.y + p2.y) * f + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * f * f + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * f * f * f),
      });
    }
  }
  linePts.push(ctrl[ctrl.length - 1]!);
  // Trend line draws progressively across the whole clip (owner,
  // 2026-12-07): it starts as Q1 rises and finishes at t = 0.97, so
  // the line is still drawing in the last seconds instead of sitting
  // finished from t = 0.90. It still STOPS at the top of Q3, like
  // the owner's reference (it never goes to Q4).
  const lineT = Math.min(1, Math.max(0, (t - 0.15) / 0.82));
  const total = linePts.length - 1;
  const drawn = lineT * total;
  if (drawn > 0) {
    const trace = (width: number, style: string) => {
      ctx.strokeStyle = style;
      ctx.lineWidth = width;
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      ctx.beginPath();
      for (let i = 0; i < total; i++) {
        if (i > drawn) break;
        const a = linePts[i]!;
        const b = linePts[i + 1]!;
        const f = Math.min(1, drawn - i);
        const ex = a.x + (b.x - a.x) * f;
        const ey = a.y + (b.y - a.y) * f;
        if (i === 0) ctx.moveTo(a.x, a.y);
        ctx.lineTo(ex, ey);
      }
      ctx.stroke();
    };
    trace(11 * u, "rgba(0,173,241,0.18)");
    trace(4.5 * u, "rgba(0,173,241,0.55)");
    trace(2 * u, "rgba(255,255,255,0.95)");
    // Arrowhead at the moving head of the line.
    const hi = Math.min(total, Math.floor(drawn));
    const head = linePts[hi]!;
    const prev = linePts[Math.max(0, hi - 1)]!;
    const ang = Math.atan2(head.y - prev.y, head.x - prev.x);
    const pulse = lineT >= 1 ? 1 + 0.05 * Math.sin(t * Math.PI * 4) : 1;
    const arrowLen = Math.min(W, H) * 0.042 * pulse;
    const arrowHalf = arrowLen * 0.31;
    const sprite = getGlowSprite();
    const gs = arrowLen * 3.2;
    ctx.globalAlpha = 0.85;
    ctx.drawImage(sprite, head.x - gs / 2, head.y - gs / 2, gs, gs);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = "rgba(0,173,241,0.55)";
    ctx.lineWidth = Math.max(1, 1.2 * u);
    ctx.beginPath();
    ctx.arc(head.x, head.y, arrowLen * 0.95, 0, Math.PI * 2);
    ctx.stroke();
    const bx = head.x - Math.cos(ang) * arrowLen;
    const by = head.y - Math.sin(ang) * arrowLen;
    const px = -Math.sin(ang);
    const py = Math.cos(ang);
    ctx.fillStyle = "#00adf1";
    ctx.beginPath();
    ctx.moveTo(head.x, head.y);
    ctx.lineTo(bx + px * arrowHalf, by + py * arrowHalf);
    ctx.lineTo(bx - px * arrowHalf, by - py * arrowHalf);
    ctx.closePath();
    ctx.fill();
  }

  // "TOTAL GROWTH +284.5%" badge, drawn last so it sits over the Q4 bar like the reference.
  const badgeAlpha = Math.min(1, t / 0.05);
  if (badgeAlpha > 0) {
    ctx.save();
    ctx.globalAlpha = badgeAlpha;
    const badgeW = cardW * 0.2;
    const badgeH = badgeW * 0.32;
    const badgeX1 = cardX1 - cardW * 0.035;
    const badgeX0 = badgeX1 - badgeW;
    const badgeY0 = cardY0 + headerH + chartH * 0.22;
    rr(ctx, badgeX0, badgeY0, badgeW, badgeH, badgeH * 0.28);
    ctx.fillStyle = "#141d2e";
    ctx.fill();
    ctx.strokeStyle = "rgba(148,163,184,0.35)";
    ctx.lineWidth = Math.max(1, 1.2 * u);
    ctx.stroke();
    const ccx = badgeX0 + badgeH * 0.42;
    const ccy = badgeY0 + badgeH / 2;
    const cr = badgeH * 0.27;
    ctx.fillStyle = "#10b981";
    ctx.beginPath();
    ctx.arc(ccx, ccy, cr, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = Math.max(1, 1.6 * u);
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(ccx - cr * 0.55, ccy + cr * 0.25);
    ctx.lineTo(ccx - cr * 0.15, ccy - cr * 0.05);
    ctx.lineTo(ccx + cr * 0.1, ccy + cr * 0.15);
    ctx.lineTo(ccx + cr * 0.55, ccy - cr * 0.3);
    ctx.stroke();
    const tx = ccx + cr + badgeH * 0.16;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#94a3b8";
    ctx.font = `600 ${(badgeH * 0.17).toFixed(1)}px ${FINCHART_FONT}`;
    ctx.fillText("TOTAL GROWTH", tx, badgeY0 + badgeH * 0.34);
    ctx.fillStyle = "#ffffff";
    ctx.font = `700 ${(badgeH * 0.3).toFixed(1)}px ${FINCHART_FONT}`;
    ctx.fillText("+284.5%", tx, badgeY0 + badgeH * 0.7);
    ctx.restore();
  }
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
}

/** Ease-out-back overshoot for pop-in text (p is 0..1). */
function easeOutBack(p: number) {
  const c = 1.70158;
  const q = p - 1;
  return 1 + (c + 1) * q * q * q + c * q * q;
}

/** Small floating accent diamonds for the Sale banner (fraction coords). */
const SALE_SPARKLES: { x: number; y: number; s: number; phase: number; speed: number }[] = (() => {
  const rnd = mulberry32(20261203);
  const out: { x: number; y: number; s: number; phase: number; speed: number }[] = [];
  for (let i = 0; i < 22; i++) {
    out.push({ x: rnd(), y: rnd(), s: 0.004 + rnd() * 0.008, phase: rnd() * Math.PI * 2, speed: 0.5 + rnd() * 1.2 });
  }
  return out;
})();

/**
 * Procedural "Sale Banner" — a bold promotional banner, brand colours only:
 * dark navy backdrop with diagonal cyan accent stripes sweeping in, a big
 * "SALE" headline popping in with a cyan glow, a sweeping underline, a
 * "SPECIAL OFFER" subline and a pulsing "LIMITED TIME" badge. No discount
 * figure is shown — the wording stays generic. `t` is 0..1 across the clip.
 * Drawn with no photo.
 */
function drawSaleFrame(ctx: CanvasRenderingContext2D, W: number, H: number, t: number) {
  const u = Math.min(W, H) / 1080;
  const bg = ctx.createRadialGradient(W * 0.5, H * 0.4, 0, W * 0.5, H * 0.4, Math.max(W, H) * 0.85);
  bg.addColorStop(0, "#0c2247");
  bg.addColorStop(0.55, "#08276a");
  bg.addColorStop(1, "#04081a");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Diagonal cyan accent stripes sweeping in from the left.
  const stripeProg = Math.min(1, Math.max(0, t / 0.3));
  ctx.save();
  ctx.translate(-W * 0.35 * (1 - stripeProg), 0);
  ctx.fillStyle = "rgba(0,173,241,0.16)";
  const stripeW = W * 0.045;
  for (let i = 0; i < 3; i++) {
    const x0 = W * (0.08 + i * 0.09);
    ctx.beginPath();
    ctx.moveTo(x0, -H * 0.1);
    ctx.lineTo(x0 + stripeW, -H * 0.1);
    ctx.lineTo(x0 + stripeW - H * 0.35, H * 1.1);
    ctx.lineTo(x0 - H * 0.35, H * 1.1);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Floating accent diamonds, drifting up and twinkling.
  const unit = Math.min(W, H);
  for (const s of SALE_SPARKLES) {
    const y = (((s.y - t * 0.12 * s.speed) % 1) + 1) % 1;
    const tw = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(s.phase + t * Math.PI * 2 * s.speed));
    const x = s.x * W;
    const yy = y * H;
    const r = s.s * unit;
    ctx.save();
    ctx.globalAlpha = tw * 0.9;
    ctx.fillStyle = "#00adf1";
    ctx.translate(x, yy);
    ctx.rotate(Math.PI / 4);
    ctx.fillRect(-r / 2, -r / 2, r, r);
    ctx.restore();
  }
  ctx.globalAlpha = 1;

  // Big "SALE" headline, popping in.
  const saleProg = Math.min(1, Math.max(0, (t - 0.05) / 0.3));
  if (saleProg > 0) {
    const pop = easeOutBack(saleProg);
    const cx = W / 2;
    const cy = H * 0.42;
    let fontPx = Math.min(W, H) * 0.3;
    ctx.font = `800 ${fontPx.toFixed(1)}px ${FINCHART_FONT}`;
    while (fontPx > 10 * u && ctx.measureText("SALE").width > W * 0.72) {
      fontPx *= 0.94;
      ctx.font = `800 ${fontPx.toFixed(1)}px ${FINCHART_FONT}`;
    }
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(pop, pop);
    ctx.globalAlpha = Math.min(1, saleProg * 3);
    ctx.shadowColor = "#00adf1";
    ctx.shadowBlur = 34 * u;
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("SALE", 0, 0);
    ctx.restore();
    ctx.globalAlpha = 1;

    // Cyan underline sweeping out under the headline.
    const lineProg = Math.min(1, Math.max(0, (t - 0.28) / 0.2));
    if (lineProg > 0) {
      const lineW = W * 0.44 * lineProg;
      const lineY = cy + fontPx * 0.62;
      const grad = ctx.createLinearGradient(cx - lineW / 2, 0, cx + lineW / 2, 0);
      grad.addColorStop(0, "rgba(0,173,241,0)");
      grad.addColorStop(0.5, "#00adf1");
      grad.addColorStop(1, "rgba(0,173,241,0)");
      ctx.fillStyle = grad;
      ctx.fillRect(cx - lineW / 2, lineY, lineW, Math.max(2, 5 * u));
    }
  }

  // "SPECIAL OFFER" subline, fading in with wide letter spacing.
  const subProg = Math.min(1, Math.max(0, (t - 0.38) / 0.2));
  if (subProg > 0) {
    const subPx = Math.min(W, H) * 0.052;
    ctx.save();
    ctx.globalAlpha = subProg;
    ctx.fillStyle = "#bfe9ff";
    ctx.font = `600 ${subPx.toFixed(1)}px ${FINCHART_FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("S P E C I A L   O F F E R", W / 2, H * 0.62);
    ctx.restore();
  }

  // "LIMITED TIME" badge, popping in below, with a slow pulsing ring.
  const badgeProg = Math.min(1, Math.max(0, (t - 0.55) / 0.15));
  if (badgeProg > 0) {
    const pop = easeOutBack(badgeProg);
    const bw = W * 0.3;
    const bh = Math.min(W, H) * 0.075;
    const bx = W / 2 - bw / 2;
    const by = H * 0.72;
    ctx.save();
    ctx.translate(W / 2, by + bh / 2);
    ctx.scale(pop, pop);
    ctx.translate(-W / 2, -(by + bh / 2));
    const pulse = 1 + 0.06 * Math.sin(t * Math.PI * 6);
    ctx.fillStyle = "#00adf1";
    ctx.shadowColor = "#00adf1";
    ctx.shadowBlur = 22 * u * pulse;
    rr(ctx, bx, by, bw, bh, bh / 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#08276a";
    ctx.font = `700 ${(bh * 0.42).toFixed(1)}px ${FINCHART_FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("LIMITED TIME", W / 2, by + bh / 2 + bh * 0.02);
    ctx.restore();
  }
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
}

/**
 * Procedural "Eid Mubarak" — a night-sky greeting, brand colours only:
 * deep navy backdrop, twinkling stars, a glowing white crescent moon that
 * rises in, and an "Eid Mubarak" greeting fading up with a cyan divider
 * and a small blessing line. `t` is 0..1 across the clip. Drawn with no photo.
 */
function drawEidFrame(ctx: CanvasRenderingContext2D, W: number, H: number, t: number) {
  const u = Math.min(W, H) / 1080;
  const bg = ctx.createRadialGradient(W * 0.5, H * 0.3, 0, W * 0.5, H * 0.3, Math.max(W, H) * 0.85);
  bg.addColorStop(0, "#0e2a55");
  bg.addColorStop(0.55, "#0a1e42");
  bg.addColorStop(1, "#04081a");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Twinkling 4-point stars (same deterministic field as the starfield).
  const sprite = getGlowSprite();
  const unit = Math.min(W, H);
  for (const s of STARFIELD_STARS) {
    const tw = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(s.phase + t * Math.PI * 2 * s.speed));
    const x = s.x * W;
    const y = s.y * H;
    const arm = s.size * unit;
    const halo = arm * 3.4;
    ctx.globalAlpha = tw * 0.85;
    ctx.drawImage(sprite, x - halo / 2, y - halo / 2, halo, halo);
    ctx.globalAlpha = tw;
    ctx.strokeStyle = "#eaf6ff";
    ctx.lineWidth = Math.max(1, arm * 0.07);
    ctx.beginPath();
    ctx.moveTo(x - arm, y);
    ctx.lineTo(x + arm, y);
    ctx.moveTo(x, y - arm);
    ctx.lineTo(x, y + arm);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Crescent moon: white disc minus an offset disc (even-odd), glowing.
  const moonProg = Math.min(1, Math.max(0, t / 0.25));
  if (moonProg > 0) {
    const cx = W * 0.5;
    const cy = H * 0.3 - H * 0.04 * (1 - moonProg);
    const R = Math.min(W, H) * 0.13;
    const pulse = 1 + 0.02 * Math.sin(t * Math.PI * 4);
    const glowR = R * 3.4 * pulse;
    ctx.save();
    ctx.globalAlpha = 0.75 * moonProg;
    ctx.drawImage(sprite, cx - glowR / 2, cy - glowR / 2, glowR, glowR);
    ctx.restore();
    ctx.save();
    ctx.globalAlpha = moonProg;
    const moonGrad = ctx.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
    moonGrad.addColorStop(0, "#ffffff");
    moonGrad.addColorStop(1, "#bfe9ff");
    ctx.fillStyle = moonGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.arc(cx + R * 0.52, cy - R * 0.12, R * 0.84, 0, Math.PI * 2);
    ctx.fill("evenodd");
    ctx.restore();
  }

  // "Eid Mubarak" greeting, rising and fading in.
  const greetProg = Math.min(1, Math.max(0, (t - 0.3) / 0.25));
  if (greetProg > 0) {
    let fontPx = Math.min(W, H) * 0.115;
    ctx.font = `700 ${fontPx.toFixed(1)}px ${FINCHART_FONT}`;
    while (fontPx > 10 * u && ctx.measureText("Eid Mubarak").width > W * 0.8) {
      fontPx *= 0.94;
      ctx.font = `700 ${fontPx.toFixed(1)}px ${FINCHART_FONT}`;
    }
    const gy = H * 0.62 + H * 0.03 * (1 - greetProg);
    ctx.save();
    ctx.globalAlpha = greetProg;
    ctx.shadowColor = "#00adf1";
    ctx.shadowBlur = 20 * u;
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("Eid Mubarak", W / 2, gy);
    ctx.restore();

    // Cyan divider drawing out under the greeting.
    const divProg = Math.min(1, Math.max(0, (t - 0.5) / 0.15));
    if (divProg > 0) {
      const dw = W * 0.3 * divProg;
      ctx.fillStyle = "#00adf1";
      ctx.fillRect(W / 2 - dw / 2, gy + fontPx * 0.75, dw, Math.max(2, 3 * u));
      // Small diamond at the centre of the divider.
      const dr = Math.max(3, 6 * u);
      ctx.save();
      ctx.translate(W / 2, gy + fontPx * 0.75 + Math.max(2, 3 * u) / 2);
      ctx.rotate(Math.PI / 4);
      ctx.fillRect(-dr / 2, -dr / 2, dr, dr);
      ctx.restore();
    }

    // Blessing line.
    const blessProg = Math.min(1, Math.max(0, (t - 0.6) / 0.2));
    if (blessProg > 0) {
      const subPx = Math.min(W, H) * 0.038;
      ctx.save();
      ctx.globalAlpha = blessProg;
      ctx.fillStyle = "#bfe9ff";
      ctx.font = `500 ${subPx.toFixed(1)}px ${FINCHART_FONT}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("Joy, peace and blessings to you and your family", W / 2, gy + fontPx * 1.15);
      ctx.restore();
    }
  }
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
}

type NewYearBurst = { x: number; y: number; parts: { ang: number; speed: number; size: number; cyan: boolean }[] };
/** Firework bursts (fraction coords, deterministic) for the New Year finale. */
const NEWYEAR_BURSTS: NewYearBurst[] = (() => {
  const rnd = mulberry32(20261204);
  const bursts: NewYearBurst[] = [];
  const spots: [number, number][] = [
    [0.22, 0.24],
    [0.78, 0.22],
    [0.5, 0.16],
    [0.32, 0.38],
    [0.68, 0.36],
  ];
  for (const [x, y] of spots) {
    const parts: NewYearBurst["parts"] = [];
    for (let i = 0; i < 22; i++) {
      parts.push({
        ang: (i / 22) * Math.PI * 2 + (rnd() - 0.5) * 0.35,
        speed: 0.1 + rnd() * 0.14,
        size: 0.002 + rnd() * 0.003,
        cyan: rnd() < 0.55,
      });
    }
    bursts.push({ x, y, parts });
  }
  return bursts;
})();

/**
 * Procedural "New Year Countdown" — brand colours only: dark navy backdrop
 * with a faint grid, big numbers 3, 2, 1 popping in one by one, then a
 * "Happy New Year" greeting with deterministic firework sparkles bursting
 * in cyan and white. `t` is 0..1 across the clip. Drawn with no photo.
 */
function drawNewYearFrame(ctx: CanvasRenderingContext2D, W: number, H: number, t: number) {
  const u = Math.min(W, H) / 1080;
  const bg = ctx.createRadialGradient(W * 0.5, H * 0.4, 0, W * 0.5, H * 0.4, Math.max(W, H) * 0.85);
  bg.addColorStop(0, "#0c2247");
  bg.addColorStop(0.55, "#081226");
  bg.addColorStop(1, "#04081a");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "rgba(120,160,220,0.06)";
  ctx.lineWidth = 1;
  const stepX = W * 0.055;
  const stepY = H * 0.055;
  ctx.beginPath();
  for (let x = stepX; x < W; x += stepX) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
  }
  for (let y = stepY; y < H; y += stepY) {
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
  }
  ctx.stroke();

  const unit = Math.min(W, H);
  const sprite = getGlowSprite();

  // Countdown: 3, 2, 1 — each pops in, holds, then fades out.
  if (t < 0.6) {
    const idx = Math.min(2, Math.floor(t / 0.2));
    const local = (t - idx * 0.2) / 0.2;
    const num = String(3 - idx);
    const pop = easeOutBack(Math.min(1, local / 0.45));
    const fade = local > 0.75 ? Math.max(0, 1 - (local - 0.75) / 0.25) : 1;
    const fontPx = unit * 0.42;
    ctx.save();
    ctx.translate(W / 2, H * 0.48);
    ctx.scale(pop, pop);
    ctx.globalAlpha = fade;
    ctx.shadowColor = "#00adf1";
    ctx.shadowBlur = 40 * u;
    ctx.fillStyle = "#ffffff";
    ctx.font = `800 ${fontPx.toFixed(1)}px ${FINCHART_FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(num, 0, 0);
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  // Finale: greeting + firework bursts.
  if (t >= 0.6) {
    const q = Math.min(1, (t - 0.6) / 0.4);
    // Fireworks first, so the greeting sits on top.
    for (const b of NEWYEAR_BURSTS) {
      const bx = b.x * W;
      const by = b.y * H;
      const glowR = unit * 0.12 * Math.min(1, q * 3);
      if (glowR > 0) {
        ctx.save();
        ctx.globalAlpha = (1 - q) * 0.6;
        ctx.drawImage(sprite, bx - glowR / 2, by - glowR / 2, glowR, glowR);
        ctx.restore();
      }
      for (const p of b.parts) {
        const ease = 1 - Math.pow(1 - q, 2);
        const r = p.speed * unit * ease;
        const px = bx + Math.cos(p.ang) * r;
        const py = by + Math.sin(p.ang) * r + unit * 0.03 * q * q; // slight gravity fall
        const pr = p.size * unit * (1 - q * 0.5);
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - q);
        ctx.fillStyle = p.cyan ? "#00adf1" : "#ffffff";
        ctx.beginPath();
        ctx.arc(px, py, Math.max(1, pr), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
    ctx.globalAlpha = 1;

    const greetProg = Math.min(1, q / 0.35);
    if (greetProg > 0) {
      const pop = easeOutBack(greetProg);
      let fontPx = unit * 0.115;
      ctx.font = `800 ${fontPx.toFixed(1)}px ${FINCHART_FONT}`;
      while (fontPx > 10 * u && ctx.measureText("Happy New Year").width > W * 0.86) {
        fontPx *= 0.94;
        ctx.font = `800 ${fontPx.toFixed(1)}px ${FINCHART_FONT}`;
      }
      ctx.save();
      ctx.translate(W / 2, H * 0.5);
      ctx.scale(pop, pop);
      ctx.shadowColor = "#00adf1";
      ctx.shadowBlur = 26 * u;
      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("Happy New Year", 0, 0);
      ctx.restore();
      // Cyan underline sweeping out under the greeting.
      const lineProg = Math.min(1, Math.max(0, (greetProg - 0.5) / 0.5));
      if (lineProg > 0) {
        const lineW = W * 0.4 * lineProg;
        const grad = ctx.createLinearGradient(W / 2 - lineW / 2, 0, W / 2 + lineW / 2, 0);
        grad.addColorStop(0, "rgba(0,173,241,0)");
        grad.addColorStop(0.5, "#00adf1");
        grad.addColorStop(1, "rgba(0,173,241,0)");
        ctx.fillStyle = grad;
        ctx.fillRect(W / 2 - lineW / 2, H * 0.5 + fontPx * 0.7, lineW, Math.max(2, 4 * u));
      }
    }
  }
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
}

/**
 * Draws the user's image centred over a procedural background with a slow
 * zoom and a slight vertical drift, so the animated backdrop stays visible
 * as a frame around it.
 */
/** Motion draw options for the Image-to-Motion mode: `speed` scales
    animation pacing (counters, pulses, drift), `intensity` scales
    glow/particle strength. Both are real parameters — the classic
    studio calls the draw functions without them (defaults 1). */
export type MotionDrawOpts = { speed: number; intensity: number };
const DEFAULT_DRAW_OPTS: MotionDrawOpts = { speed: 1, intensity: 1 };

function clamp01m(p: number): number {
  return Math.min(1, Math.max(0, p));
}
function easeOutCubicM(p: number): number {
  return 1 - Math.pow(1 - p, 3);
}

/** Format an animated stat number: integers with thousands separators,
    decimals with one place, plus the unit suffix. */
function formatStatValue(value: number, suffix?: string): string {
  const base = Number.isInteger(value) ? Math.round(value).toLocaleString("en-US") : value.toFixed(1);
  return base + (suffix ?? "");
}

/**
 * Business Infographic template (Image-to-Motion MVP, 2026-12-06):
 * stat cards with animated number counters, progress bars and rings,
 * staggered reveals. `stats` come from the analysed plan (numbers
 * read from the image) or from fields the user typed; when there is
 * no plan the caller passes ILLUSTRATIVE_STATS and `illustrative`
 * is true — the frame then carries an "ILLUSTRATIVE SAMPLE" tag so
 * template numbers are never mistaken for real data.
 */
function drawInfographicFrame(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  t: number,
  stats: { label: string; value: number; suffix?: string; kind: "counter" | "bar" | "ring"; fill?: number; color: string }[],
  illustrative: boolean,
  opts: MotionDrawOpts = DEFAULT_DRAW_OPTS
) {
  const u = Math.min(W, H) / 1080;
  // Dark navy backdrop + faint grid (brand navy / dark slate).
  const bg = ctx.createRadialGradient(W * 0.5, H * 0.32, 0, W * 0.5, H * 0.32, Math.max(W, H) * 0.85);
  bg.addColorStop(0, "#0c1e42");
  bg.addColorStop(0.55, "#081226");
  bg.addColorStop(1, "#04081a");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "rgba(120,160,220,0.06)";
  ctx.lineWidth = 1;
  const stepX = W * 0.055;
  const stepY = H * 0.055;
  ctx.beginPath();
  for (let x = stepX; x < W; x += stepX) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
  }
  for (let y = stepY; y < H; y += stepY) {
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
  }
  ctx.stroke();

  // Template chrome (not data): a small header strip.
  const headerH = H * 0.09;
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.font = `700 ${(headerH * 0.42).toFixed(1)}px ${FINCHART_FONT}`;
  ctx.fillText("BUSINESS INSIGHTS", W * 0.06, headerH * 0.55);
  ctx.fillStyle = "#16e58a";
  ctx.fillRect(W * 0.06, headerH * 0.92, W * 0.1, Math.max(2, 3 * u));
  if (illustrative) {
    const tag = "ILLUSTRATIVE SAMPLE";
    ctx.font = `700 ${(headerH * 0.3).toFixed(1)}px ${FINCHART_FONT}`;
    const tw = ctx.measureText(tag).width + headerH * 0.5;
    rr(ctx, W - W * 0.06 - tw, headerH * 0.18, tw, headerH * 0.6, headerH * 0.3);
    ctx.fillStyle = "rgba(245,158,11,0.18)";
    ctx.fill();
    ctx.strokeStyle = "rgba(245,158,11,0.6)";
    ctx.lineWidth = Math.max(1, 1.2 * u);
    ctx.stroke();
    ctx.fillStyle = "#fbbf24";
    ctx.textAlign = "center";
    ctx.fillText(tag, W - W * 0.06 - tw / 2, headerH * 0.48);
    ctx.textAlign = "left";
  }

  const cards = stats.slice(0, 6);
  if (cards.length === 0) return;
  const cols = cards.length <= 2 ? cards.length : 3;
  const rows = Math.ceil(cards.length / cols);
  const gapX = W * 0.03;
  const gapY = H * 0.04;
  const areaX = W * 0.06;
  const areaY = headerH + H * 0.04;
  const areaW = W - areaX * 2;
  const areaH = H - areaY - H * 0.05;
  const cardW = (areaW - gapX * (cols - 1)) / cols;
  const cardH = (areaH - gapY * (rows - 1)) / rows;

  cards.forEach((s, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = areaX + col * (cardW + gapX);
    const y = areaY + row * (cardH + gapY);
    // Staggered reveal: each card fades in after the previous one.
    const startT = 0.05 + i * 0.09;
    const reveal = clamp01m((t - startT) / 0.08);
    if (reveal <= 0) return;
    const animT = clamp01m(((t - startT) / 0.18) * opts.speed);
    const rise = (1 - reveal) * H * 0.02;
    ctx.save();
    ctx.globalAlpha = reveal;
    ctx.translate(0, rise);
    rr(ctx, x, y, cardW, cardH, Math.min(W, H) * 0.015);
    ctx.fillStyle = "#0e1626";
    ctx.fill();
    ctx.strokeStyle = "rgba(148,163,184,0.30)";
    ctx.lineWidth = Math.max(1, 1.5 * u);
    ctx.stroke();
    // Coloured top accent.
    ctx.fillStyle = s.color;
    rrTop(ctx, x, y, cardW, Math.max(3, cardH * 0.05), Math.min(W, H) * 0.015);
    ctx.fill();
    // Label.
    ctx.fillStyle = "#94a3b8";
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.font = `600 ${(cardH * 0.11).toFixed(1)}px ${FINCHART_FONT}`;
    ctx.fillText(s.label.toUpperCase(), x + cardW * 0.07, y + cardH * 0.14);
    if (s.kind === "counter") {
      const shown = s.value * easeOutCubicM(animT);
      ctx.fillStyle = s.color;
      ctx.font = `700 ${(cardH * 0.3).toFixed(1)}px ${FINCHART_FONT}`;
      const numText = formatStatValue(shown, s.suffix);
      // Shrink to fit the card.
      let px = cardH * 0.3;
      while (px > 8 && ctx.measureText(numText).width > cardW * 0.86) {
        px *= 0.92;
        ctx.font = `700 ${px.toFixed(1)}px ${FINCHART_FONT}`;
      }
      ctx.fillText(numText, x + cardW * 0.07, y + cardH * 0.36);
    } else if (s.kind === "bar") {
      const fillFrac = ((s.fill ?? 0) / 100) * easeOutCubicM(animT);
      const barX = x + cardW * 0.07;
      const barW = cardW * 0.86;
      const barY = y + cardH * 0.52;
      const barH = Math.max(4, cardH * 0.09);
      rr(ctx, barX, barY, barW, barH, barH / 2);
      ctx.fillStyle = "rgba(148,163,184,0.25)";
      ctx.fill();
      if (fillFrac > 0) {
        rr(ctx, barX, barY, Math.max(barH, barW * fillFrac), barH, barH / 2);
        ctx.fillStyle = s.color;
        ctx.fill();
      }
      ctx.fillStyle = "#ffffff";
      ctx.font = `700 ${(cardH * 0.24).toFixed(1)}px ${FINCHART_FONT}`;
      ctx.fillText(`${Math.round((s.fill ?? 0) * easeOutCubicM(animT))}${s.suffix ?? "%"}`, barX, barY + barH + cardH * 0.08);
    } else {
      // ring
      const frac = ((s.fill ?? s.value) / 100) * easeOutCubicM(animT);
      const cx = x + cardW / 2;
      const cy = y + cardH * 0.58;
      const rad = Math.min(cardW, cardH) * 0.26;
      const lw = Math.max(3, rad * 0.22);
      ctx.strokeStyle = "rgba(148,163,184,0.25)";
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      ctx.stroke();
      if (frac > 0) {
        ctx.strokeStyle = s.color;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.arc(cx, cy, rad, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = `700 ${(rad * 0.52).toFixed(1)}px ${FINCHART_FONT}`;
      ctx.fillText(`${Math.round(((s.fill ?? s.value) / 100) * 100 * easeOutCubicM(animT))}${s.suffix ?? "%"}`, cx, cy);
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
    }
    ctx.restore();
  });
}

type TechNode = { x: number; y: number; phase: number };
/** Seeded node network (deterministic — preview = export). */
const TECH_NODES: TechNode[] = (() => {
  const rnd = mulberry32(20261206);
  const nodes: TechNode[] = [];
  for (let i = 0; i < 14; i++) {
    nodes.push({ x: 0.08 + rnd() * 0.84, y: 0.12 + rnd() * 0.76, phase: rnd() * Math.PI * 2 });
  }
  return nodes;
})();
type TechLink = { a: number; b: number };
/** Each node links to its two nearest neighbours (deduped pairs). */
const TECH_LINKS: TechLink[] = (() => {
  const pairs = new Map<string, TechLink>();
  TECH_NODES.forEach((n, i) => {
    const dists = TECH_NODES.map((m, j) => ({ j, d: (m.x - n.x) ** 2 + (m.y - n.y) ** 2 }))
      .filter((o) => o.j !== i)
      .sort((a, b) => a.d - b.d)
      .slice(0, 2);
    for (const o of dists) {
      const key = [Math.min(i, o.j), Math.max(i, o.j)].join("-");
      if (!pairs.has(key)) pairs.set(key, { a: Math.min(i, o.j), b: Math.max(i, o.j) });
    }
  });
  return [...pairs.values()];
})();
type TechParticle = { x: number; y: number; r: number; speed: number; phase: number };
const TECH_PARTICLES: TechParticle[] = (() => {
  const rnd = mulberry32(20261207);
  const ps: TechParticle[] = [];
  for (let i = 0; i < 36; i++) {
    ps.push({ x: rnd(), y: rnd(), r: 0.001 + rnd() * 0.002, speed: 0.15 + rnd() * 0.4, phase: rnd() * Math.PI * 2 });
  }
  return ps;
})();

/**
 * Technology Graphics template (Image-to-Motion MVP, 2026-12-06):
 * a glowing node network on a dark background — connections draw in
 * one by one, pulses travel along them, nodes glow and breathe.
 * Fully procedural and seeded, so it always moves and looks the same
 * in preview and export. Blue/cyan accent (#3987FF / #00ADF1).
 */
function drawTechFrame(ctx: CanvasRenderingContext2D, W: number, H: number, t: number, opts: MotionDrawOpts = DEFAULT_DRAW_OPTS) {
  const u = Math.min(W, H) / 1080;
  const bg = ctx.createRadialGradient(W * 0.5, H * 0.4, 0, W * 0.5, H * 0.4, Math.max(W, H) * 0.85);
  bg.addColorStop(0, "#0a1830");
  bg.addColorStop(0.55, "#080b14");
  bg.addColorStop(1, "#04060d");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  const sprite = getGlowSprite();
  const unit = Math.min(W, H);
  // Node positions drift slowly around their seeded spots, so the
  // network is alive for the whole clip, not only while the links
  // draw in. Links, pulses and nodes all use these drifted spots.
  const nodePos = (n: { x: number; y: number; phase: number }) => ({
    x: n.x * W + Math.sin(n.phase + t * Math.PI * 2 * 0.35 * opts.speed) * unit * 0.012,
    y: n.y * H + Math.cos(n.phase * 1.3 + t * Math.PI * 2 * 0.3 * opts.speed) * unit * 0.012,
  });

  // A soft light band sweeps slowly left-to-right across the frame
  // (like the glowing band in the stars reference) so the background
  // itself keeps moving, not just the thin lines.
  const bandX = (((t * 0.55) % 1.3) - 0.15) * W;
  const band = ctx.createRadialGradient(bandX, H * 0.45, 0, bandX, H * 0.45, W * 0.38);
  band.addColorStop(0, "rgba(57,135,255,0.10)");
  band.addColorStop(1, "rgba(57,135,255,0)");
  ctx.fillStyle = band;
  ctx.fillRect(0, 0, W, H);

  // Drifting particle field.
  for (const p of TECH_PARTICLES) {
    const py = (((p.y - t * p.speed) % 1) + 1) % 1;
    const tw = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(p.phase + t * Math.PI * 2 * 0.8));
    ctx.globalAlpha = tw * 0.5 * opts.intensity;
    ctx.fillStyle = "#7dd3fc";
    ctx.beginPath();
    ctx.arc(p.x * W, py * H, Math.max(1, p.r * unit), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Connections draw in, staggered across the first half of the clip,
  // then keep shimmering (each link's brightness breathes on its own
  // phase) so the network never goes still.
  const total = TECH_LINKS.length;
  TECH_LINKS.forEach((link, i) => {
    const a = nodePos(TECH_NODES[link.a]!);
    const b = nodePos(TECH_NODES[link.b]!);
    const start = (i / total) * 0.45;
    const p = clamp01m(((t - start) / 0.22) * opts.speed);
    if (p <= 0) return;
    const ax = a.x;
    const ay = a.y;
    const bx = b.x;
    const by = b.y;
    const ex = ax + (bx - ax) * p;
    const ey = ay + (by - ay) * p;
    const shimmer = 0.7 + 0.3 * Math.sin(t * Math.PI * 2 * 0.6 + i * 1.7);
    ctx.strokeStyle = `rgba(57,135,255,${((0.35 + 0.3 * opts.intensity) * shimmer).toFixed(3)})`;
    ctx.lineWidth = Math.max(1, 1.6 * u);
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(ex, ey);
    ctx.stroke();
  });

  // Pulses travelling along the connections.
  for (let i = 0; i < 6; i++) {
    const link = TECH_LINKS[i % total]!;
    const a = nodePos(TECH_NODES[link.a]!);
    const b = nodePos(TECH_NODES[link.b]!);
    const f = ((t * 0.45 * opts.speed + i * 0.17) % 1 + 1) % 1;
    const px = a.x + (b.x - a.x) * f;
    const py = a.y + (b.y - a.y) * f;
    const halo = unit * 0.03 * opts.intensity;
    ctx.globalAlpha = 0.9;
    ctx.drawImage(sprite, px - halo / 2, py - halo / 2, halo, halo);
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#eaf6ff";
    ctx.beginPath();
    ctx.arc(px, py, Math.max(1.5, unit * 0.004), 0, Math.PI * 2);
    ctx.fill();
  }

  // Nodes: breathing glow + bright core (at their drifted spots).
  for (const n of TECH_NODES) {
    const pulse = 0.8 + 0.2 * Math.sin(n.phase + t * Math.PI * 2 * 1.1 * opts.speed);
    const { x, y } = nodePos(n);
    const halo = unit * 0.045 * pulse * opts.intensity;
    ctx.globalAlpha = 0.75;
    ctx.drawImage(sprite, x - halo / 2, y - halo / 2, halo, halo);
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#3987ff";
    ctx.beginPath();
    ctx.arc(x, y, Math.max(2, unit * 0.007 * pulse), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(x, y, Math.max(1, unit * 0.003), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

type FlowBlob = { x: number; y: number; r: number; color: string; dx: number; dy: number; phase: number };
/** Slow-drifting gradient blobs for the flowing-shapes abstract look. */
const FLOW_BLOBS: FlowBlob[] = [
  { x: 0.28, y: 0.35, r: 0.42, color: "#16e58a", dx: 0.1, dy: 0.06, phase: 0 },
  { x: 0.72, y: 0.3, r: 0.38, color: "#3987ff", dx: -0.08, dy: 0.09, phase: 2.1 },
  { x: 0.5, y: 0.75, r: 0.46, color: "#7c3aed", dx: 0.06, dy: -0.07, phase: 4.2 },
];
type FlowParticle = { x: number; y: number; r: number; speed: number; phase: number };
const FLOW_PARTICLES: FlowParticle[] = (() => {
  const rnd = mulberry32(20261208);
  const ps: FlowParticle[] = [];
  for (let i = 0; i < 48; i++) {
    ps.push({ x: rnd(), y: rnd(), r: 0.001 + rnd() * 0.0025, speed: 0.1 + rnd() * 0.35, phase: rnd() * Math.PI * 2 });
  }
  return ps;
})();

/**
 * Flowing-shapes abstract background (Image-to-Motion MVP): soft
 * gradient blobs drift across a dark field while small particles
 * float upward. Procedural and seeded — preview = export.
 */
function drawFlowFrame(ctx: CanvasRenderingContext2D, W: number, H: number, t: number, opts: MotionDrawOpts = DEFAULT_DRAW_OPTS) {
  const unit = Math.min(W, H);
  ctx.fillStyle = "#080b14";
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (const b of FLOW_BLOBS) {
    const cx = (b.x + b.dx * Math.sin(t * Math.PI * 2 * 0.5 * opts.speed + b.phase)) * W;
    const cy = (b.y + b.dy * Math.cos(t * Math.PI * 2 * 0.4 * opts.speed + b.phase)) * H;
    const rad = b.r * unit;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
    g.addColorStop(0, hexWithAlpha(b.color, 0.32 * opts.intensity));
    g.addColorStop(1, hexWithAlpha(b.color, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  const sprite = getGlowSprite();
  for (const p of FLOW_PARTICLES) {
    const py = (((p.y - t * p.speed * opts.speed) % 1) + 1) % 1;
    const tw = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(p.phase + t * Math.PI * 2 * 0.7));
    const halo = p.r * unit * 5;
    ctx.globalAlpha = tw * 0.6 * opts.intensity;
    ctx.drawImage(sprite, p.x * W - halo / 2, py * H - halo / 2, halo, halo);
    ctx.globalAlpha = tw;
    ctx.fillStyle = "#eaf6ff";
    ctx.beginPath();
    ctx.arc(p.x * W, py * H, Math.max(1, p.r * unit * 0.5), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function hexWithAlpha(hex: string, alpha: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

function drawImageOverBackground(ctx: CanvasRenderingContext2D, img: HTMLImageElement | HTMLCanvasElement, W: number, H: number, t: number) {
  const maxW = W * 0.74;
  const maxH = H * 0.74;
  const base = Math.min(maxW / img.width, maxH / img.height);
  const scale = base * (1.0 + 0.07 * t);
  const dw = img.width * scale;
  const dh = img.height * scale;
  const dx = (W - dw) / 2;
  const dy = (H - dh) / 2 + (t - 0.5) * H * 0.02;
  ctx.fillStyle = "rgba(0,0,0,0.45)";
  ctx.fillRect(dx + W * 0.008, dy + H * 0.012, dw, dh);
  ctx.drawImage(img, dx, dy, dw, dh);
}

/** Camera motion on a photo (cover-fit): slow zoom / pan / drift.
    `style` is one of the camera styles — zoom-in, zoom-out, pan-left,
    pan-right, zoom-pan, drift. Any other value draws the photo still
    at cover scale, so callers must resolve the style first (see
    resolveFrameStyle) and never pass "reference" in here. */
function drawPhotoCameraFrame(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | HTMLCanvasElement,
  W: number,
  H: number,
  style: MotionStyle,
  t: number
) {
  ctx.fillStyle = "#08276a";
  ctx.fillRect(0, 0, W, H);
  const base = Math.max(W / img.width, H / img.height);
  // CH-21 (3-phase timeline): the camera no longer sweeps linearly
  // in `t`. `cameraSweep` eases the move through A (0–40% slow
  // push/drift), B (40–70% direction change — a brief pull-back) and
  // C (70–100% settle + a small secondary drift), so a 30–90 s clip
  // stays alive instead of sliding at one constant speed. Pure
  // function of the frame's `t`, so preview and export agree.
  const sweep = cameraSweep(t);
  const u = sweep.progress;
  let scale = base;
  let dx = 0;
  let dy = 0;
  if (style === "zoom-in") {
    scale = base * (1.05 + 0.15 * u);
    dy = sweep.secondary * Math.max(0, (img.height * scale - H) / 2) * 0.06;
  } else if (style === "zoom-out") {
    scale = base * (1.2 - 0.15 * u);
    dy = sweep.secondary * Math.max(0, (img.height * scale - H) / 2) * 0.06;
  } else if (style === "pan-left" || style === "pan-right") {
    scale = base * 1.15;
    const maxPan = Math.max(0, (img.width * scale - W) / 2);
    const dir = style === "pan-left" ? 1 : -1;
    // Phase B direction change: a brief pull-back against the pan.
    dx = dir * maxPan * (1 - 2 * u) - dir * maxPan * 0.1 * sweep.reverse;
    dy = sweep.secondary * Math.max(0, (img.height * scale - H) / 2) * 0.06;
  } else if (style === "zoom-pan") {
    scale = base * (1.05 + 0.15 * u);
    const maxPan = Math.max(0, (img.width * scale - W) / 2);
    dx = maxPan * (1 - 2 * u) * 0.8 - maxPan * 0.1 * sweep.reverse;
    dy = sweep.secondary * Math.max(0, (img.height * scale - H) / 2) * 0.06;
  } else if (style === "drift") {
    scale = base * (1.0 + 0.12 * u);
    const maxDrift = Math.max(0, (img.height * scale - H) / 2);
    dy = maxDrift * (2 * u - 1) * 0.7 + maxDrift * 0.06 * sweep.secondary;
  }
  const dw = img.width * scale;
  const dh = img.height * scale;
  ctx.drawImage(img, (W - dw) / 2 + dx, (H - dh) / 2 + dy, dw, dh);
}

/** Scorer result for one frame draw (CH-05) — what drawMotionFrame
    is told about the style it is drawing. `allowDiscard` is set only
    when the contributor explicitly confirmed a photo-discarding
    template in the picker after the "photo not used" warning. */
export type FrameScore = { score: number; photoUsed: boolean; allowDiscard?: boolean };

/**
 * Fallback scorer result for draw calls that carry no scorer input
 * (CH-22/CH-35): the static photo-behaviour table, plus the weak
 * evidence the observed scene itself gives — bar/line/counter/ring
 * elements mean the scene explicitly is chart content (finchart /
 * infographic), node elements mean technology content (tech). Any
 * other discarding template with a photo and no scorer input is
 * treated as discarding, so it falls back to Zoom+Pan rather than
 * silently dropping the photo. Callers that know the scene category
 * (Classic auto-match, Image-to-Motion plan) pass a real score
 * instead — this fallback never overrides one.
 */
function fallbackFrameScore(
  style: MotionStyle,
  img: HTMLImageElement | HTMLCanvasElement | null,
  scene: ObservedScene | null | undefined,
): FrameScore | null {
  if (!img) return null;
  const behaviour = PHOTO_BEHAVIOUR[style];
  if (behaviour === "full-frame" || behaviour === "overlay") {
    return { score: 0, photoUsed: true };
  }
  if (behaviour === "reference") {
    return { score: 0, photoUsed: sceneIsUsable(scene) };
  }
  const kinds =
    scene && sceneIsUsable(scene) ? scene.elements.map((e) => e.kind) : [];
  const chartLike = kinds.some((k) => k === "bar" || k === "line" || k === "counter" || k === "ring");
  const techLike = kinds.some((k) => k === "node");
  const explicit =
    (style === "finchart" || style === "infographic") ? chartLike : style === "tech" ? techLike : false;
  return { score: 0, photoUsed: explicit };
}

/** Draws one frame of the motion effect onto a canvas context. `palette` is the reference-matched bar palette (Financial Growth Chart only). `plan` is the Image-to-Motion plan (infographic stats live there); `opts` scales animation speed/intensity in the new mode. `score` is the CH-05 scorer result for this style — when it says the template discards the photo, the frame falls back to Zoom+Pan on the photo instead (CH-22/CH-35), unless the contributor explicitly confirmed the template. Exported so the Image-to-Motion mode reuses this exact engine — no second engine. */
export function drawMotionFrame(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | HTMLCanvasElement | null,
  W: number,
  H: number,
  style: MotionStyle,
  t: number,
  palette?: string[],
  scene?: ObservedScene | null,
  clipSeconds = 10,
  plan?: MotionPlan | null,
  opts?: MotionDrawOpts,
  score?: FrameScore | null,
  /** Pre-rendered finchart static layer (CH-56) — export-size only;
      the preview and other templates ignore it. */
  staticLayer?: HTMLCanvasElement | null,
) {
  const drawOpts = opts ?? DEFAULT_DRAW_OPTS;
  // CH-21: ambient loop phase — one cycle per 10 s of clip, so the
  // twinkle / wave / snowfall rate stays constant at 30/45/60/90 s
  // instead of slowing down with the clip. One-shot reveals below
  // deliberately stay on clip-`t`.
  const loopT = loopPhase(t, clipSeconds);
  // CH-21: the photo-over-background overlay follows the same
  // 3-phase sweep as the camera styles.
  const sweep = cameraSweep(t);
  // CH-22/CH-35 scorer guard — the choke point: a photo-discarding
  // template is never resolved for a photo unless the scene
  // explicitly is that content (score says so) or the contributor
  // explicitly confirmed it. Unconfirmed, the photo gets Zoom+Pan
  // camera motion instead of vanishing into a procedural scene.
  const effectiveScore = score ?? fallbackFrameScore(style, img, scene);
  if (img && effectiveScore && !effectiveScore.photoUsed && !effectiveScore.allowDiscard) {
    drawPhotoCameraFrame(ctx, img, W, H, "zoom-pan", t);
    return;
  }
  // Procedural animated backgrounds — drawn with no photo, or with the
  // user's photo placed over the background (the backdrop stays visible).
  if (style === "starfield") {
    drawStarfieldFrame(ctx, W, H, loopT);
    if (img) drawImageOverBackground(ctx, img, W, H, sweep.progress);
    return;
  }
  if (style === "bargraph") {
    drawBarGraphFrame(ctx, W, H, t);
    if (img) drawImageOverBackground(ctx, img, W, H, sweep.progress);
    return;
  }
  if (style === "finchart") {
    // The chart fills the frame and is drawn procedurally. A supplied
    // reference image is not overlaid: its flat pixels cannot be split
    // into moving elements, so the look is recreated by the template
    // (with the reference's bar colours when Gemini matched them).
    drawFinChartFrame(ctx, W, H, t, palette, staticLayer);
    return;
  }
  if (style === "infographic") {
    // Business Infographic: numbers come from the analysed plan
    // (read from the image) or from fields the user typed. With no
    // plan the template shows clearly-labelled illustrative samples.
    const stats = plan && plan.stats.length > 0 ? plan.stats : ILLUSTRATIVE_STATS;
    const illustrative = !(plan && plan.stats.length > 0 && !plan.statsIllustrative);
    drawInfographicFrame(ctx, W, H, t, stats, illustrative, drawOpts);
    return;
  }
  if (style === "tech") {
    drawTechFrame(ctx, W, H, t, drawOpts);
    return;
  }
  if (style === "flow") {
    drawFlowFrame(ctx, W, H, loopT, drawOpts);
    return;
  }
  if (style === "sale") {
    // The banner fills the frame and is drawn procedurally; a supplied
    // reference image is not overlaid.
    drawSaleFrame(ctx, W, H, t);
    return;
  }
  if (style === "eid") {
    // The greeting fills the frame and is drawn procedurally; a supplied
    // reference image is not overlaid.
    drawEidFrame(ctx, W, H, t);
    return;
  }
  if (style === "newyear") {
    // The countdown fills the frame and is drawn procedurally; a supplied
    // reference image is not overlaid.
    drawNewYearFrame(ctx, W, H, t);
    return;
  }
  // Reference Match — and any photo style that reaches here — must
  // never render a static frame. resolveFrameStyle falls a sceneless
  // "reference" back to Zoom+Pan on the photo, so the fall-through
  // below always moves. CH-22/CH-35: the scorer result is passed
  // here, so a photo-discarding template is not resolved for a photo.
  const drawStyle = resolveFrameStyle(style, sceneIsUsable(scene), img !== null, effectiveScore) as MotionStyle;
  if (drawStyle === "reference") {
    // Generic element-motion engine: Gemini observed a usable scene,
    // so its own elements animate with the observed timing
    // (data-driven, no per-reference template). With no image and no
    // scene there is nothing to draw — plain navy frame.
    // The scene's timings are seconds within the OBSERVED clip
    // (scene.duration, typically 10 s) — not seconds within the
    // export. Scaling the scene's timeline across the export
    // (sceneTimelineEnd) keeps the animation moving for the whole
    // clip; feeding the export clock froze the frame after the first
    // seconds (owner, voice call 2026-12-07).
    if (scene && sceneIsUsable(scene)) {
      drawObservedFrame(ctx, W, H, scene, t * sceneTimelineEnd(scene));
      return;
    }
    ctx.fillStyle = "#08276a";
    ctx.fillRect(0, 0, W, H);
    return;
  }
  if (drawStyle === "festive") {
    // Festive photo: Zoom+Pan camera motion on the photo, with the
    // twinkling-lights + falling-snow overlay on top. The photo
    // itself is not redrawn — only light and snow animate over it.
    if (!img) {
      ctx.fillStyle = "#08276a";
      ctx.fillRect(0, 0, W, H);
      return;
    }
    drawPhotoCameraFrame(ctx, img, W, H, "zoom-pan", t);
    drawFestiveOverlay(ctx, W, H, loopT);
    return;
  }
  if (!img) return;
  drawPhotoCameraFrame(ctx, img, W, H, drawStyle, t);
}

/**
 * Video Studio — a real, working tool in the sample's style.
 * Turns one still image into a short motion video (camera-style zoom/pan),
 * previewed on a canvas and exported as a .webm video file.
 * Everything runs in the visitor's own browser: the image is never
 * uploaded to a server. The video is made by the in-browser motion
 * engine, NOT by AI — the contributor's own Gemini key (shared pool
 * with the Metadata page) is only used for the optional motion
 * suggestion. MP4 is the default where this browser can record it
 * (otherwise WebM); MOV is not yet available — never a fake download.
 */
export default function MotionStudio() {
  const { t } = useLanguage();
  const gemini = useGeminiKey();
  // Mistral key pool + selected provider (owner, 2026-11-30): the
  // shared key modal manages both pools. The Motion Suggestion itself
  // stays Gemini-only — only Metadata / Image to Prompt generate
  // through the selected provider.
  const mistral = useMistralKey();
  const { provider, setProvider } = useActiveProvider();
  /** Free-plan monthly video limit (10/month, then auto-lock; paid
      plans and the owner are unlimited). See src/lib/monthlyVideoLimit. */
  const videoQuota = useMonthlyVideoQuota();
  const [keyOpen, setKeyOpen] = useState(false);
  /** Studio mode (owner, 2026-12-06): "classic" is the existing
      template studio; "image-to-motion" is the new AI-analysis mode
      (4 categories, 3-panel layout) — same page, same paid-only gate. */
  const [studioMode, setStudioMode] = useState<"classic" | "image-to-motion">("classic");

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const rafRef = useRef<number>(0);
  const startRef = useRef<number>(0);
  const recorderRef = useRef<MediaRecorder | null>(null);
  // Preview loop length in seconds — always the export duration, so the
  // running animation loop (which captured its length when Play was
  // pressed) follows a duration change immediately.
  const loopSecondsRef = useRef(30);

  const [hasImage, setHasImage] = useState(false);
  const [imageName, setImageName] = useState("");
  const [imageDataUrl, setImageDataUrl] = useState("");
  const [sourceSize, setSourceSize] = useState<{ w: number; h: number } | null>(null);
  const [style, setStyle] = useState<MotionStyle>("zoom-in");
  const [duration, setDuration] = useState(30);
  const [durationError, setDurationError] = useState("");
  const [fps, setFps] = useState<30 | 60>(30);
  const [resolution, setResolution] = useState<Resolution>("1080p");
  const [qualityMbps, setQualityMbps] = useState(8);
  const [ratio, setRatio] = useState<Ratio>("16:9");
  const [previewZoom, setPreviewZoom] = useState(100);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [suggesting, setSuggesting] = useState(false);
  const [suggestion, setSuggestion] = useState("");
  /** Reference matching: Gemini observes the uploaded reference image and
      picks the template + parameters that recreate its look. */
  const [referenceLook, setReferenceLook] = useState<ReferenceLook | null>(null);
  const [matching, setMatching] = useState(false);
  const [matchNote, setMatchNote] = useState("");
  /** Bar palette from the last reference match, read by the canvas draw
      calls (refs stay fresh inside the preview/render callbacks). */
  const paletteRef = useRef<string[]>([]);
  /** Observed scene from the last reference match — the generic engine's
      input, read by the canvas draw calls the same way. */
  const sceneRef = useRef<ObservedScene | null>(null);
  /** Name of a reference video, when one was uploaded (still images use imageName). */
  const [videoRefName, setVideoRefName] = useState("");
  const lastMatchedUrlRef = useRef("");
  const matchSeqRef = useRef(0);
  /** CH-24 — auto-analysis notice + revert: the template/duration
      the studio had when matching started (the revert target), and
      the notice shown after a match ("Auto: <Template> — <reason>"). */
  const autoRevertRef = useRef<{ style: MotionStyle; duration: number } | null>(null);
  const [autoNotice, setAutoNotice] = useState<{
    template: MotionStyle;
    reason: string;
    previousStyle: MotionStyle;
    previousDuration: number;
    durationNote: string;
  } | null>(null);
  /** CH-22 — the photo-discarding template the contributor explicitly
      confirmed in the picker after the "photo not used" warning. An
      informed choice is honoured by the draw guard; anything else
      falls back to Zoom+Pan. Cleared on a new image / new template. */
  const confirmedDiscardRef = useRef<MotionStyle | null>(null);
  /** CH-36 — "Random Image" seed: one higher per click, so each
      sample is visibly different but reproducible per seed. */
  const sampleSeedRef = useRef(1);
  /** CH-23 — one-line note naming what Random / Regenerate picked. */
  const [randomNote, setRandomNote] = useState("");
  /** Mirrors of style/duration for callbacks that cannot see state
      (observeReference); kept in sync every render. */
  const styleRef = useRef<MotionStyle>("zoom-in");
  styleRef.current = style;
  const durationRef = useRef(30);
  durationRef.current = duration;

  /** The contributor picked a template by hand — the reference match no longer applies. */
  const clearReferenceLook = useCallback(() => {
    setReferenceLook(null);
    paletteRef.current = [];
    sceneRef.current = null;
    setMatchNote("");
  }, []);

  /** CH-24 — revert an auto-match: restore the template and duration
      the studio had when matching started. Defined after drawPreview
      below (it calls it); the JSX uses it from there. */

  /** CH-22 — pick a template by hand. A photo-discarding template
      shows its badge in the picker and needs a one-line confirm here:
      the contributor is told the photo will not appear in the video.
      A cancelled confirm leaves the current template untouched. */
  const pickTemplate = (id: MotionStyle) => {
    const checked = scoreTemplate(id, scoreInputRef.current);
    if (hasImage && !checked.photoUsed) {
      const ok = window.confirm(
        t("video.confirmDiscardPhoto", { name: TEMPLATES.find((t) => t.id === id)?.name ?? id }),
      );
      if (!ok) return;
      confirmedDiscardRef.current = id;
    } else {
      confirmedDiscardRef.current = null;
    }
    setStyle(id);
    setProgress(0);
    clearReferenceLook();
    setAutoNotice(null);
    setRandomNote("");
    drawPreview(0);
  };

  /** CH-23 — constrained Random: draws only from templates scoring
      ≥ 50 for this photo/scene (never a photo-discarding pick, never
      a camera style with no photo). When nothing scores ≥ 50 the
      best-scoring template is used instead and the note says so —
      Random never returns an empty canvas, an extreme zoom, a black
      frame or an invalid duration. */
  const randomTemplate = () => {
    const picked = pickRandomTemplate(scoreInputRef.current, Math.random, style);
    const finalPick = picked ?? bestTemplate(scoreInputRef.current, style);
    if (!finalPick) return;
    confirmedDiscardRef.current = null;
    setStyle(finalPick.id);
    setProgress(0);
    clearReferenceLook();
    setAutoNotice(null);
    setRandomNote(
      picked
        ? t("video.randomNote", {
            name: TEMPLATES.find((t) => t.id === finalPick.id)?.name ?? finalPick.id,
            score: finalPick.score,
            reason: finalPick.reason,
          })
        : t("video.randomFallbackNote", {
            name: TEMPLATES.find((t) => t.id === finalPick.id)?.name ?? finalPick.id,
            score: finalPick.score,
            reason: finalPick.reason,
          }),
    );
    drawPreview(0);
  };

  /** CH-23 — "↻ Another version" (Regenerate): a different
      compatible template, a different duration (30–90 s) and the
      auto-canvas ratio for this photo — so it always changes
      something visible. Never an empty canvas, extreme zoom, subject
      crop, black frame, or invalid duration: every value comes from
      the scorer / auto-canvas / duration presets. */
  const regenerateTemplate = () => {
    const input = scoreInputRef.current;
    const picked = pickRandomTemplate(input, Math.random, style) ?? bestTemplate(input, style);
    const nextStyle = picked ? picked.id : style;
    const otherDurations = [30, 45, 60, 90].filter((d) => d !== duration);
    const nextDuration = otherDurations[Math.floor(Math.random() * otherDurations.length)] ?? 30;
    let nextRatio = ratio;
    let ratioNote = "";
    if (sourceSize) {
      const ac = autoCanvas({ width: sourceSize.w, height: sourceSize.h });
      nextRatio = ac.ratio;
      ratioNote = t("video.regenRatioNote", { ratio: ac.ratio, reason: ac.reason });
    }
    confirmedDiscardRef.current = null;
    setStyle(nextStyle);
    setDuration(nextDuration);
    setRatio(nextRatio);
    setProgress(0);
    clearReferenceLook();
    setAutoNotice(null);
    setRandomNote(
      t("video.regenNote", {
        name: TEMPLATES.find((t) => t.id === nextStyle)?.name ?? nextStyle,
        duration: nextDuration,
        ratio: nextRatio,
        ratioNote,
      }),
    );
    drawPreview(0);
  };

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [presets, setPresets] = useState<SavedPreset[]>([]);
  const [presetName, setPresetName] = useState("");
  const [presetMsg, setPresetMsg] = useState("");

  // Sequential render queue: renders run one at a time, in order.
  const [jobs, setJobs] = useState<RenderJob[]>([]);
  const activeJobRef = useRef<string | null>(null);
  const jobCounterRef = useRef(0);
  /** Mirror of `jobs` for runJob / enforceBlobCap / unmount cleanup,
      which cannot see state (CH-30). */
  const jobsRef = useRef<RenderJob[]>([]);
  jobsRef.current = jobs;
  /** AbortController for the actively rendering job (CH-30): cancel
      aborts the scheduler, stops the recorder and releases the
      canvas in runJob's finally. */
  const cancelRef = useRef<{ jobId: string; controller: AbortController } | null>(null);
  /** CH-25 — sampler note: dark-source brightening / identical-frame
      warning from the last video reference sample. */
  const [samplerNote, setSamplerNote] = useState("");
  const isRendering = jobs.some((j) => j.status === "rendering");
  const activeCount = jobs.filter((j) => j.status === "rendering").length;
  const queuedCount = jobs.filter((j) => j.status === "queued").length;

  // Export format (CH-19, Gate 1 / P2): visible MP4 / MOV / WebM
  // picker. WebM always works; MP4 is the default where this browser
  // can actually record it (checked at runtime); MOV is selectable
  // ONLY after the P1-B spike passes — before that it shows
  // "not yet available" with the reason from getMovAvailability(),
  // never a fake option.
  const [format, setFormat] = useState<ExportFormat>("webm");
  const formatTouchedRef = useRef(false);
  const [mp4Mime, setMp4Mime] = useState("");
  const mp4Supported = mp4Mime !== "";
  const movAvailability = getMovAvailability();

  useEffect(() => {
    if (typeof MediaRecorder === "undefined") return;
    const candidates = [
      'video/mp4;codecs="avc1.42E01E,mp4a.40.2"',
      'video/mp4;codecs="avc1.42E01E"',
      "video/mp4",
    ];
    for (const m of candidates) {
      try {
        if (MediaRecorder.isTypeSupported(m)) {
          setMp4Mime(m);
          // MP4 is the default where this browser can record it.
          if (!formatTouchedRef.current) setFormat("mp4");
          break;
        }
      } catch {
        // Ignore — MP4 simply stays off in this browser.
      }
    }
  }, []);

  // Capability probe (CH-03/CH-20/CH-50): median draw time at the
  // real export size, shown next to 60 FPS and 4K. Advisory only —
  // a bad rating never blocks a render by itself; the user chooses.
  const [probe, setProbe] = useState<RenderProbeResult | null>(null);
  const [probeBusy, setProbeBusy] = useState(false);
  const [probeDecision, setProbeDecision] = useState<ProbeDecision | null>(null);
  const probeBusyRef = useRef(false);

  // CH-05/CH-22 — scorer context for the current studio state:
  // photo loaded, what Gemini observed it to be, frame ratio, photo
  // aspect, and the probe's measured draw cost (the performance
  // term). Recomputed only when one of those changes; the ref keeps
  // it fresh inside draw/export callbacks that cannot see state.
  const scoreInput: ScoreInput = useMemo(
    () => ({
      hasPhoto: hasImage,
      sceneCategory: referenceLook ? subjectToSceneCategory(referenceLook.subject) : null,
      sceneUsable: !!referenceLook?.elements,
      ratio,
      imageAspect: sourceSize ? sourceSize.w / sourceSize.h : null,
      probeMedianDrawMs: probe?.medianDrawMs ?? null,
      fps,
      measuredPass: false,
    }),
    [hasImage, referenceLook, ratio, sourceSize, probe, fps],
  );
  const scoreInputRef = useRef(scoreInput);
  scoreInputRef.current = scoreInput;
  /** Scorer result for one style, with the contributor's confirmed
      photo-discarding choice attached (CH-22). Reads refs only, so
      drawPreview / runJob / runProbe always score the live state. */
  const frameScoreFor = (s: MotionStyle): TemplateScore & { allowDiscard: boolean } => {
    const base = scoreTemplate(s, scoreInputRef.current);
    return { ...base, allowDiscard: confirmedDiscardRef.current === s };
  };

  const previewDims = RATIO_DIMS[ratio];
  // CH-18 (C17 fix): export dimensions come from
  // getExportDimensions(tier, ratio) — the preview ratio reaches the
  // file now, so a 9:16 preview exports as 1080×1920, not 1920×1080.
  const exportDims = getExportDimensions(resolution, ratio);
  const probeKey = `${resolution}|${ratio}|${fps}|${style}|${duration}`;
  // CH-56 (Fix 3): the probe applies to EVERY tier/fps now, not only
  // 60 FPS / 4K — the owner's failing renders were 1440p/30 FPS,
  // which previously got no warning at all. A non-sustainable result
  // blocks the queue until the user chooses (CH-50), as before.
  const probeApplies = probe !== null && probe.key === probeKey;
  const probeWarns = probeApplies && probe.rating !== "sustainable";
  const decidedAnyway =
    probeDecision?.key === probeKey && probeDecision.choice === "render-anyway";

  const runProbe = useCallback(async () => {
    if (probeBusyRef.current) return;
    const dims = getExportDimensions(resolution, ratio);
    const key = `${resolution}|${ratio}|${fps}|${style}|${duration}`;
    probeBusyRef.current = true;
    setProbeBusy(true);
    try {
      // CH-56: the probe must measure the render as it will actually
      // run — the finchart render blits a pre-rendered static layer,
      // so the probe draws with that layer too. Without it the probe
      // measures the 34–64 ms no-layer draw at 1440p and warns on
      // renders that would in fact run at 7.6 ms/frame.
      const probeLayer = style === "finchart" ? buildFinChartStaticLayer(dims.w, dims.h) : null;
      const result = await runRenderProbe({
        key,
        tier: resolution,
        fps,
        width: dims.w,
        height: dims.h,
        format,
        durationSec: duration,
        bitrateMbps: qualityMbps,
        drawFrame: (ctx, t01) =>
          drawMotionFrame(ctx, imgRef.current, dims.w, dims.h, style, t01, paletteRef.current, sceneRef.current, duration, undefined, undefined, frameScoreFor(style), probeLayer),
      });
      setProbe(result);
      setProbeDecision(probeDecisionFor(result.key) ?? null);
    } catch {
      // A failed probe hides itself rather than blocking the render
      // or showing a false number — no probe result means no gate.
      setProbe(null);
    } finally {
      probeBusyRef.current = false;
      setProbeBusy(false);
    }
  }, [resolution, ratio, fps, style, duration, format, qualityMbps]);

  // CH-56: re-probe whenever the render settings change, for every
  // tier/fps — the result next to the controls must describe the
  // current settings, so the gate can warn before a slow render
  // starts instead of after it fails.
  useEffect(() => {
    if (!hasImage && !isProceduralStyle(style)) return;
    void runProbe();
  }, [fps, resolution, ratio, style, duration, hasImage, runProbe]);

  /**
   * Custom duration entry (CH-53): below 30 s is REJECTED with the
   * exact message — never silently clamped up. Returns false when
   * the value was rejected, so the input keeps showing the old value.
   */
  const requestDuration = useCallback((value: number): boolean => {
    const checked = validateDurationSeconds(value);
    if (!checked.ok) {
      setDurationError(checked.error);
      return false;
    }
    setDurationError("");
    setDuration(checked.value);
    return true;
  }, []);
  // Procedural backgrounds are drawn at any size, so 4K is always available for them.
  const can4k = isProceduralStyle(style) || (sourceSize !== null && sourceSize.w >= 1920 && sourceSize.h >= 1080);

  // Never sit on a disabled resolution: if 4K stops being available
  // (small source, or no image and not a procedural style), fall back to
  // 1080p, so the select and the export summary always show the real
  // output size instead of a 4K the export cannot honour.
  useEffect(() => {
    if (resolution === "4k" && !can4k) setResolution("1080p");
  }, [can4k, resolution]);

  // Keep the preview loop length on the export duration (owner,
  // 2026-12-03): changing the duration below changes the loop too.
  useEffect(() => {
    loopSecondsRef.current = duration;
  }, [duration]);

  const drawPreview = useCallback(
    (t: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const img = imgRef.current;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      if (!img && !isProceduralStyle(style)) {
        // No photo and no procedural background — clear the preview.
        ctx.fillStyle = "#08276a";
        ctx.fillRect(0, 0, previewDims.w, previewDims.h);
        return;
      }
      drawMotionFrame(ctx, img, previewDims.w, previewDims.h, style, t, paletteRef.current, sceneRef.current, loopSecondsRef.current, undefined, undefined, frameScoreFor(style));
    },
    [previewDims, style]
  );

  // CH-27 (S7) — the running preview loop must read the CURRENT
  // template on every tick, not the one captured when Play was
  // pressed. drawPreview is recreated when the style changes, and
  // this ref always points at the latest one, so a mid-preview
  // template switch takes effect on the next frame (well within 1 s)
  // without Pause/Play.
  const drawPreviewRef = useRef(drawPreview);
  drawPreviewRef.current = drawPreview;

  const stopLoop = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = 0;
    setPlaying(false);
  }, []);

  // Live preview: the motion plays once over the export duration and
  // repeats until paused, so the preview is exactly what the export
  // will be. The loop length comes from loopSecondsRef, so a duration
  // change takes effect in the running loop too.
  const playLoop = useCallback(() => {
    stopLoop();
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (!imgRef.current && !isProceduralStyle(style)) return;
    startRef.current = performance.now() - progress * loopSecondsRef.current * 1000;
    setPlaying(true);
    const tick = (now: number) => {
      // CH-56 (owner-PC render fix, 2026-12-10): while a render is
      // running the export loop draws the preview canvas once per
      // rendered frame, so this live loop must not compete with it
      // for the main thread. On the owner's PC the two loops together
      // stretched a 30 s render to 39–174 s and the verifier failed
      // it. Skip the draw (and its React re-render) while a job is
      // active; the rAF chain stays alive and resumes on its own
      // when the render finishes.
      if (!activeJobRef.current) {
        const t = ((now - startRef.current) / (loopSecondsRef.current * 1000)) % 1;
        drawPreviewRef.current(t);
        setProgress(t);
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  }, [drawPreview, progress, stopLoop]);

  useEffect(
    () => () => {
      stopLoop();
      if (recorderRef.current && recorderRef.current.state !== "inactive") {
        try {
          recorderRef.current.stop();
        } catch {
          // Ignore — the recorder is already gone.
        }
      }
      // CH-30: release every live object URL when the studio
      // unmounts — a tab that held finished videos must not leak them.
      for (const j of jobsRef.current) {
        if (j.downloadUrl) {
          try {
            URL.revokeObjectURL(j.downloadUrl);
          } catch {
            // Ignore — the URL is already gone.
          }
        }
      }
    },
    [stopLoop]
  );
  useEffect(() => {
    drawPreview(0);
  }, [drawPreview, hasImage, ratio]);

  /** CH-24 — revert an auto-match: restore the template and duration
      the studio had when matching started. */
  const revertAutoMatch = useCallback(() => {
    const prev = autoNotice
      ? { style: autoNotice.previousStyle, duration: autoNotice.previousDuration }
      : autoRevertRef.current;
    if (!prev) return;
    setStyle(prev.style);
    setDuration(prev.duration);
    setProgress(0);
    clearReferenceLook();
    setAutoNotice(null);
    confirmedDiscardRef.current = null;
    drawPreview(0);
  }, [autoNotice, clearReferenceLook, drawPreview]);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(PRESETS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as SavedPreset[];
        if (Array.isArray(parsed)) setPresets(parsed.filter((p) => p && typeof p.name === "string"));
      }
    } catch {
      // Corrupt storage — start with no presets.
    }
  }, []);

  const persistPresets = (next: SavedPreset[]) => {
    setPresets(next);
    try {
      window.localStorage.setItem(PRESETS_KEY, JSON.stringify(next));
    } catch {
      // Storage unavailable — presets still work for this session.
    }
  };

  const loadImage = useCallback(
    (src: string, name: string) => {
      const img = new Image();
      img.onload = () => {
        imgRef.current = img;
        setHasImage(true);
        setVideoRefName("");
        setImageName(name);
        setImageDataUrl(src);
        setSourceSize({ w: img.width, h: img.height });
        setError("");
        setProgress(0);
        setSuggestion("");
        // A new image voids the previous match, notice and any
        // confirmed photo-discarding choice (CH-22/CH-24).
        confirmedDiscardRef.current = null;
        setAutoNotice(null);
        setRandomNote("");
        if (resolution === "4k" && !(img.width >= 1920 && img.height >= 1080)) {
          setResolution("1080p");
        }
        drawPreview(0);
      };
      img.onerror = () => setError(t("video.errImageUnreadable"));
      img.src = src;
    },
    [drawPreview, resolution]
  );

  const loadFile = (file: File) => {
    if (file.type.startsWith("video/")) {
      // Reference video: frames are sampled and observed; the engine
      // redraws the observed motion — the video itself is never played.
      void loadVideoReference(file);
      return;
    }
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError(t("video.errChooseImage"));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") loadImage(reader.result, file.name);
    };
    reader.onerror = () => setError(t("video.errFileUnreadable"));
    reader.readAsDataURL(file);
  };

  const onPaste = (e: React.ClipboardEvent) => {
    const item = Array.from(e.clipboardData.items).find((i) => i.type.startsWith("image/"));
    if (item) {
      const file = item.getAsFile();
      if (file) {
        loadFile(file);
        e.preventDefault();
      }
    }
  };

  const pasteFromClipboard = async () => {
    try {
      const items = await navigator.clipboard.read();
      for (const item of items) {
        const type = item.types.find((t) => t.startsWith("image/"));
        if (type) {
          const blob = await item.getType(type);
          loadFile(new File([blob], "pasted-image.png", { type }));
          return;
        }
      }
      setError(t("video.errClipboardEmpty"));
    } catch {
      setError(t("video.errClipboardBlocked"));
    }
  };

  const useRandomImage = () => {
    // CH-36: one higher seed per click — each sample is visibly
    // different, and the same seed always draws the same image.
    const sample = makeSampleImage(sampleSeedRef.current++);
    if (!sample.dataUrl) {
      setError(t("video.errSampleFailed"));
      return;
    }
    loadImage(sample.dataUrl, t("video.randomSampleImage"));
  };

  const suggestMotion = async () => {
    if (!hasImage || !imageDataUrl || suggesting) return;
    if (!gemini.keySaved) {
      setKeyOpen(true);
      setError(t("video.errNeedGeminiKey"));
      return;
    }
    setSuggesting(true);
    setError("");
    setSuggestion("");
    try {
      const image = await prepareForApi(imageDataUrl);
      const instruction = [
        "You are a stock-video editor. Look at this still image and choose the best camera motion to turn it into a short stock video clip.",
        // Camera motions only: the video is made FROM this photo, so
        // the animated canvas backgrounds are not options here — they
        // draw their own scene and ignore the photo (a past suggestion
        // picked New Year Countdown for a Christmas photo and the photo
        // vanished). The contributor can still pick those templates
        // by hand from the template list below.
        "Available motion styles (use exactly one of these ids): zoom-in, zoom-out, pan-left, pan-right, zoom-pan, drift.",
        "Available durations in seconds: 30, 45, 60, 90. (Minimum 30 seconds — never suggest less.)",
        "Reply in exactly this format and nothing else:",
        "Style: <one style id>",
        "Duration: <one number>",
        "Reason: <one short sentence>",
      ].join("\n");
      const result = await callGeminiWithPool(gemini.keys, gemini.activeId, instruction, image);
      const styleMatch = result.text.match(/Style:\s*(zoom-in|zoom-out|pan-left|pan-right|zoom-pan|drift)/i);
      const durationMatch = result.text.match(/Duration:\s*(\d+)/);
      const reasonMatch = result.text.match(/Reason:\s*(.+)/i);
      const pickedStyle = styleMatch?.[1]?.toLowerCase() as MotionStyle | undefined;
      const pickedDuration = durationMatch ? parseInt(durationMatch[1]!, 10) : NaN;
      // CH-53: a Gemini duration is never applied below the 30 s
      // floor — it is snapped to the nearest preset (30/45/60/90)
      // and the applied value is named in the suggestion text.
      const snappedDuration = Number.isFinite(pickedDuration) ? nearestPresetDuration(pickedDuration) : NaN;
      if (pickedStyle && Number.isFinite(snappedDuration)) {
        // CH-22: a Gemini suggestion goes through the scorer before
        // it is applied. Camera-only suggestions score well for a
        // photo, so this normally passes unchanged — but a suggestion
        // the scorer rates incompatible never lands silently: the
        // best-scoring template is used instead and the swap is named.
        const checked = scoreTemplate(pickedStyle, scoreInputRef.current);
        const appliedStyle =
          checked.photoUsed && checked.score >= 50
            ? pickedStyle
            : (bestTemplate(scoreInputRef.current)?.id ?? "zoom-pan");
        const appliedScore = scoreTemplate(appliedStyle, scoreInputRef.current);
        const swapped = appliedStyle !== pickedStyle;
        setStyle(appliedStyle);
        setDuration(snappedDuration);
        setProgress(0);
        clearReferenceLook();
        drawPreview(0);
        setSuggestion(
          t("video.suggestApplied", {
            name: TEMPLATES.find((t) => t.id === pickedStyle)?.name ?? pickedStyle,
            duration: snappedDuration,
          }) +
            (reasonMatch?.[1] ? ` — ${reasonMatch[1].trim()}` : "") +
            (swapped
              ? t("video.suggestSwapped", {
                  score: checked.score,
                  reason: checked.reason,
                  name: TEMPLATES.find((t) => t.id === appliedStyle)?.name ?? appliedStyle,
                  appliedReason: appliedScore.reason,
                })
              : "") +
            t("video.suggestKeyUsed", {
              key: result.usedKeyMasked,
              switched: result.rotated
                ? t("video.suggestKeySwitched", { from: result.rotatedFromMasked ?? "" })
                : "",
            }) +
            t("video.suggestAppliedSuffix"),
        );
      } else {
        setSuggestion(t("video.suggestUnusable", { text: result.text }));
      }
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") {
        setError(t("video.errSuggestionStopped"));
      } else if (e instanceof TypeError) {
        setError(t("video.errGoogleUnreachable"));
      } else {
        setError(e instanceof Error ? e.message : t("video.errSuggestionFailed"));
      }
    } finally {
      setSuggesting(false);
    }
  };

  /**
   * Reference matching — Gemini OBSERVES the uploaded reference image (or
   * the frame sheet of a reference video) and describes it; the motion
   * engine then recreates that look. First pass picks the best-matching
   * template (the old behaviour, kept as the fallback). Second pass asks
   * for the element-level scene — when that returns usable elements, the
   * generic engine draws the reference's own elements with their observed
   * timing instead of a fixed template. This is not AI video generation:
   * no model here makes video, and the flat pixels of the image cannot be
   * split into separate moving elements. Gemini only looks; the canvas draws.
   */
  const observeReference = useCallback(
    async (dataUrl: string, videoDurationSeconds?: number) => {
      if (!gemini.keySaved) {
        setMatchNote(t("video.errMatchNeedsKey"));
        return;
      }
      const seq = ++matchSeqRef.current;
      setMatching(true);
      setMatchNote("");
      // CH-24: the revert target is stored when matching starts —
      // the template and duration the studio had before this match.
      autoRevertRef.current = { style: styleRef.current, duration: durationRef.current };
      setAutoNotice(null);
      // One time budget for the whole match step (both passes). A
      // timeout here aborts the in-flight Gemini call — the step
      // fails fast with a clear note instead of hanging.
      const matchTimeout = AbortSignal.timeout(MATCH_TIMEOUT_MS);
      try {
        const image = await prepareForApi(dataUrl);
        const instruction = [
          "You are a stock-video art director. Look at this reference image and describe what it looks like, so a procedural motion engine can recreate the same look.",
          "Reply in exactly this format and nothing else:",
          "Subject: <exactly one of: financial-chart, bar-graph, starfield, festive, product, landscape, portrait, other>",
          "Colours: <up to 4 dominant colours as #rrggbb hex values, comma-separated, most dominant first>",
          "Direction: <exactly one of: left, right, none — which way the subject faces or the empty space lies>",
          "Pace: <exactly one of: slow, normal, fast — how calm or energetic the image feels>",
          "Summary: <one short sentence describing the image: subject, colours, layout, mood>",
          "financial-chart means a bar/line chart or graph. starfield means a dark night sky with stars. festive means a Christmas/winter festive photo — decorated tree, fairy lights, snow, ornaments. product means a single product or object. landscape means scenery or a wide view. portrait means a person or animal close-up.",
        ].join("\n");
        const result = await callGeminiWithPool(gemini.keys, gemini.activeId, instruction, image, matchTimeout);
        if (seq !== matchSeqRef.current) return; // a newer reference superseded this one
        const text = result.text;
        const subjectMatch = text.match(/Subject:\s*(financial-chart|bar-graph|starfield|festive|product|landscape|portrait|other)/i);
        const coloursMatch = text.match(/Colours:\s*([^\n]+)/i);
        const directionMatch = text.match(/Direction:\s*(left|right|none)/i);
        const paceMatch = text.match(/Pace:\s*(slow|normal|fast)/i);
        const summaryMatch = text.match(/Summary:\s*(.+)/i);
        const subject = subjectMatch?.[1]?.toLowerCase() ?? "other";
        const palette = (coloursMatch?.[1] ?? "")
          .split(",")
          .map((c) => c.trim())
          .filter((c) => /^#[0-9a-fA-F]{6}$/.test(c))
          .slice(0, 4);
        const direction = directionMatch?.[1]?.toLowerCase() ?? "none";
        const pace = (paceMatch?.[1]?.toLowerCase() ?? "normal") as "slow" | "normal" | "fast";
        const summary = summaryMatch?.[1]?.trim() || "A reference image.";
        // Map the observed subject to the template that recreates its look.
        let nextStyle: MotionStyle = "zoom-in";
        if (subject === "financial-chart") nextStyle = "finchart";
        else if (subject === "bar-graph") nextStyle = "bargraph";
        else if (subject === "starfield") nextStyle = "starfield";
        else if (subject === "festive") nextStyle = "festive";
        else if (subject === "portrait") nextStyle = "drift";
        else if (subject === "landscape")
          nextStyle = direction === "left" ? "pan-left" : direction === "right" ? "pan-right" : "zoom-pan";
        else if (subject === "product") nextStyle = "zoom-in";
        // CH-53: auto-match durations stay inside the 30–90 s
        // presets — a slow pace gets the longer clip, never < 30 s.
        const nextDuration = pace === "slow" ? 45 : 30;
        // CH-22: the auto-pick goes through the scorer — a
        // photo-discarding template is applied only when the scene
        // explicitly is that content (finchart for a chart photo).
        // Anything else falls back to Zoom+Pan on the photo, never
        // a silent photo-drop.
        const firstScore = scoreTemplate(nextStyle, {
          ...scoreInputRef.current,
          hasPhoto: true,
          sceneCategory: subjectToSceneCategory(subject),
          sceneUsable: false,
        });
        let appliedStyle: MotionStyle = nextStyle;
        let appliedDuration = nextDuration;
        let appliedReason = firstScore.reason;
        if (!firstScore.photoUsed) {
          appliedStyle = "zoom-pan";
          appliedReason = `scorer rated ${TEMPLATES.find((t) => t.id === nextStyle)?.name ?? nextStyle} ${firstScore.score}/100 (${firstScore.reason}), so Zoom + Pan is used on your photo instead`;
        }
        setReferenceLook({
          subject,
          summary,
          palette,
          direction: direction === "none" ? null : (direction as "left" | "right"),
          pace,
        });
        paletteRef.current = appliedStyle === "finchart" ? palette : [];
        setStyle(appliedStyle);
        setDuration(appliedDuration);
        setProgress(0);
        drawPreview(0);
        // Second pass — element-level scene for the generic engine. A
        // usable scene replaces the template match with the reference's
        // own elements and timing; anything else keeps the match above.
        // Shares the match step's time budget: when it runs out, the
        // template match above still stands.
        try {
          const sceneResult = await callGeminiWithPool(
            gemini.keys,
            gemini.activeId,
            referenceScenePrompt(videoDurationSeconds),
            image,
            matchTimeout
          );
          if (seq !== matchSeqRef.current) return;
          const scene = parseObservedScene(sceneResult.text);
          if (sceneIsUsable(scene)) {
            sceneRef.current = scene;
            setReferenceLook((prev) => (prev ? { ...prev, elements: scene.elements.length } : prev));
            appliedStyle = "reference";
            appliedDuration = nearestDuration(scene.duration);
            appliedReason = t("video.reasonRefScene");
            setStyle(appliedStyle);
            setDuration(appliedDuration);
            setProgress(0);
            drawPreview(0);
          } else {
            sceneRef.current = null;
          }
        } catch {
          // Scene observation failed — the template match above still stands.
          sceneRef.current = null;
        }
        // CH-24: after auto-match completes, name what was picked
        // and why — with Keep / revert controls (rendered in the
        // Reference match box). Duration changes are clamped ≥ 30 s
        // by construction (nextDuration / nearestDuration) and named
        // here when they changed anything.
        if (seq === matchSeqRef.current) {
          const previous = autoRevertRef.current ?? { style: "zoom-in" as MotionStyle, duration: 30 };
          setAutoNotice({
            template: appliedStyle,
            reason: appliedReason,
            previousStyle: previous.style,
            previousDuration: previous.duration,
            durationNote:
              appliedDuration !== previous.duration
                ? t("video.autoDurationNote", { duration: appliedDuration, previous: previous.duration })
                : "",
          });
        }
      } catch (e) {
        if (seq === matchSeqRef.current && !(e instanceof DOMException && e.name === "AbortError")) {
          setMatchNote(
            matchTimeout.aborted ? t("video.errMatchTimeout") : t("video.errMatchUnreadable"),
          );
          // Never leave the studio on Reference Match with no scene:
          // a photo always gets at least Zoom+Pan motion.
          if (imgRef.current) {
            setStyle("zoom-pan");
            setDuration(MIN_EXPORT_DURATION_SEC);
            setProgress(0);
            drawPreview(0);
          }
        }
      } finally {
        if (seq === matchSeqRef.current) setMatching(false);
      }
    },
    [gemini, drawPreview]
  );

  // When a new reference image is loaded, Gemini observes it automatically
  // and the matching template is applied. Each image is matched once.
  useEffect(() => {
    if (!hasImage || !imageDataUrl) return;
    if (lastMatchedUrlRef.current === imageDataUrl) return;
    lastMatchedUrlRef.current = imageDataUrl;
    setReferenceLook(null);
    paletteRef.current = [];
    sceneRef.current = null;
    setMatchNote("");
    void observeReference(imageDataUrl);
  }, [hasImage, imageDataUrl, observeReference]);

  /**
   * Reference video: sample 5 frames across its length into one contact
   * sheet and let Gemini observe layout + motion timing from it. The video
   * itself is never played as the output — the engine redraws the observed
   * elements. The sheet is used only for observation, never as the image.
   */
  /**
   * CH-25 — video-reference sampler rewrite. The old code sought and
   * sampled without waiting, so it captured the same frame 5 times
   * (C4) and a seek could hang forever (C14). The sampler in
   * src/lib/videoReferenceSampler.ts waits for each frame to be
   * presented (requestVideoFrameCallback, 2 s per-seek timeout, with
   * the play-muted-at-0.25× fallback when rVFC never fires — U-06),
   * re-samples once at ±5% when two tiles are pixel-identical, and
   * brightens dark-source tiles for Gemini with a UI note (S5). It
   * never hangs forever and never returns 5 identical tiles silently.
   */
  const loadVideoReference = useCallback(
    async (file: File) => {
      setError("");
      setSamplerNote("");
      setVideoRefName(file.name);
      setImageName(file.name);
      try {
        const sampled = await sampleVideoReference(file);
        const notes: string[] = [];
        if (sampled.darkSource) {
          notes.push(t("video.samplerDark"));
        }
        if (sampled.identicalAfterResample) {
          notes.push(t("video.samplerIdentical"));
        }
        setSamplerNote(notes.join(" "));
        lastMatchedUrlRef.current = "";
        setReferenceLook(null);
        paletteRef.current = [];
        sceneRef.current = null;
        setMatchNote("");
        await observeReference(sampled.sheetDataUrl, sampled.duration);
      } catch (e) {
        setError(e instanceof Error ? e.message : t("video.errVideoUnreadable"));
      }
    },
    [observeReference]
  );

  const savePreset = () => {
    const name = presetName.trim();
    if (!name) {
      setPresetMsg(t("video.presetNeedName"));
      return;
    }
    const next = [
      ...presets,
      { id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`, name, style, duration, fps, resolution },
    ];
    persistPresets(next);
    setPresetName("");
    setPresetMsg(t("video.presetSaved", { name }));
  };

  const applyPreset = (p: SavedPreset) => {
    setStyle(p.style);
    // CH-53: presets saved before the floor are clamped up to 30 s
    // here (a stored value, not something the user just typed — typed
    // values go through validateDurationSeconds and its rejection).
    setDuration(clampDurationSeconds(p.duration));
    setFps(p.fps);
    // CH-17: presets saved with the removed Square/Portrait entries
    // fall back to 1080p — their sizes still exist as ratios.
    setResolution(
      (["720p", "1080p", "1440p", "4k"] as Resolution[]).includes(p.resolution) ? p.resolution : "1080p",
    );
    setProgress(0);
    clearReferenceLook();
    setPresetMsg(t("video.presetApplied", { name: p.name }));
    drawPreview(0);
  };

  /** Queues a render of the current image + settings. Renders run one at a time.
      CH-18/CH-53: the ExportSettings snapshot is built here — ratio is
      snapshotted WITH the tier, dimensions come from
      getExportDimensions(tier, ratio), and the 30 s floor is enforced
      before anything is queued. CH-50: a warning probe result blocks
      the queue until the user chooses render-anyway (or switches).
      CH-26: the WHOLE settings object is snapshotted here and frozen
      — palette, scene and scorer result with it — so changing a
      control afterwards affects only later jobs. CH-28: a camera
      style with no photo refuses to queue with the guard message,
      never silently. CH-30: the 500 MB in-tab blob budget blocks the
      queue with a clear message instead of a crash. */
  const enqueueRender = async (allowProbeKey?: string) => {
    // CH-28: camera styles need a photo — refuse to queue with the
    // guard message instead of a black canvas (the Start Render
    // button is also disabled in this state; this is the render
    // path's own refusal).
    if ((!hasImage || !imageDataUrl) && !isProceduralStyle(style)) {
      setError(t("video.noImage"));
      return;
    }
    // CH-53: the floor is enforced at the queue, not just in the UI —
    // a duration below 30 s can never reach the export, however it got set.
    if (duration < MIN_EXPORT_DURATION_SEC) {
      setError(t("video.errMinDuration"));
      return;
    }
    // CH-50: the probe warned about these exact settings and the
    // user has not chosen "Render anyway" yet — stop here and let
    // the warning's choice buttons decide.
    if (probeWarns && !decidedAnyway && allowProbeKey !== probeKey) {
      setError(
        t("video.errProbeBlocks", {
          median: probe!.medianDrawMs.toFixed(1),
          w: probe!.width,
          h: probe!.height,
          fps: probe!.fps,
          rating:
            probe!.rating === "not-sustainable" ? t("video.ratingNotSustainable") : t("video.ratingSlow"),
          wall: Math.round(probe!.estimatedWallSec),
          duration: probe!.durationSec,
        }),
      );
      return;
    }
    // Free-plan gate: check fresh from the DB before queuing. Video
    // Studio is paid-only (owner, 2026-12-06; server backstop M2,
    // 2026-12-07) — a Free user gets reason 'paid_only' from the
    // server and must see "paid feature", never the old monthly-limit
    // text. Paid users and the owner skip the gate entirely.
    const check = await videoQuota.checkLimit();
    if (!check.allowed) {
      setError(
        check.reason === "paid_only"
          ? t("video.paidFeatureFull")
          : t("video.errFreeLimit", { limit: check.limit }),
      );
      return;
    }
    const dims = getExportDimensions(resolution, ratio);
    // CH-30: the 500 MB in-tab blob budget — a render that would
    // push kept videos past the budget is refused here, with the
    // numbers, instead of crashing the tab mid-render.
    const usedBytes = jobsRef.current.reduce((n, j) => n + (j.blob?.size ?? 0), 0);
    const estimateBytes = estimateRenderBytes(duration, qualityMbps);
    if (wouldExceedBudget(usedBytes, estimateBytes)) {
      setError(
        t("video.errBudgetFull", {
          needed: formatBytes(estimateBytes),
          used: formatBytes(usedBytes),
          budget: formatBytes(BLOB_BUDGET_BYTES),
        }),
      );
      return;
    }
    const n = ++jobCounterRef.current;
    // CH-26: the whole settings object, snapshotted and frozen at
    // queue time. Nothing after this point — no control change, no
    // later reference match — can change what this job renders.
    const settings = Object.freeze({
      template: style,
      duration,
      fps,
      tier: resolution,
      ratio,
      w: dims.w,
      h: dims.h,
      format,
      bitrate: qualityMbps,
      imageHash: hashString(imageDataUrl),
      sceneId: sceneRef.current ? hashString(JSON.stringify(sceneRef.current.elements ?? [])) : "",
    });
    const job: RenderJob = {
      id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
      label: t("video.jobLabel", {
        n,
        name: TEMPLATES.find((t) => t.id === style)?.name ?? style,
        duration,
        w: dims.w,
        h: dims.h,
        format: format === "mp4" ? "MP4" : format === "mov" ? "MOV" : "WebM",
      }),
      status: "queued",
      progress: 0,
      downloadUrl: "",
      error: "",
      verifying: false,
      measured: null,
      scheduler: null,
      retryCount: 0,
      settings,
      palette: [...paletteRef.current],
      scene: sceneRef.current,
      score: frameScoreFor(style),
      blob: null,
      urlRevoked: false,
      imageDataUrl,
      imageName,
    };
    setJobs((prev) => [...prev, job]);
    setError("");
  };

  /**
   * Record the user's probe choice (CH-50) and act on it. "Render
   * anyway" records the choice and queues the render in the same
   * click; the other choices switch the setting and re-probe.
   */
  const chooseProbeAction = (choice: ProbeChoice) => {
    if (!probe) return;
    const decision: ProbeDecision = {
      key: probe.key,
      choice,
      at: new Date().toISOString(),
      rating: probe.rating,
      medianDrawMs: probe.medianDrawMs,
      tier: probe.tier,
      fps: probe.fps,
    };
    recordProbeDecision(decision);
    setProbeDecision(decision);
    setError("");
    if (choice === "render-anyway") {
      void enqueueRender(probe.key);
    } else if (choice === "switch-30") {
      setFps(30);
    } else if (choice === "retry-1440p") {
      setResolution("1440p");
    } else if (choice === "retry-1080p") {
      setResolution("1080p");
    }
  };

  /** CH-52: Retry an "Incomplete" job once, with the same settings. */
  const retryJob = (job: RenderJob) => {
    if (job.retryCount >= 1) return;
    setJobs((prev) =>
      prev.map((j) =>
        j.id === job.id
          ? { ...j, status: "queued", progress: 0, error: "", measured: null, scheduler: null, verifying: false, retryCount: j.retryCount + 1 }
          : j,
      ),
    );
  };

  /** CH-52: one-click downgrade target for an "Incomplete" job —
      4K/1440p → 1080p, 1080p → 720p. Nothing lower to downgrade to
      at 720p. The ratio is preserved (CH-18): a 9:16 job downgrades
      to 720×1280, never to a landscape frame. */
  const downgradeDims = (job: RenderJob): { w: number; h: number; tier: ExportTier; label: string } | null => {
    const downTier: ExportTier | null =
      job.settings.tier === "4k" || job.settings.tier === "1440p"
        ? "1080p"
        : job.settings.tier === "1080p"
          ? "720p"
          : null;
    if (!downTier) return null;
    const dims = getExportDimensions(downTier, job.settings.ratio);
    return { w: dims.w, h: dims.h, tier: downTier, label: downTier === "720p" ? "720p" : "1080p" };
  };

  /** CH-52: queue a fresh job with the same settings at a lower tier. */
  const downgradeJob = (job: RenderJob) => {
    const d = downgradeDims(job);
    if (!d) return;
    const n = ++jobCounterRef.current;
    const next: RenderJob = {
      ...job,
      id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
      label: t("video.jobLabelRetry", { label: job.label, tier: d.label }),
      status: "queued",
      progress: 0,
      downloadUrl: "",
      error: "",
      verifying: false,
      measured: null,
      scheduler: null,
      retryCount: 0,
      settings: { ...job.settings, tier: d.tier, w: d.w, h: d.h },
      blob: null,
      urlRevoked: false,
    };
    setJobs((prev) => [...prev, next]);
  };

  /**
   * CH-30 — live-URL cap: at most 10 finished jobs hold a live
   * object URL. Older jobs lose their URL (revoked here) and show
   * "Re-download", regenerated free from the stored blob. `extra`
   * is a job not yet in `jobsRef` (the one that just finished);
   * `keepId` is the URL that must survive (just created / just
   * re-downloaded). The revoke itself happens outside the state
   * updater, never inside it.
   */
  const enforceBlobCap = (extra?: RenderJob, keepId?: string) => {
    const all = extra
      ? [...jobsRef.current.filter((j) => j.id !== extra.id), extra]
      : jobsRef.current;
    const victims = pickEvictionVictims(all, keepId);
    if (victims.length === 0) return;
    for (const id of victims) {
      const target = all.find((j) => j.id === id);
      if (target?.downloadUrl) URL.revokeObjectURL(target.downloadUrl);
    }
    const ids = new Set(victims);
    setJobs((cur) => cur.map((j) => (ids.has(j.id) ? { ...j, downloadUrl: "", urlRevoked: true } : j)));
  };

  /** CH-30 — regenerate a revoked download URL free from the stored
      blob. The cap is enforced again afterwards (the re-downloaded
      URL itself is never the victim). */
  const redownloadJob = (job: RenderJob) => {
    if (!job.blob) return;
    const url = URL.createObjectURL(job.blob);
    const updated: RenderJob = { ...job, downloadUrl: url, urlRevoked: false };
    setJobs((prev) => prev.map((j) => (j.id === job.id ? updated : j)));
    enforceBlobCap(updated, job.id);
  };

  /**
   * CH-30 — cancel a job. A rendering job aborts its scheduler
   * (runJob's catch marks it failed with the cancelled message and
   * its finally stops the recorder, stops the capture tracks and
   * clears the offscreen canvas); a queued job is dropped from the
   * queue before it starts.
   */
  const cancelJob = (jobId: string) => {
    if (cancelRef.current?.jobId === jobId) {
      cancelRef.current.controller.abort();
      try {
        if (recorderRef.current && recorderRef.current.state !== "inactive") {
          recorderRef.current.stop();
        }
      } catch {
        // Ignore — the recorder is already gone; runJob's catch
        // still marks the job cancelled.
      }
    } else {
      setJobs((prev) => prev.filter((j) => j.id !== jobId));
    }
  };

  /** Renders one queued job, then the queue moves on to the next one.
      CH-26: the job renders from its QUEUED snapshot — palette,
      scene and scorer result included — never from the live refs, so
      a control change or a later reference match cannot change a
      queued job. CH-51: the source image is drawn once to an
      offscreen working canvas (capped at the export size) and reused
      for every frame. CH-30: cancel aborts the scheduler, stops the
      recorder and releases the canvas/tracks in the finally; the
      finished blob is kept in the tab and the 10-URL cap is enforced
      on the new download URL. */
  const runJob = useCallback(
    async (job: RenderJob) => {
      const setJob = (patch: Partial<RenderJob>) =>
        setJobs((prev) => prev.map((j) => (j.id === job.id ? { ...j, ...patch } : j)));
      let controller: AbortController | null = null;
      let recorder: MediaRecorder | null = null;
      let stream: MediaStream | null = null;
      let off: HTMLCanvasElement | null = null;
      /** Encoder error captured by recorder.onerror (CH-56) — held
          in an object so the catch can read it: a plain `let`
          narrows to `never` there because its only direct assignment
          is `null` (the real assignment happens inside the onerror
          closure). The catch below surfaces it instead of the
          generic cancel message. */
      const recorderErrorBox: { current: Error | null } = { current: null };
      try {
        // Free-plan gate, re-checked before each render, so a queue
        // stops the moment the quota is exhausted mid-queue. A Free
        // user gets reason 'paid_only' (Video Studio is paid-only) —
        // show that, never the old monthly-limit text.
        const check = await videoQuota.checkLimit();
        if (!check.allowed) {
          setJob({
            status: "failed",
            error:
              check.reason === "paid_only"
                ? t("video.paidFeatureFull")
                : t("video.errMonthlyLimit", { limit: check.limit }),
          });
          return;
        }
        const s = job.settings;
        // CH-30: the 500 MB budget, re-checked at render time — the
        // queue may have grown since this job was queued.
        const usedBytes = jobsRef.current.reduce((n, j) => n + (j.blob?.size ?? 0), 0);
        if (wouldExceedBudget(usedBytes, estimateRenderBytes(s.duration, s.bitrate))) {
          setJob({
            status: "failed",
            error: t("video.errBudgetFullJob", {
              budget: formatBytes(BLOB_BUDGET_BYTES),
              used: formatBytes(usedBytes),
            }),
          });
          return;
        }
        controller = new AbortController();
        cancelRef.current = { jobId: job.id, controller };
        setJob({ status: "rendering", progress: 0 });
        // Procedural backgrounds render with no image; camera styles need one.
        const img: HTMLImageElement | null = job.imageDataUrl
          ? await new Promise<HTMLImageElement>((resolve, reject) => {
              const im = new Image();
              im.onload = () => resolve(im);
              im.onerror = () => reject(new Error(t("video.errQueuedImage")));
              im.src = job.imageDataUrl;
            })
          : null;
        if (!img && !isProceduralStyle(s.template)) {
          throw new Error(t("video.errQueuedImage"));
        }
        // CH-53: a queued job below the 30 s floor can never render —
        // the queue is the last gate before the export.
        if (s.duration < MIN_EXPORT_DURATION_SEC) {
          setJob({ status: "failed", error: t("video.errMinDuration") });
          return;
        }
        // CH-19: MOV can never be queued (the picker disables it), but
        // a job carrying it must fail honestly, never as WebM.
        if (s.format === "mov") {
          setJob({ status: "failed", error: MOV_NOT_AVAILABLE_REASON });
          return;
        }
        // CH-51: draw the source ONCE to an offscreen working canvas
        // (capped at the export size) and reuse it for every frame —
        // the full source is never re-scaled per frame.
        const source = img ? prepareSourceCanvas(img, s.w, s.h) : null;
        off = document.createElement("canvas");
        off.width = s.w;
        off.height = s.h;
        const octx = off.getContext("2d");
        const previewCanvas = canvasRef.current;
        const pctx = previewCanvas?.getContext("2d") ?? null;
        // CH-26: palette, scene and scorer result come from the
        // job's queue-time snapshot, never the live refs.
        const palette = job.palette;
        const scene = job.scene;
        const jobScore = job.score;
        // CH-56: the finchart static layer is pre-rendered ONCE per
        // render (export size) and blitted per frame — see
        // buildFinChartStaticLayer. Other templates ignore it.
        const finStatic = s.template === "finchart" ? buildFinChartStaticLayer(s.w, s.h) : null;
        // CH-56 (staged, flag OFF): the WebCodecs explicit-timestamp
        // MP4 path. Duration is exact by construction — frame i is
        // timestamped at i / fps — so a slow PC means a slow render,
        // never a wrong file. While WEBCODECS_EXPORT_ENABLED is false
        // this branch never runs and the MediaRecorder path below is
        // used. Do NOT flip the flag without Gate 2/3 approval.
        let blob: Blob | null = null;
        let schedulerStats: SchedulerStats | null = null;
        if (WEBCODECS_EXPORT_ENABLED && s.format === "mp4") {
          const wc = await exportMp4WebCodecs({
            width: s.w,
            height: s.h,
            durationSec: s.duration,
            format: "mp4",
            fps: s.fps,
            bitrateMbps: s.bitrate,
            settings: s,
            drawFrame: (wctx, t01) =>
              drawMotionFrame(wctx, source, s.w, s.h, s.template, t01, palette, scene, s.duration, undefined, undefined, jobScore, finStatic),
            onProgress: (p) => {
              setJob({ progress: p });
              // The WebCodecs encoder draws only the export canvas,
              // so the preview is repainted here at the progress
              // ticks (~4x/s), mirroring the MediaRecorder path.
              if (pctx && previewCanvas) {
                drawMotionFrame(pctx, source, previewCanvas.width, previewCanvas.height, s.template, p, palette, scene, s.duration, undefined, undefined, jobScore);
              }
            },
            signal: controller.signal,
          });
          blob = wc.blob;
          schedulerStats = wc.scheduler;
        }
        if (!blob) {
          if (!octx) throw new Error(t("video.errCannotRender"));
          if (typeof MediaRecorder === "undefined" || !off.captureStream) {
            throw new Error(t("video.errCannotRecord"));
          }
          const mime =
            s.format === "mp4"
              ? mp4Mime
              : ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"].find((m) => {
                  try {
                    return MediaRecorder.isTypeSupported(m);
                  } catch {
                    return false;
                  }
                }) || "";
          // Deterministic frame capture: captureStream(0) + requestFrame()
          // after every drawn frame, so the recorder gets exactly one
          // frame per drawn frame with real-time timestamps. With the old
          // captureStream(fps) the export measured short (a 15s render
          // came back ~12.5s, a 10s render ~7.3s): frames the encoder
          // could not keep up with never reached the file. Where
          // requestFrame is unavailable the old fps capture is kept.
          stream = off.captureStream(0);
          const captureTrack = stream.getVideoTracks()[0] as CanvasCaptureMediaStreamTrack | undefined;
          const canRequestFrame = !!captureTrack && typeof captureTrack.requestFrame === "function";
          const chunks: Blob[] = [];
          try {
            recorder = mime
              ? new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: s.bitrate * 1_000_000 })
              : new MediaRecorder(stream);
          } catch {
            throw new Error(t("video.errCannotRecord"));
          }
          recorderRef.current = recorder;
          // CH-56: fail fast on encoder errors — without this, a dead
          // recorder is silent: the scheduler keeps drawing into it and
          // the job surfaces as a truncated "Incomplete" file instead
          // of the encoder's real error. The handler records the error
          // and aborts the scheduler; the catch below shows it.
          recorder.onerror = (ev) => {
            const detail =
              (ev as { error?: { message?: string; name?: string } }).error?.message ??
              (ev as { error?: { name?: string } }).error?.name ??
              "unknown error";
            recorderErrorBox.current = new Error(t("video.errEncoderFailed", { detail }));
            controller?.abort();
          };
          // CH-46: the flush is measured, not assumed — onstop AND the
          // final dataavailable chunk, or the export fails loudly.
          const flush = createRecorderFlushTracker(recorder);
          recorder.ondataavailable = (e) => {
            if (e.data.size) {
              chunks.push(e.data);
              flush.noteChunk();
            }
          };
          recorder.start(250);
          // CH-01: the frame-index scheduler draws exactly
          // duration × fps frames — one per slot, never skipped — paced
          // to the selected fps. The old wall-clock rAF loop dropped
          // frames on slow machines and the file came back short.
          // CH-51: 4K renders run in time-chunks (chunkFrames 60 =
          // 2 s at 30 fps) with a progress yield between chunks; one
          // frame at a time, no frame-buffer accumulation.
          // CH-56: keep the scheduler stats (CH-01) so the job card can
          // show them — on a slow machine they are the difference
          // between a draw problem and an encoder problem.
          try {
            // Progress is UI only — update it at most ~4x/second so
            // React re-renders don't steal main-thread time from the
            // recorder while it is encoding.
            let lastProgress = -1;
            // CH-56: the preview canvas is redrawn only on a progress
            // tick (~4×/s), not every frame — the user watches a
            // progress bar during a render, not the preview, and the
            // per-frame preview draw was ~25% of the frame cost.
            let previewDue = true;
            schedulerStats = await runFrameScheduler(
              {
                durationSec: s.duration,
                fps: s.fps,
                mode: "classic",
                signal: controller.signal,
                chunkFrames: s.w >= 3840 || s.h >= 3840 ? 60 : 150,
                onProgress: (drawn, total) => {
                  const p = drawn / total;
                  if (p - lastProgress >= 0.25 || p >= 1) {
                    lastProgress = p;
                    previewDue = true;
                    setJob({ progress: p });
                  }
                },
              },
              (_index, t) => {
                // CH-56: fail fast if the encoder already errored —
                // drawing more frames into a dead recorder only wastes
                // the render's remaining minutes.
                if (recorderErrorBox.current) throw recorderErrorBox.current;
                drawMotionFrame(octx, source, s.w, s.h, s.template, t, palette, scene, s.duration, undefined, undefined, jobScore, finStatic);
                if (canRequestFrame) captureTrack!.requestFrame();
                if (previewDue && pctx && previewCanvas) {
                  previewDue = false;
                  drawMotionFrame(pctx, source, previewCanvas.width, previewCanvas.height, s.template, t, palette, scene, s.duration, undefined, undefined, jobScore);
                }
              },
            );
          } catch (e) {
            try {
              if (recorder.state !== "inactive") recorder.stop();
            } catch {
              // The recorder already errored — the original error stands.
            }
            try {
              await flush.waitForFlush();
            } catch {
              // The render already failed — the flush error must not mask it.
            }
            throw e;
          }
          if (controller.signal.aborted) throw new DOMException("Aborted", "AbortError");
          // Let the encoder drain its backlog before stopping: on a slow
          // machine the encoder lags behind the canvas, and stopping too
          // early drops the last second of the export. The drain waits
          // until no chunk has arrived for 1 s (cap 15 s).
          await flush.waitForDrain();
          flush.requestStop();
          await flush.waitForFlush();
          if (controller.signal.aborted) throw new DOMException("Aborted", "AbortError");
          blob = new Blob(chunks, { type: s.format === "mp4" ? "video/mp4" : "video/webm" });
        }
        if (!blob) throw new Error(t("video.errRenderFailed"));
        // CH-52 verification gate: measure the finished file BEFORE
        // the job may be marked Done and before any auto-download.
        // A failed file is "Incomplete" — never Done, never counted
        // against the monthly quota, never auto-downloaded.
        setJob({ progress: 1, verifying: true });
        const verification = await verifyExportedVideo(blob, {
          durationSec: s.duration,
          fps: s.fps,
          width: s.w,
          height: s.h,
          format: s.format,
        });
        setJob({ measured: verification, verifying: false, scheduler: schedulerStats });
        if (controller.signal.aborted) throw new DOMException("Aborted", "AbortError");
        if (!verification.passed) {
          setJob({
            status: "incomplete",
            error: t("video.errVerificationFailed", { failures: verification.failures.join(" ") }),
          });
          return;
        }
        const url = URL.createObjectURL(blob);
        const doneJob: RenderJob = {
          ...job,
          status: "done",
          progress: 1,
          downloadUrl: url,
          blob,
          urlRevoked: false,
        };
        setJob({ status: "done", progress: 1, downloadUrl: url, blob, urlRevoked: false });
        // CH-30: enforce the 10-URL cap on the new URL (the new URL
        // itself is never the victim).
        enforceBlobCap(doneJob, job.id);
        // Count this render exactly once, right after it succeeded —
        // only Free users are counted (paid/owner are unlimited and
        // recordOne() no-ops for them). A failed count never fails
        // the result. CH-44 re-check: recordOne() runs only here,
        // after verification passed, so a failed-then-retried job is
        // counted once — the failed attempt costs nothing.
        await videoQuota.recordOne();
        // The video downloads directly as soon as its render finishes.
        const a = document.createElement("a");
        a.href = url;
        a.download = s.format === "mp4" ? "team-it-motion-video.mp4" : "team-it-motion-video.webm";
        a.click();
      } catch (e) {
        const aborted =
          controller?.signal.aborted || (e instanceof DOMException && e.name === "AbortError");
        setJob({
          status: "failed",
          // CH-56: an encoder error surfaces as itself, never as the
          // generic "cancelled" message — the abort above was the
          // mechanism that stopped the scheduler, not a user cancel.
          error: recorderErrorBox.current
            ? recorderErrorBox.current.message
            : aborted
              ? t("video.errRenderCancelled")
              : e instanceof Error
                ? e.message
                : t("video.errRenderFailed"),
        });
      } finally {
        // CH-30: cancel releases everything — stop the recorder, stop
        // the capture tracks, and clear the offscreen canvas so its
        // backing store is freed. Guards make this safe on the
        // success path too (recorder already inactive there).
        try {
          if (recorder && recorder.state !== "inactive") recorder.stop();
        } catch {
          // Ignore — the recorder is already gone.
        }
        try {
          stream?.getTracks().forEach((t) => t.stop());
        } catch {
          // Ignore — teardown only.
        }
        try {
          if (off) off.width = 0;
        } catch {
          // Ignore — teardown only.
        }
        if (recorderRef.current === recorder) recorderRef.current = null;
        if (cancelRef.current?.jobId === job.id) cancelRef.current = null;
        activeJobRef.current = null;
      }
    },
    [mp4Mime]
  );

  // Sequential queue: whenever nothing is rendering, start the next queued job.
  useEffect(() => {
    if (activeJobRef.current) return;
    const next = jobs.find((j) => j.status === "queued");
    if (!next) return;
    activeJobRef.current = next.id;
    void runJob(next);
  }, [jobs, runJob]);


  const visibleTemplates = TEMPLATES.filter((tpl) => {
    const q = search.trim().toLowerCase();
    return !q || tpl.name.toLowerCase().includes(q) || t(tpl.descKey).toLowerCase().includes(q);
  });
  const activeKey = gemini.keys.find((k) => k.id === gemini.activeId);
  const selectedTemplate = TEMPLATES.find((t) => t.id === style);

  const chip = (isActive: boolean) =>
    `rounded-lg border px-3 py-1.5 text-xs font-semibold ${
      isActive ? "border-cyan bg-cyan text-white" : "border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700"
    }`;
  const bigBtn = (isActive: boolean) =>
    `rounded-lg border px-4 py-2 text-sm font-semibold ${
      isActive ? "border-cyan bg-cyan text-white" : "border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700"
    }`;

  return (
    <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate text-slate-100 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 px-4 py-3 sm:px-6">
        <div>
          <p className="text-sm font-bold text-white">{t("video.toolbarTitle")}</p>
          <p className="mt-0.5 text-xs text-slate-400">{t("video.toolbarSubtitle")}</p>
        </div>
        <span
          className={`rounded-full px-3 py-1 text-xs font-semibold ${
            isRendering ? "bg-cyan/20 text-cyan" : "bg-slate-800 text-slate-300"
          }`}
        >
          {isRendering ? t("video.statusRendering") : t("video.statusStandby")}
        </span>
      </div>

      {/* Mode switch: Classic Studio vs Image-to-Motion (owner, 2026-12-06).
          The new mode lives INSIDE Video Studio — same page, same paid-only
          gate — it is not a separate tool or menu entry. */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-800 bg-slate px-4 py-2 sm:px-6" role="tablist" aria-label={t("video.modeLabel")}>
        <button
          type="button"
          role="tab"
          aria-selected={studioMode === "classic"}
          onClick={() => setStudioMode("classic")}
          className={`rounded-lg px-4 py-2 text-sm font-semibold ${
            studioMode === "classic" ? "bg-cyan text-white" : "border border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700"
          }`}
        >
          {t("video.modeClassic")}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={studioMode === "image-to-motion"}
          onClick={() => setStudioMode("image-to-motion")}
          className={`rounded-lg px-4 py-2 text-sm font-semibold ${
            studioMode === "image-to-motion" ? "bg-emerald-500 text-white" : "border border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700"
          }`}
        >
          {t("video.modeImageToMotion")}{" "}<span className="ml-1 rounded-full bg-white/20 px-2 py-0.5 text-[10px]">{t("video.modeNewBadge")}</span>
        </button>
        <span className="text-xs text-slate-400">
          {studioMode === "image-to-motion" ? t("video.modeItmDesc") : t("video.modeClassicDesc")}
        </span>
      </div>

      {studioMode === "image-to-motion" ? (
        <ImageToMotionStudio />
      ) : (
      <PanelWorkspace
        id="video-studio"
        tone="dark"
        columns="lg:grid-cols-[360px_minmax(0,1fr)]"
        titles={["Upload, Keys & Templates", "Live Preview & Export"]}
        hideHeaderFor={["Upload, Keys & Templates", "Live Preview & Export"]}
      >
        {/* ---------- LEFT: upload, key pool, templates ---------- */}
        <div>
          <p className="text-sm font-semibold text-white">{t("video.uploadFiles")}</p>
          <div
            role="button"
            tabIndex={0}
            onClick={() => document.getElementById("vs-file-input")?.click()}
            onKeyDown={(e) => {
              if (e.key === "Enter") document.getElementById("vs-file-input")?.click();
            }}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const f = e.dataTransfer.files?.[0];
              if (f) loadFile(f);
            }}
            onPaste={onPaste}
            className="mt-2 cursor-pointer rounded-xl border border-dashed border-slate-600 bg-slate px-4 py-8 text-center hover:border-cyan"
          >
            <p className="text-sm font-semibold text-slate-200">{t("video.dropHint")}</p>
            <p className="mt-1 text-xs text-slate-500">{t("video.dropSupport")}</p>
            <input
              id="vs-file-input"
              type="file"
              accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) loadFile(f);
                e.target.value = "";
              }}
            />
          </div>
          {hasImage && (
            <p className="mt-2 text-xs text-slate-400">
              {t("video.loaded", { name: imageName })}
              {sourceSize ? ` (${sourceSize.w} × ${sourceSize.h})` : ""}
            </p>
          )}
          {videoRefName && !hasImage && (
            <p className="mt-2 text-xs text-slate-400">{t("video.refVideo", { name: videoRefName })}</p>
          )}
          {/* CH-25 — sampler note: dark-source brightening / identical
              frames from the last video reference sample. */}
          {samplerNote && (
            <p className="mt-2 text-xs font-medium text-amber-200">{samplerNote}</p>
          )}

          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={pasteFromClipboard}
              className="flex-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm font-semibold text-slate-200 hover:bg-slate-700"
            >
              {t("video.pasteImage")}
            </button>
            <button
              type="button"
              onClick={useRandomImage}
              className="flex-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm font-semibold text-slate-200 hover:bg-slate-700"
            >
              {t("video.randomImage")}
            </button>
          </div>

          {/* Reference match — what Gemini saw in the uploaded image */}
          {(hasImage || videoRefName) && (
            <div className="mt-4 rounded-xl border border-slate-800 bg-slate p-3">
              {matching ? (
                <>
                  <p className="text-sm font-semibold text-slate-200">{t("video.matchingTitle")}</p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-400">{t("video.matchingHint")}</p>
                </>
              ) : referenceLook ? (
                <>
                  <p className="text-sm font-semibold text-slate-200">{t("video.matchTitle")}</p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-300">
                    {t("video.refLooksLike")}{" "}
                    {referenceLook.subject === "other"
                      ? t("video.refSubjectPhoto")
                      : referenceLook.subject === "festive"
                        ? t("video.refSubjectFestive")
                        : t("video.refSubjectGeneric", {
                            subject: referenceLook.subject.replace("-", " "),
                          })}{" "}
                    — {referenceLook.summary}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-400">
                    {t("video.refUsing", {
                      name: TEMPLATES.find((t) => t.id === style)?.name ?? style,
                      duration,
                    })}
                    {referenceLook.palette.length > 0 && style === "finchart" ? t("video.refBarColours") : ""}
                    {style === "reference" && referenceLook.elements
                      ? t("video.refElements", { count: referenceLook.elements })
                      : ""}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-500">{t("video.refGeminiNote")}</p>
                  {/* CH-24 — auto-analysis notice + revert: what the
                      match picked and why, with Keep / revert. A
                      failed or timed-out match never shows this —
                      matchNote carries the honest failure instead,
                      and `matching` always clears (no endless
                      spinner). */}
                  {autoNotice && (
                    <div className="mt-2 rounded-lg border border-cyan-800 bg-cyan-950/40 px-3 py-2">
                      <p className="text-xs leading-relaxed text-cyan-100">
                        {t("video.autoNotice", {
                          name: TEMPLATES.find((t) => t.id === autoNotice.template)?.name ?? autoNotice.template,
                          reason: autoNotice.reason,
                        })}
                        {autoNotice.durationNote}
                      </p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => setAutoNotice(null)}
                          className="rounded-lg bg-cyan px-3 py-1 text-xs font-semibold text-white hover:bg-cyan-dark"
                        >
                          {t("video.keep")}
                        </button>
                        <button
                          type="button"
                          onClick={revertAutoMatch}
                          className="rounded-lg border border-slate-600 bg-slate-900 px-3 py-1 text-xs font-semibold text-slate-200 hover:bg-slate-800"
                        >
                          {t("video.usePreviousTemplate")}
                        </button>
                      </div>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={clearReferenceLook}
                    className="mt-2 rounded-lg border border-slate-700 px-3 py-1 text-xs font-semibold text-slate-300 hover:bg-slate-700"
                  >
                    {t("video.clearMatch")}
                  </button>
                </>
              ) : (
                <p className="text-xs leading-relaxed text-slate-400">
                  {matchNote || t("video.matchDefault")}
                </p>
              )}
            </div>
          )}

          {/* Gemini Key Pool — shared with the Metadata page */}
          <div className="mt-4 rounded-xl border border-slate-800 bg-slate p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold text-slate-200">
                {t("video.keyPoolTitle")} ({gemini.keys.length}{" "}
                {gemini.keys.length === 1 ? t("video.keySingular") : t("video.keysPlural")})
                {activeKey ? (
                  <span className="ml-2 font-normal text-slate-400">
                    {t("video.keyActive", { key: maskKey(activeKey.key) })}
                  </span>
                ) : null}
              </p>
              <button
                type="button"
                onClick={() => setKeyOpen(true)}
                className={
                  gemini.keySaved
                    ? "rounded-full border border-emerald-400/50 bg-emerald-400/10 px-3 py-1 text-xs font-semibold text-emerald-300"
                    : "rounded-full border border-slate-700 px-3 py-1 text-xs font-semibold text-slate-400 hover:bg-slate-800"
                }
              >
                {gemini.keySaved ? t("video.geminiReady") : t("video.setGeminiKey")}
              </button>
            </div>
            <p className="mt-1 text-xs text-slate-500">{t("video.keyPoolNote")}</p>
          </div>
          <GeminiKeyModal gemini={gemini} mistral={mistral} provider={provider} onProviderChange={setProvider} open={keyOpen} onClose={() => setKeyOpen(false)} />

          {/* AI Motion Suggestion */}
          <div className="mt-4 rounded-xl border border-slate-800 bg-slate p-3">
            <button
              type="button"
              onClick={suggestMotion}
              disabled={!hasImage || suggesting || isRendering}
              className="w-full rounded-lg bg-cyan px-4 py-2 text-sm font-semibold text-white hover:bg-cyan-dark disabled:opacity-50"
            >
              {suggesting ? t("video.suggesting") : t("video.suggestButton")}
            </button>
            <p className="mt-2 text-xs leading-relaxed text-slate-500">{t("video.suggestNote")}</p>
            {suggestion && <p className="mt-2 rounded-lg bg-slate px-3 py-2 text-xs leading-relaxed text-slate-300">{suggestion}</p>}
          </div>

          {/* Animation Templates */}
          <div className="mt-6">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-white">{t("video.templatesTitle")}</p>
              <span className="rounded-full bg-slate-800 px-2 py-0.5 text-xs text-slate-300">{TEMPLATES.length}</span>
            </div>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("video.searchPlaceholder")}
              aria-label={t("video.searchLabel")}
              className="mt-2 w-full rounded-lg border border-slate-700 bg-slate px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500"
            />
            <div className="mt-2 flex gap-2">
              {(["all", "canvas", "presets"] as Filter[]).map((f) => (
                <button key={f} type="button" onClick={() => setFilter(f)} aria-pressed={filter === f} className={chip(filter === f)}>
                  {f === "all" ? t("video.filterAll") : f === "canvas" ? t("video.filterCanvas") : t("video.filterPresets")}
                </button>
              ))}
              <button
                type="button"
                onClick={randomTemplate}
                className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:bg-slate-700"
              >
                {t("video.random")}
              </button>
              <button
                type="button"
                onClick={regenerateTemplate}
                className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:bg-slate-700"
              >
                {t("video.anotherVersion")}
              </button>
            </div>
            {randomNote && <p className="mt-2 text-xs leading-relaxed text-slate-400">{randomNote}</p>}

            {filter !== "presets" && (
              <div className="mt-3 grid grid-cols-2 gap-2">
                {visibleTemplates.map((tpl) => {
                  // CH-22: "photo not used" badge on the photo-discarding
                  // templates while a photo is loaded — picking one asks
                  // for a one-line confirm (pickTemplate).
                  const ts = scoreTemplate(tpl.id, scoreInput);
                  const discardsPhoto = hasImage && !ts.photoUsed;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => pickTemplate(tpl.id)}
                      aria-pressed={style === tpl.id}
                      className={`rounded-xl border p-3 text-left ${
                        style === tpl.id ? "border-cyan bg-cyan/10" : "border-slate-800 bg-slate hover:border-slate-600"
                      }`}
                    >
                      <p className="text-sm font-semibold text-white">{tpl.name}</p>
                      <p className="mt-1 text-xs leading-relaxed text-slate-400">{t(tpl.descKey)}</p>
                      <span className="mt-2 inline-block rounded-full bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-slate-300">
                        {t("video.canvasBadge")}
                      </span>
                      {discardsPhoto && (
                        <span className="ml-1 mt-2 inline-block rounded-full bg-amber-400/20 px-2 py-0.5 text-[10px] font-semibold text-amber-200">
                          {t("video.photoNotUsed")}
                        </span>
                      )}
                    </button>
                  );
                })}
                {visibleTemplates.length === 0 && (
                  <p className="col-span-2 text-xs text-slate-500">{t("video.noTemplateMatch", { search })}</p>
                )}
              </div>
            )}

            {filter !== "canvas" && (
              <div className="mt-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">{t("video.presetsTitle")}</p>
                <div className="mt-2 flex gap-2">
                  <input
                    type="text"
                    value={presetName}
                    onChange={(e) => setPresetName(e.target.value)}
                    placeholder={t("video.presetPlaceholder")}
                    aria-label={t("video.presetNameLabel")}
                    className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500"
                  />
                  <button
                    type="button"
                    onClick={savePreset}
                    className="shrink-0 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm font-semibold text-slate-200 hover:bg-slate-700"
                  >
                    {t("video.savePreset")}
                  </button>
                </div>
                {presets.length === 0 ? (
                  <p className="mt-2 text-xs text-slate-500">{t("video.noPresets")}</p>
                ) : (
                  <ul className="mt-2 space-y-2">
                    {presets.map((p) => (
                      <li key={p.id} className="flex items-center gap-2 rounded-lg border border-slate-800 bg-slate px-3 py-2">
                        <button type="button" onClick={() => applyPreset(p)} className="min-w-0 flex-1 text-left">
                          <span className="block truncate text-sm font-semibold text-slate-100">{p.name}</span>
                          <span className="block text-xs text-slate-500">
                            {TEMPLATES.find((t) => t.id === p.style)?.name ?? p.style} • {p.duration}s • {p.fps} FPS •{" "}
                            {p.resolution === "4k" ? "4K UHD" : p.resolution}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => persistPresets(presets.filter((x) => x.id !== p.id))}
                          aria-label={t("video.deletePresetLabel", { name: p.name })}
                          className="rounded-lg border border-slate-700 px-2 py-1 text-xs text-slate-400 hover:border-red-400/60 hover:text-red-300"
                        >
                          {t("video.delete")}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                {presetMsg && <p className="mt-2 text-xs font-medium text-emerald-300">{presetMsg}</p>}
              </div>
            )}
          </div>
        </div>

        {/* ---------- RIGHT: live preview + export ---------- */}
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm font-semibold text-white">
              <span className="mr-1 inline-block h-2 w-2 rounded-full bg-emerald-400" />
              {t("video.livePreview")}
            </p>
            <span className="rounded-full bg-cyan/20 px-2 py-0.5 text-xs font-semibold text-cyan">{t("video.loopChip", { duration })}</span>
            {selectedTemplate && <span className="rounded-full bg-slate-800 px-2 py-0.5 text-xs text-slate-300">{selectedTemplate.name}</span>}
            <div className="ml-auto flex items-center gap-1 rounded-lg border border-slate-700 bg-slate p-1" aria-label={t("video.frameRatioLabel")}>
              <span className="px-2 text-xs font-semibold text-slate-400">{t("video.frameLabel")}</span>
              {(["16:9", "9:16", "1:1", "4:5"] as Ratio[]).map((r) => (
                <button key={r} type="button" onClick={() => setRatio(r)} aria-pressed={ratio === r} className={chip(ratio === r)}>
                  {r}
                </button>
              ))}
            </div>
          </div>

          <div className="relative mt-3 overflow-hidden rounded-xl border border-slate-800 bg-black">
            <canvas
              ref={canvasRef}
              width={previewDims.w}
              height={previewDims.h}
              className="mx-auto block h-auto max-h-[520px] w-auto max-w-full"
              style={{ transform: `scale(${previewZoom / 100})`, transformOrigin: "center top" }}
              aria-label={t("video.previewAria")}
            />
            {/* CH-28 — no-image guard: a camera style with no photo
                shows the guard message over the preview instead of a
                black canvas. */}
            {!hasImage && !isProceduralStyle(style) && (
              <div
                data-testid="no-image-guard"
                className="absolute inset-0 flex items-center justify-center bg-black/60 px-6 text-center"
              >
                <p className="text-sm font-semibold text-slate-100">{t("video.noImage")}</p>
              </div>
            )}
          </div>
          {!hasImage && isProceduralStyle(style) && (
            <p className="mt-2 text-sm text-slate-400">{t("video.noPhotoProcedural")}</p>
          )}

          <div className="mt-3 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => (playing ? stopLoop() : playLoop())}
              disabled={(!hasImage && !isProceduralStyle(style)) || isRendering}
              className="rounded-lg bg-navy px-5 py-2.5 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50"
            >
              {playing ? t("video.pausePreview") : t("video.playPreview")}
            </button>
            <div className="min-w-0 flex-1">
              <div className="h-2 overflow-hidden rounded-full bg-slate-800" aria-hidden="true">
                <div className="h-full bg-cyan" style={{ width: `${Math.round(progress * 100)}%` }} />
              </div>
              <p className="mt-1 text-xs text-slate-400">
                {t("video.previewProgress", { played: (progress * duration).toFixed(1), total: duration })}
              </p>
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-400">
              {t("video.previewZoom")}
              <input
                type="range"
                min={50}
                max={150}
                step={5}
                value={previewZoom}
                onChange={(e) => setPreviewZoom(Number(e.target.value))}
                aria-label={t("video.previewZoom")}
                className="w-24 accent-cyan"
              />
              {previewZoom}%
            </label>
          </div>

          {/* Export to Video */}
          <div className="mt-6 rounded-xl border border-slate-800 bg-slate p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-bold text-white">{t("video.exportTitle")}</p>
              <span className="rounded-full bg-slate-800 px-2 py-0.5 text-xs text-slate-300">
                {format === "mp4" ? "MP4" : format === "mov" ? "MOV" : "WebM"} • {exportDims.w} × {exportDims.h} • {fps} FPS • {duration}s
              </span>
            </div>

            <div className="mt-4 grid gap-5 sm:grid-cols-2">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                  {t("video.durationLabel")}{" "}
                  <span className="ml-1 normal-case text-rose-300">{t("video.minDuration")}</span>
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {DURATIONS.map((d) => (
                    <button key={d} type="button" onClick={() => { setDuration(d); setDurationError(""); }} aria-pressed={duration === d} className={bigBtn(duration === d)}>
                      {d}s
                    </button>
                  ))}
                </div>
                <label className="mt-2 flex items-center gap-2 text-xs text-slate-400">
                  {t("video.customLabel")}
                  <input
                    type="number"
                    min={30}
                    max={120}
                    value={duration}
                    onChange={(e) => {
                      const v = parseInt(e.target.value, 10);
                      if (!Number.isNaN(v)) requestDuration(v);
                    }}
                    aria-label={t("video.customDurationAria")}
                    className="w-20 rounded-lg border border-slate-700 bg-slate px-2 py-1 text-sm text-slate-100"
                  />
                  {t("video.customSeconds")}
                </label>
                {durationError && <p className="mt-1 text-xs font-medium text-red-300">{durationError}</p>}
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">{t("video.resolutionLabel")}</p>
                <select
                  value={resolution}
                  onChange={(e) => setResolution(e.target.value as Resolution)}
                  aria-label={t("video.resolutionAria")}
                  className="mt-2 w-full rounded-lg border border-slate-700 bg-slate px-3 py-2 text-sm text-slate-100"
                >
                  {RESOLUTIONS.map((r) => (
                    <option key={r.id} value={r.id} disabled={r.id === "4k" && !can4k}>
                      {r.label}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-xs text-slate-500">
                  {t("video.outputLine", { w: exportDims.w, h: exportDims.h, ratio })}
                  {!can4k && hasImage && sourceSize
                    ? t("video.fourKNeedsSource", { w: sourceSize.w, h: sourceSize.h })
                    : ""}
                  {!can4k && !hasImage && !isProceduralStyle(style) ? t("video.fourKUnlocks") : ""}
                </p>
                {resolution === "4k" && (
                  <p className="mt-1 text-xs text-slate-400">
                    {probeBusy
                      ? t("video.measuring4k")
                      : probe && probe.key === probeKey
                        ? probe.summary
                        : t("video.probe4kIdle")}
                  </p>
                )}
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">{t("video.framerateLabel")}</p>
                <div className="mt-2 flex gap-2">
                  {([30, 60] as const).map((f) => (
                    <button key={f} type="button" onClick={() => setFps(f)} aria-pressed={fps === f} className={bigBtn(fps === f)}>
                      {f} FPS
                    </button>
                  ))}
                </div>
                {fps === 60 && (
                  <p className="mt-1 text-xs text-slate-400">
                    {probeBusy
                      ? t("video.measuring60")
                      : probe && probe.key === probeKey
                        ? probe.summary
                        : t("video.probe60Idle")}
                  </p>
                )}
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">{t("video.formatLabel")}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={!movAvailability.available}
                    title={movAvailability.available ? t("video.movTitle") : movAvailability.reason}
                    onClick={() => {
                      formatTouchedRef.current = true;
                      setFormat("mov");
                    }}
                    aria-pressed={format === "mov"}
                    className={`${bigBtn(format === "mov")} disabled:cursor-not-allowed disabled:opacity-40`}
                  >
                    MOV (QT){!movAvailability.available ? t("video.notYetAvailable") : ""}
                  </button>
                  <button
                    type="button"
                    disabled={!mp4Supported}
                    title={mp4Supported ? undefined : t("video.mp4Unavailable")}
                    onClick={() => {
                      formatTouchedRef.current = true;
                      setFormat("mp4");
                    }}
                    aria-pressed={format === "mp4"}
                    className={`${bigBtn(format === "mp4")} disabled:cursor-not-allowed disabled:opacity-40`}
                  >
                    MP4 (H.264)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      formatTouchedRef.current = true;
                      setFormat("webm");
                    }}
                    aria-pressed={format === "webm"}
                    className={bigBtn(format === "webm")}
                  >
                    WebM (VP9)
                  </button>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  {t("video.formatNote")}
                  {!movAvailability.available && movAvailability.reason ? ` MOV: ${movAvailability.reason}` : ""}
                </p>
              </div>
            </div>

            <div className="mt-5">
              <label className="flex items-center justify-between gap-3 text-xs font-semibold uppercase tracking-wide text-slate-400">
                {t("video.qualityLabel", { bitrate: qualityMbps })}
              </label>
              <input
                type="range"
                min={2}
                max={20}
                step={1}
                value={qualityMbps}
                onChange={(e) => setQualityMbps(Number(e.target.value))}
                aria-label={t("video.qualityAria")}
                className="mt-2 w-full accent-cyan"
              />
              <p className="text-xs text-slate-500">{t("video.qualityNote")}</p>
            </div>

            {error && <p className="mt-4 rounded-md bg-red-500/10 px-3 py-2 text-sm font-medium text-red-300">{error}</p>}

            {/* CH-50 probe warning: measured numbers + the user's
                choice. Never auto-downgrades, never silently forces
                30 FPS — the render waits for one of these buttons. */}
            {probeWarns && !decidedAnyway && probe && (
              <div className="mt-4 rounded-xl border border-amber-400/60 bg-amber-400/10 p-4">
                <p className="text-sm font-bold text-amber-200">
                  {resolution === "4k"
                    ? t("video.probeWarnTitle4k", { fps: probe.fps })
                    : t("video.probeWarnTitle", { fps: probe.fps })}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-amber-100/90">{probe.summary}</p>
                <p className="mt-1 text-xs leading-relaxed text-amber-100/90">
                  {t("video.probeWarnDetail", {
                    median: probe.medianDrawMs.toFixed(1),
                    slot: probe.slotMs.toFixed(1),
                    wall: Math.round(probe.estimatedWallSec),
                    duration: probe.durationSec,
                  })}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => chooseProbeAction("render-anyway")}
                    className="rounded-lg bg-amber-400 px-4 py-2 text-xs font-bold text-amber-950 hover:bg-amber-300"
                  >
                    {t("video.renderAnyway")}
                  </button>
                  {fps === 60 && (
                    <button
                      type="button"
                      onClick={() => chooseProbeAction("switch-30")}
                      className="rounded-lg border border-amber-400/60 bg-slate-900 px-4 py-2 text-xs font-semibold text-amber-100 hover:bg-slate-800"
                    >
                      {t("video.switch30")}
                    </button>
                  )}
                  {resolution === "4k" && (
                    <button
                      type="button"
                      onClick={() => chooseProbeAction("retry-1440p")}
                      className="rounded-lg border border-amber-400/60 bg-slate-900 px-4 py-2 text-xs font-semibold text-amber-100 hover:bg-slate-800"
                    >
                      {t("video.retry1440")}
                    </button>
                  )}
                  {(resolution === "4k" || resolution === "1440p") && (
                    <button
                      type="button"
                      onClick={() => chooseProbeAction("retry-1080p")}
                      className="rounded-lg border border-amber-400/60 bg-slate-900 px-4 py-2 text-xs font-semibold text-amber-100 hover:bg-slate-800"
                    >
                      {t("video.retry1080")}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void runProbe()}
                    disabled={probeBusy}
                    className="rounded-lg border border-slate-600 bg-slate-900 px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800 disabled:opacity-50"
                  >
                    {probeBusy ? t("video.measuring") : t("video.rerunProbe")}
                  </button>
                </div>
                <p className="mt-2 text-[11px] text-amber-100/60">{t("video.probeChoiceNote")}</p>
              </div>
            )}
            {decidedAnyway && probe && probeApplies && (
              <p className="mt-4 rounded-md bg-slate-800 px-3 py-2 text-xs text-slate-300">
                {t("video.probeDecided", {
                  rating:
                    probe.rating === "not-sustainable" ? t("video.ratingNotSustainable") : t("video.ratingSlow"),
                  median: probe.medianDrawMs.toFixed(1),
                  wall: Math.round(probe.estimatedWallSec),
                })}
              </p>
            )}

            <button
              type="button"
              onClick={() => void enqueueRender()}
              disabled={!hasImage && !isProceduralStyle(style)}
              className="mt-5 w-full rounded-xl bg-cyan px-5 py-4 text-base font-bold text-white hover:bg-cyan-dark disabled:opacity-50"
            >
              {t("video.startRender")}
            </button>
            <p className="mt-2 text-xs text-slate-500">{t("video.renderNote")}</p>
            {/* Free-plan video usage — Video Studio is paid-only, so a
                Free user sees the paid notice, never a monthly count. */}
            {videoQuota.isFree && (
              <p className="mt-2 text-xs text-slate-400">
                {t("video.paidFeaturePrefix")}{" "}
                <Link href="/pricing" className="font-semibold text-cyan hover:underline">
                  {t("video.paidFeatureLink")}
                </Link>
              </p>
            )}

            {/* Render Queue System (Sequential) */}
            <div className="mt-5 rounded-xl border border-slate-800 bg-slate p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold uppercase tracking-wide text-slate-300">{t("video.queueTitle")}</p>
                <span className="rounded-full bg-slate-800 px-2 py-0.5 text-xs text-slate-300">
                  {t("video.queueActive", { active: activeCount })}
                  {queuedCount > 0 ? t("video.queueQueued", { queued: queuedCount }) : ""}
                </span>
              </div>
              {/* CH-30 — in-tab video budget: videos kept in this tab
                  (their blobs) against the 500 MB budget. */}
              <p data-testid="blob-budget" className="mt-2 text-xs text-slate-400">
                {t("video.blobBudget", {
                  count: jobs.filter((j) => j.blob).length,
                  used: formatBytes(jobs.reduce((n, j) => n + (j.blob?.size ?? 0), 0)),
                  budget: formatBytes(BLOB_BUDGET_BYTES),
                  max: MAX_LIVE_OBJECT_URLS,
                })}
              </p>
              {jobs.length === 0 ? (
                <p className="mt-2 text-xs text-slate-500">{t("video.queueEmpty")}</p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {jobs.map((job) => (
                    <li key={job.id} data-testid="job-card" className="rounded-lg border border-slate-800 bg-slate px-3 py-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span data-testid="job-label" className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-100">{job.label}</span>
                        <span
                          className={`shrink-0 text-xs font-semibold ${
                            job.status === "done"
                              ? "text-emerald-300"
                              : job.status === "failed"
                                ? "text-red-300"
                                : job.status === "incomplete"
                                  ? "text-amber-300"
                                  : job.status === "rendering"
                                    ? "text-cyan"
                                    : "text-slate-400"
                          }`}
                        >
                          {job.verifying
                            ? t("video.measuring")
                            : job.status === "rendering"
                              ? t("video.jobRendering", { pct: Math.round(job.progress * 100) })
                              : job.status === "done"
                                ? t("video.jobDone")
                                : job.status === "failed"
                                  ? t("video.jobFailed")
                                  : job.status === "incomplete"
                                    ? t("video.jobIncomplete")
                                    : t("video.jobQueued")}
                        </span>
                      </div>
                      {job.status === "rendering" && (
                        <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-800" aria-hidden="true">
                          <div className="h-full bg-cyan" style={{ width: `${Math.round(job.progress * 100)}%` }} />
                        </div>
                      )}
                      {/* CH-26 — the job card shows its snapshotted
                          settings: what this job renders, fixed at
                          queue time, whatever the controls say now. */}
                      <p data-testid="job-settings" className="mt-1 text-xs text-slate-400">
                        {t("video.jobSettings", {
                          template:
                            TEMPLATES.find((t) => t.id === job.settings.template)?.name ?? job.settings.template,
                          duration: job.settings.duration,
                          fps: job.settings.fps,
                          tier: job.settings.tier,
                          ratio: job.settings.ratio,
                          format: job.settings.format.toUpperCase(),
                          bitrate: job.settings.bitrate,
                          w: job.settings.w,
                          h: job.settings.h,
                        })}
                      </p>
                      {/* CH-30 — cancel a rendering or queued job. */}
                      {(job.status === "rendering" || job.status === "queued") && (
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            data-testid="job-cancel"
                            onClick={() => cancelJob(job.id)}
                            className="rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-700"
                          >
                            {t("video.cancelRender")}
                          </button>
                        </div>
                      )}
                      {job.error && <p className="mt-1 text-xs font-medium text-red-300">{job.error}</p>}
                      {job.verifying && (
                        <p className="mt-1 text-xs text-cyan">{t("video.verifyingFile")}</p>
                      )}
                      {/* CH-29: measured values from verification — never
                          the selected settings stated as fact. */}
                      {job.measured && (
                        <p className="mt-1 text-xs text-slate-400">
                          {t("video.measuredDuration", {
                            duration:
                              job.measured.durationSec !== null ? job.measured.durationSec.toFixed(2) : "—",
                            expected: job.measured.expectedDurationSec,
                          })}{" "}
                          •{" "}
                          {job.measured.fpsMeasured !== null
                            ? t("video.measuredFps", {
                                fps: job.measured.fpsMeasured.toFixed(1),
                                selected: job.settings.fps,
                              })
                            : t("video.measuredFpsMissing", { selected: job.settings.fps })}{" "}
                          •{" "}
                          {t("video.measuredFrames", {
                            got: job.measured.framesEstimated ?? "—",
                            expected: job.measured.framesExpected,
                            diff:
                              job.measured.framesEstimated !== null
                                ? ` (${job.measured.framesEstimated - job.measured.framesExpected >= 0 ? "+" : ""}${job.measured.framesEstimated - job.measured.framesExpected})`
                                : "",
                          })}{" "}
                          • {job.measured.width ?? "—"}×{job.measured.height ?? "—"}
                          {job.measured.container !== "unknown" ? ` • ${job.measured.container.toUpperCase()} / ${job.measured.codec}` : ""}
                        </p>
                      )}
                      {/* CH-56: scheduler stats — draw cost and wall-clock
                          for the finished render, so a slow-machine
                          failure can be read off the card. */}
                      {job.scheduler && (
                        <p className="mt-1 text-xs text-slate-400">
                          {t("video.schedulerStats", {
                            median: job.scheduler.medianDrawMs.toFixed(1),
                            max: job.scheduler.maxDrawMs.toFixed(1),
                            wall: (job.scheduler.wallClockMs / 1000).toFixed(1),
                            slow: job.scheduler.slowFrames,
                            total: job.scheduler.totalFrames,
                          })}
                        </p>
                      )}
                      {job.status === "incomplete" && (
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={job.retryCount >= 1}
                            onClick={() => retryJob(job)}
                            className="rounded-lg bg-cyan px-4 py-2 text-xs font-semibold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            {job.retryCount >= 1 ? t("video.retryUsed") : t("video.retry")}
                          </button>
                          {downgradeDims(job) && (
                            <button
                              type="button"
                              onClick={() => downgradeJob(job)}
                              className="rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-700"
                            >
                              {t("video.retryAt", { tier: downgradeDims(job)!.label })}
                            </button>
                          )}
                        </div>
                      )}
                      {job.status === "done" && job.downloadUrl && (
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          <a
                            href={job.downloadUrl}
                            download={job.settings.format === "mp4" ? "team-it-motion-video.mp4" : "team-it-motion-video.webm"}
                            className="inline-block rounded-lg bg-cyan px-4 py-2 text-xs font-semibold text-white hover:opacity-90"
                          >
                            {t("video.downloadVideo", { ext: job.settings.format === "mp4" ? ".mp4" : ".webm" })}
                          </a>
                          <button
                            type="button"
                            onClick={() => {
                              if (job.downloadUrl) URL.revokeObjectURL(job.downloadUrl);
                              setJobs((prev) => prev.filter((j) => j.id !== job.id));
                            }}
                            className="rounded-lg border border-red-900/60 bg-red-950/60 px-4 py-2 text-xs font-semibold text-red-300 hover:bg-red-900/60"
                          >
                            {t("video.delete")}
                          </button>
                        </div>
                      )}
                      {job.status === "done" && job.urlRevoked && job.blob && (
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            data-testid="job-redownload"
                            onClick={() => redownloadJob(job)}
                            className="rounded-lg bg-cyan px-4 py-2 text-xs font-semibold text-white hover:opacity-90"
                          >
                            {t("video.redownload")}
                          </button>
                          <span className="text-xs text-slate-500">
                            {t("video.linkExpired", { max: MAX_LIVE_OBJECT_URLS })}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              if (job.downloadUrl) URL.revokeObjectURL(job.downloadUrl);
                              setJobs((prev) => prev.filter((j) => j.id !== job.id));
                            }}
                            className="rounded-lg border border-red-900/60 bg-red-950/60 px-4 py-2 text-xs font-semibold text-red-300 hover:bg-red-900/60"
                          >
                            {t("video.delete")}
                          </button>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <p className="mt-3 text-xs text-slate-500">
              {t("video.exportSettingsNote", {
                w: exportDims.w,
                h: exportDims.h,
                ratio,
                duration,
                fps,
                format: format === "mp4" ? "MP4" : format === "mov" ? "MOV" : "WebM",
              })}
            </p>
          </div>
        </div>
      </PanelWorkspace>
      )}
    </div>
  );
}
