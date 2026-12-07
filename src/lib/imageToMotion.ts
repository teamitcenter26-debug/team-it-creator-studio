/**
 * Image-to-Motion Graphics — new mode inside Video Studio (owner,
 * 2026-12-06). This module is the STAGE A side of the pipeline:
 * category detection + motion-plan schema + the real progress stages.
 * Rendering (STAGE B) stays in the canvas engine
 * (src/components/MotionStudio.tsx drawMotionFrame) — the two stages
 * are separate by design: Gemini analyses, the canvas draws.
 *
 * HONEST LIMITS (do not remove — the owner was told these plainly):
 * - The reference image's actual pixels are NOT cut up and animated.
 *   The scene is redrawn from Gemini's description; fine detail of
 *   the original picture is not preserved.
 * - No invented statistics: numbers animated in a Business Infographic
 *   come from the image itself (Gemini reads them) or from fields the
 *   user types. Numbers not found in the image are labelled
 *   "Illustrative" in the UI, or the counter is omitted. Financial
 *   performance claims are never invented.
 * - Photos of people/animals fall back to camera motion (zoom/pan),
 *   never a fake element animation.
 * - Export duration can run short on slower machines (encoder lag).
 *   Do not claim exact durations until the owner exports from the
 *   built version.
 * - MP4 export depends on the browser (Chrome records MP4 via
 *   MediaRecorder; otherwise WebM with an honest note). H.265 is NOT
 *   in the MVP.
 */

import { parseObservedScene, type ObservedScene } from "@/components/referenceMotion";
import {
  EXPORT_DURATIONS,
  getExportDimensions,
  type ExportRatio,
  type ExportTier,
} from "./renderConfig";

/** The 4 MVP categories, done well (owner decision 2026-12-06). */
export type MotionCategory =
  | "financial-graph"
  | "business-infographic"
  | "abstract-background"
  | "technology-graphics"
  | "other";

export const MOTION_CATEGORIES: { id: MotionCategory; name: string; desc: string }[] = [
  {
    id: "financial-graph",
    name: "Financial Graph",
    desc: "Bars rise one by one and a glowing trend line draws across — for charts and growth graphics.",
  },
  {
    id: "business-infographic",
    name: "Business Infographic",
    desc: "Stat cards with animated number counters, progress bars and rings — numbers come from your image or from fields you type.",
  },
  {
    id: "abstract-background",
    name: "Abstract Background",
    desc: "Glowing stars or flowing shapes drifting across a dark background — no photo needed.",
  },
  {
    id: "technology-graphics",
    name: "Technology Graphics",
    desc: "A glowing node network — connections draw in and pulses travel along them. Blue/cyan accent.",
  },
];

/** One animated number in a Business Infographic. `value` must come
    from the image (Gemini reads it) or from a field the user types —
    never invented. `illustrative` marks template sample numbers. */
export type MotionStat = {
  label: string;
  value: number;
  /** Short unit/suffix, e.g. "%", "K", "+", "M". */
  suffix?: string;
  /** "counter" counts 0 → value; "bar" fills a progress bar; "ring" fills a progress ring. */
  kind: "counter" | "bar" | "ring";
  /** 0..100, only for bar/ring (share of the ring/bar to fill). */
  fill?: number;
  color: string;
  illustrative?: boolean;
};

/** The motion plan — the contract between Stage A (analysis) and
    Stage B (rendering). Everything the renderer needs is here; the
    plan JSON is validated, never trusted raw. */
export type MotionPlan = {
  category: MotionCategory;
  /** How sure Gemini was about the category. */
  confidence: "high" | "medium" | "low";
  summary: string;
  /** Human-readable list of what Gemini detected, shown in the UI. */
  detected: string[];
  /** Validated observed scene (elements + background), if any. */
  scene: ObservedScene | null;
  /** Infographic numbers, when the category is business-infographic. */
  stats: MotionStat[];
  /** True when the stats are template samples, not read from the image. */
  statsIllustrative: boolean;
  /** The animation prompt the plan was built from (user text or auto-generated). */
  prompt: string;
};

/** Real progress stages — each is set only when its step actually
    starts or finishes. No fake progress, nothing reports "complete"
    before the video exists. */
export type MotionStage =
  | "idle"
  | "uploading"
  | "analyzing"
  | "detecting"
  | "planning"
  | "previewing"
  | "rendering"
  | "encoding"
  | "finalizing"
  | "done";

export const MOTION_STAGES: { id: MotionStage; label: string }[] = [
  { id: "uploading", label: "Uploading" },
  { id: "analyzing", label: "Analyzing Image" },
  { id: "detecting", label: "Detecting Visual Elements" },
  { id: "planning", label: "Preparing Animation Plan" },
  { id: "previewing", label: "Generating Motion" },
  { id: "rendering", label: "Rendering Frames" },
  { id: "encoding", label: "Encoding Video" },
  { id: "finalizing", label: "Finalizing Video" },
];

/** Duration presets (CH-34, Gate 1 / P2): the 30 s floor (R7) —
    one source of truth with the Classic studio (renderConfig). */
export const MOTION_DURATIONS: number[] = [...EXPORT_DURATIONS];
export type MotionRatio = "16:9" | "9:16" | "1:1" | "4:5" | "custom";
/** Export tiers incl. 1440p (CH-32/CH-34) — same literals as renderConfig. */
export type MotionTier = "720p" | "1080p" | "1440p" | "4k";

/** Long-side pixels per export tier. Kept for callers that still
    describe a tier by its long side; export DIMENSIONS no longer use
    it — `motionDims` delegates to `getExportDimensions` (CH-04's one
    source of truth), where the tier fixes the SHORT edge. */
export const MOTION_TIER_LONG_SIDE: Record<MotionTier, number> = {
  "720p": 1280,
  "1080p": 1920,
  "1440p": 2560,
  "4k": 3840,
};

/**
 * Export dimensions for an aspect ratio at a tier (CH-34).
 *
 * DELEGATES to `getExportDimensions` (CH-04) — the same table the
 * Classic studio uses — so a 9:16 preview exports as 1080×1920 and
 * a 1:1 export is 1080×1080 at 1080p, in both modes (C17). This
 * REPLACES the old long-side semantics (1:1 used to export at
 * 1920×1920, 4:5 at 1536×1920): the tier now fixes the SHORT edge,
 * whatever the ratio. Custom ratios keep the user's W×H aspect and
 * fit inside the tier's short edge.
 */
export function motionDims(
  ratio: MotionRatio,
  tier: MotionTier,
  custom?: { w: number; h: number }
): { w: number; h: number } {
  if (ratio === "custom") {
    return getExportDimensions(tier as ExportTier, "16:9", {
      w: custom?.w ?? 1280,
      h: custom?.h ?? 720,
    });
  }
  return getExportDimensions(tier as ExportTier, ratio as ExportRatio);
}

/** Preview dimensions for an aspect ratio (same shape as the export,
    smaller). */
export function motionPreviewDims(
  ratio: MotionRatio,
  custom?: { w: number; h: number }
): { w: number; h: number } {
  switch (ratio) {
    case "16:9":
      return { w: 1280, h: 720 };
    case "9:16":
      return { w: 720, h: 1280 };
    case "1:1":
      return { w: 720, h: 720 };
    case "4:5":
      return { w: 864, h: 1080 };
    case "custom": {
      const cw = Math.max(320, Math.min(1920, Math.floor(custom?.w ?? 1280)));
      const ch = Math.max(320, Math.min(1920, Math.floor(custom?.h ?? 720)));
      const scale = 1280 / Math.max(cw, ch);
      return { w: Math.max(2, Math.round(cw * scale)), h: Math.max(2, Math.round(ch * scale)) };
    }
  }
}

const VALID_CATEGORIES: MotionCategory[] = [
  "financial-graph",
  "business-infographic",
  "abstract-background",
  "technology-graphics",
  "other",
];

const HEX_RE = /^#[0-9a-fA-F]{6}$/;

/**
 * Instruction sent to Gemini (with the uploaded image) asking it to
 * classify the image into one of the 4 MVP categories and return a
 * motion plan as JSON. `promptGuidance` is the user's animation
 * prompt, when they typed or generated one — it steers the plan,
 * it never invents content. Numbers in `stats` must be read from the
 * image itself; when the image holds no numbers, stats is [].
 */
export function detectMotionPlanPrompt(promptGuidance?: string): string {
  const guidance = promptGuidance?.trim()
    ? `The user also wrote this animation direction — follow it when it fits what you see, but do not invent elements or numbers that are not in the image: "${promptGuidance.trim().slice(0, 400)}"`
    : "";
  return [
    "You are a stock-video art director. Look at this image and turn it into a motion-video plan.",
    "Classify it into exactly one category:",
    '- "financial-graph": a bar/line chart, graph, growth chart, or data chart.',
    '- "business-infographic": an infographic with stat cards, numbers, counters, progress bars or rings.',
    '- "abstract-background": an abstract background — stars, gradients, shapes, particles, flowing forms.',
    '- "technology-graphics": a technology graphic — networks, nodes, circuits, connections, digital grids.',
    '- "other": anything else (a photo, a product, a scene with no clear graphic elements).',
    guidance,
    "Reply with ONLY a JSON object (no markdown fences, no other text) in exactly this shape:",
    "{",
    '  "category": "financial-graph" | "business-infographic" | "abstract-background" | "technology-graphics" | "other",',
    '  "summary": "one short sentence describing the image and how it will move",',
    '  "detected": ["short phrases naming what you can actually see, e.g. \\"4 quarterly bars\\", \\"glowing trend line\\", \\"3 stat cards\\""],',
    '  "background": {"type": "navy-grid" | "navy" | "dark" | "light", "colors": ["#rrggbb", "..."]},',
    '  "duration": 30,',
    '  "elements": [',
    '    {"kind":"bar","x":0.24,"y":0.50,"w":0.06,"h":0.28,"color":"#f472b6","label":"Q1","motion":"rise","start":0,"dur":0.8},',
    '    {"kind":"counter","x":0.10,"y":0.20,"w":0.20,"h":0.08,"color":"#ffffff","text":"Revenue","value":284.5,"suffix":"%","motion":"fade","start":0,"dur":1.5},',
    '    {"kind":"ring","x":0.70,"y":0.20,"w":0.16,"h":0.16,"color":"#16e58a","text":"Growth","value":75,"motion":"fade","start":0.5,"dur":1.5},',
    '    {"kind":"node","x":0.30,"y":0.40,"w":0.02,"h":0.02,"color":"#3987ff","motion":"pop","start":0,"dur":0.4},',
    '    {"kind":"line","color":"#3987ff","motion":"draw","start":1.0,"dur":2.0,"points":[{"x":0.30,"y":0.40},{"x":0.55,"y":0.35},{"x":0.75,"y":0.45}]}',
    "  ],",
    '  "stats": [{"label":"Revenue growth","value":284.5,"suffix":"%","kind":"counter","color":"#16e58a"}]',
    "}",
    "Rules: all x/y/w/h and point coordinates are fractions of the frame (0..1). Element kinds: panel, bar, line, text, badge, dot, shape, counter, ring, node. Counter/ring elements carry a numeric `value` (and an optional short `suffix` like %, K, +). Line elements are also the connections between nodes — give them `points` in draw order. Only include elements and numbers you can actually see in the image — never invent a statistic. If the image has no numbers, return \"stats\": []. If the image is a photo of people or animals or a scene with no clear drawn elements, use category \"other\" and an empty elements list.",
  ].join("\n");
}

/** Prompt that asks Gemini to write an animation prompt for the image
    (prompt assistant: auto-generate). */
export function generateMotionPromptPrompt(): string {
  return [
    "You are a stock-video art director. Look at this image and write a short animation direction for turning it into a motion video — one or two sentences, plain words.",
    "Name the main elements and how each should move (rise, draw in, fade, count up, pulse), and the pace. Do not invent elements or numbers that are not in the image.",
    "Reply with ONLY the direction text, no headings, no quotes, no extra lines.",
  ].join("\n");
}

/** Prompt that asks Gemini to improve the user's animation prompt. */
export function improveMotionPromptPrompt(currentPrompt: string): string {
  return [
    "You are a stock-video art director. Improve this animation direction for a motion video — keep its meaning, make it clearer and more specific about which elements move and how, in one or two sentences.",
    `Direction to improve: "${currentPrompt.trim().slice(0, 500)}"`,
    "Do not invent elements or numbers. Reply with ONLY the improved direction text, no headings, no quotes, no extra lines.",
  ].join("\n");
}

function cleanText(v: unknown, maxLen = 200): string {
  if (typeof v !== "string") return "";
  return v.trim().replace(/\s+/g, " ").slice(0, maxLen);
}

function cleanStat(raw: unknown): MotionStat | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const label = cleanText(r.label, 40);
  const value = typeof r.value === "number" ? r.value : typeof r.value === "string" ? parseFloat(r.value) : NaN;
  if (!label || !Number.isFinite(value)) return null;
  const kind = r.kind === "bar" || r.kind === "ring" ? (r.kind as "bar" | "ring") : "counter";
  const fill =
    typeof r.fill === "number" && Number.isFinite(r.fill)
      ? Math.max(0, Math.min(100, r.fill))
      : Math.max(0, Math.min(100, Math.abs(value) > 100 ? 100 : Math.abs(value)));
  const color = typeof r.color === "string" && HEX_RE.test(r.color.trim()) ? r.color.trim().toLowerCase() : "#16e58a";
  const suffix = cleanText(r.suffix, 8) || undefined;
  return { label, value, suffix, kind, fill, color };
}

/**
 * Parse Gemini's plan JSON (plain or fenced) into a validated
 * MotionPlan. The scene part is validated by parseObservedScene
 * (same sanitizer as the reference engine); stats are validated
 * here. Returns null when the text holds no usable plan — the
 * caller shows the real error and offers Retry, never a silent
 * static frame.
 */
export function parseMotionPlan(text: string, prompt = ""): MotionPlan | null {
  if (!text) return null;
  const cleaned = text.replace(/```(?:json)?/gi, "").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned.slice(start, end + 1));
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== "object") return null;
  const obj = parsed as Record<string, unknown>;
  const category = VALID_CATEGORIES.includes(obj.category as MotionCategory)
    ? (obj.category as MotionCategory)
    : "other";
  const summary = cleanText(obj.summary, 200) || "A motion plan for this image.";
  const detected = Array.isArray(obj.detected)
    ? obj.detected
        .filter((d): d is string => typeof d === "string" && d.trim().length > 0)
        .map((d) => d.trim().replace(/\s+/g, " ").slice(0, 80))
        .slice(0, 12)
    : [];
  // The scene validator needs the same JSON — feed it the whole text.
  const scene = parseObservedScene(text);
  const stats = Array.isArray(obj.stats)
    ? obj.stats.map(cleanStat).filter((s): s is MotionStat => s !== null).slice(0, 6)
    : [];
  return {
    category,
    confidence: scene && scene.elements.length > 0 ? "high" : stats.length > 0 ? "medium" : "low",
    summary,
    detected,
    scene,
    stats,
    // CH-34 (C13 fix): when Gemini returned no stats, whatever the
    // UI/frame shows in their place is illustrative — the flag must
    // say so, so the panel warning and the frame tag agree. It was
    // hard-coded false, which killed the warning for fresh plans.
    // (The Gemini `duration` field in the plan JSON is ignored here
    // by design — callers clamp any duration to ≥ 30 s, CH-53 —
    // and the prompt example below already says 30.)
    statsIllustrative: stats.length === 0,
    prompt,
  };
}

/** Local fallback plan (CH-31, Gate 1 / P3): when the contributor
    has no Gemini key, the upload still gets a motion plan at once —
    no AI reading, no invented content. Category "other" with no
    scene draws the photo with Zoom+Pan camera motion. `stats` is
    empty, so `statsIllustrative` is true by the CH-34 rule (whatever
    is shown in place of numbers is illustrative) — the panel warning
    and the frame tag agree on it (CH-33). Labelled "Local analysis
    (no Gemini key)" by the caller, never presented as an AI plan. */
export function localFallbackPlan(prompt = ""): MotionPlan {
  return {
    category: "other",
    confidence: "low",
    summary:
      "Local analysis — no Gemini key, so the image was not read by AI. Zoom + Pan camera motion is used on your photo.",
    detected: ["local analysis"],
    scene: null,
    stats: [],
    statsIllustrative: true,
    prompt,
  };
}

/** Sample stats for the Business Infographic template when no plan
    was analysed — clearly labelled ILLUSTRATIVE in the UI and on the
    frame, never presented as real data. */
export const ILLUSTRATIVE_STATS: MotionStat[] = [
  { label: "Growth", value: 284.5, suffix: "%", kind: "counter", color: "#16e58a", illustrative: true },
  { label: "Clients", value: 1200, suffix: "+", kind: "counter", color: "#3987ff", illustrative: true },
  { label: "Target reached", value: 75, suffix: "%", kind: "ring", fill: 75, color: "#16e58a", illustrative: true },
  { label: "Sales", value: 86, suffix: "%", kind: "bar", fill: 86, color: "#3987ff", illustrative: true },
];

/** Which canvas style renders a category in the new mode. */
export function categoryToStyle(category: MotionCategory): "finchart" | "infographic" | "starfield" | "flow" | "tech" | "reference" {
  switch (category) {
    case "financial-graph":
      return "finchart";
    case "business-infographic":
      return "infographic";
    case "abstract-background":
      return "starfield";
    case "technology-graphics":
      return "tech";
    default:
      return "reference";
  }
}
