/**
 * Generic element-motion engine for the Video Studio.
 *
 * Gemini OBSERVES a reference image (or sampled frames of a reference
 * video) and returns a scene description — a background plus a list of
 * elements with positions, colours and motion timing. This module parses
 * that description and draws it on the canvas, so ANY reference look can
 * be recreated without hand-building a new template for each reference.
 *
 * HONEST LIMITS (do not remove — the owner was told these plainly):
 * - A flat reference image's pixels are never split into real elements.
 *   The engine REDRAWS the elements Gemini described (bars, lines, text,
 *   panels) from that description; fine detail of the original picture is
 *   not preserved.
 * - Photos of people, animals or arbitrary real-world scenes have no
 *   clear drawn elements — the observer returns an empty element list and
 *   the studio falls back to the existing camera-motion templates.
 * - Motion timing comes from the observation; when Gemini cannot see
 *   timing (a single still image), elements get sensible staggered
 *   defaults instead of the reference's true timing.
 */

export type ObservedElementKind = "panel" | "bar" | "line" | "text" | "badge" | "dot" | "shape" | "counter" | "ring" | "node";
export type ObservedMotion = "rise" | "draw" | "fade" | "pop" | "none";

export type ObservedElement = {
  kind: ObservedElementKind;
  /** Position and size as fractions of the frame (0..1). For a bar, `y` is
      the TOP of the bar at full height and `h` its full height — the bar
      rises from its bottom edge (y + h) upward. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Main colour, #rrggbb. */
  color: string;
  /** Optional second colour (e.g. badge accent). */
  color2?: string;
  /** Visible text (text / badge kinds). */
  text?: string;
  /** Axis label under a bar (bar kind). */
  label?: string;
  /** Animated number (counter / ring kinds) — read from the image or
      typed by the user, never invented. Ring values are 0..100. */
  value?: number;
  /** Short unit after the number, e.g. "%", "K", "+". */
  suffix?: string;
  motion: ObservedMotion;
  /** Motion start time and duration, in seconds within the clip. */
  start: number;
  dur: number;
  /** Path points as frame fractions, in draw order (line kind). */
  points?: { x: number; y: number }[];
  /** shape kind: "rect" (default) or "circle". */
  shape?: "rect" | "circle";
  bold?: boolean;
  align?: "left" | "center" | "right";
};

export type ObservedScene = {
  background: { type: "navy-grid" | "navy" | "dark" | "light"; colors: string[] };
  /** Clip length in seconds the observed timing was described for. */
  duration: number;
  /** Drawn in array order — later elements sit on top of earlier ones. */
  elements: ObservedElement[];
};

const VALID_KINDS: ObservedElementKind[] = ["panel", "bar", "line", "text", "badge", "dot", "shape", "counter", "ring", "node"];
const VALID_MOTIONS: ObservedMotion[] = ["rise", "draw", "fade", "pop", "none"];
const VALID_BG: ObservedScene["background"]["type"][] = ["navy-grid", "navy", "dark", "light"];
const HEX_RE = /^#[0-9a-fA-F]{6}$/;
/** Studio durations (CH-35, Gate 1 / P2): the 30 s floor (R7) —
    no duration below 30 s exists anywhere in the studio any more. */
export const SCENE_DURATIONS = [30, 45, 60, 90];

/** Snap an observed clip length to one of the studio's durations.
    Never returns below the 30 s floor (CH-35/CH-53). */
export function nearestDuration(seconds: number): number {
  const s = Number.isFinite(seconds) ? seconds : 30;
  return SCENE_DURATIONS.reduce((best, d) => (Math.abs(d - s) < Math.abs(best - s) ? d : best), 30);
}

function clamp01(v: number): number {
  return Math.min(1, Math.max(0, v));
}

function num(v: unknown, fallback: number): number {
  const n = typeof v === "number" ? v : typeof v === "string" ? parseFloat(v) : NaN;
  return Number.isFinite(n) ? n : fallback;
}

function frac(v: unknown, fallback: number): number {
  return clamp01(num(v, fallback));
}

function cleanColor(v: unknown, fallback: string): string {
  return typeof v === "string" && HEX_RE.test(v.trim()) ? v.trim().toLowerCase() : fallback;
}

function cleanText(v: unknown, maxLen = 120): string | undefined {
  if (typeof v !== "string") return undefined;
  const t = v.trim().replace(/\s+/g, " ");
  return t ? t.slice(0, maxLen) : undefined;
}

function sanitizeElement(raw: unknown): ObservedElement | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const kind = VALID_KINDS.includes(r.kind as ObservedElementKind) ? (r.kind as ObservedElementKind) : null;
  if (!kind) return null;
  const motion = VALID_MOTIONS.includes(r.motion as ObservedMotion) ? (r.motion as ObservedMotion) : "fade";
  const el: ObservedElement = {
    kind,
    x: frac(r.x, 0),
    y: frac(r.y, 0),
    w: Math.max(0.004, Math.min(1, num(r.w, 0.1))),
    h: Math.max(0.004, Math.min(1, num(r.h, 0.1))),
    color: cleanColor(r.color, "#cbd5e1"),
    motion,
    start: Math.max(0, Math.min(60, num(r.start, 0))),
    dur: Math.max(0.1, Math.min(30, num(r.dur, 0.8))),
  };
  const color2 = cleanColor(r.color2, "");
  if (color2) el.color2 = color2;
  const text = cleanText(r.text);
  if (text) el.text = text;
  const label = cleanText(r.label, 24);
  if (label) el.label = label;
  // Animated number for counter / ring elements (Image-to-Motion).
  // A counter needs a finite number; a ring needs 0..100.
  if (kind === "counter" || kind === "ring") {
    const v = num(r.value, NaN);
    if (!Number.isFinite(v)) return null;
    el.value = kind === "ring" ? Math.max(0, Math.min(100, v)) : Math.max(-1e9, Math.min(1e9, v));
    const suffix = cleanText(r.suffix, 8);
    if (suffix) el.suffix = suffix;
  }
  if (Array.isArray(r.points)) {
    const pts = r.points
      .filter((p): p is { x: number; y: number } => !!p && typeof p === "object")
      .map((p) => ({ x: frac((p as Record<string, unknown>).x, 0), y: frac((p as Record<string, unknown>).y, 0) }))
      .filter((p, i, a) => i === 0 || p.x !== a[i - 1]!.x || p.y !== a[i - 1]!.y);
    if (pts.length >= 2) el.points = pts;
  }
  if (r.shape === "circle" || r.shape === "rect") el.shape = r.shape;
  if (r.bold === true) el.bold = true;
  if (r.align === "left" || r.align === "center" || r.align === "right") el.align = r.align;
  // A line needs its path; a bar needs a real height; anything else needs some size.
  if (kind === "line" && !el.points) return null;
  if (kind === "bar" && el.h < 0.02) return null;
  return el;
}

/**
 * Parse Gemini's scene JSON (plain or fenced) into a validated scene.
 * Returns null when the text holds no usable scene — the caller then falls
 * back to the existing template mapping.
 */
export function parseObservedScene(text: string): ObservedScene | null {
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
  const elements = Array.isArray(obj.elements)
    ? obj.elements.map(sanitizeElement).filter((e): e is ObservedElement => e !== null)
    : [];
  if (elements.length === 0) return null;
  const bg = (obj.background ?? {}) as Record<string, unknown>;
  const bgType = VALID_BG.includes(bg.type as ObservedScene["background"]["type"])
    ? (bg.type as ObservedScene["background"]["type"])
    : "navy-grid";
  const bgColors = Array.isArray(bg.colors)
    ? bg.colors.filter((c): c is string => typeof c === "string" && HEX_RE.test(c)).slice(0, 4)
    : [];
  const duration = Math.max(5, Math.min(30, num(obj.duration, 10)));
  return { background: { type: bgType, colors: bgColors }, duration, elements };
}

/** True when the scene has at least one drawable element. */
export function sceneIsUsable(scene: ObservedScene | null | undefined): scene is ObservedScene {
  return !!scene && Array.isArray(scene.elements) && scene.elements.length > 0;
}

/**
 * The scene's own timeline length, in seconds — the latest end time
 * (start + dur) of any element.
 *
 * Element timings are described in seconds within the OBSERVED clip
 * (a reference video is typically ~10 s), while the export is 30 s
 * or more. Feeding the export clock (0..30 s) straight in finishes
 * every element in the first seconds and the rest of the export is
 * one frozen frame (owner, voice call 2026-12-07: a 30 s chart
 * export stopped moving after ~3.5 s). The caller scales the scene's
 * timeline across the export instead — `t * sceneTimelineEnd` — so
 * the observed animation plays out over the whole clip: bars rise
 * one after another, the trend line draws progressively, and the
 * final state is reached at the end.
 *
 * The scale is the latest ELEMENT end, not scene.duration: a scene
 * usually has trailing static time (e.g. elements end at 3.5 s of a
 * 10 s clip), and scaling by the clip length would still leave the
 * tail of the export frozen.
 */
export function sceneTimelineEnd(scene: ObservedScene): number {
  let end = 0;
  for (const el of scene.elements) end = Math.max(end, el.start + el.dur);
  if (!(end > 0)) end = scene.duration;
  return Math.max(end, 0.1);
}

/**
 * Effective draw style for one frame.
 *
 * Reference Match with no usable observed scene must NEVER render a
 * static frame: with a photo it falls back to Zoom+Pan camera motion
 * (the photo still moves); with no photo it stays "reference" and the
 * caller draws the plain navy frame. Every other style passes
 * through unchanged.
 *
 * This is the choke point the preview and the export both draw
 * through, so a photo reference can never silently become a still
 * image in a video — however the style got to "reference" (a failed
 * match, a timed-out match, or the contributor picking the template
 * by hand).
 *
 * Pure function — unit-tested in scripts/test-video-photo-fallback.ts.
 *
 * CH-35 / CH-22 (Gate 1, P3 — wiring COMPLETED): `score` is the P3
 * template scorer's result for this style (`{ score, photoUsed }`
 * from CH-05 `templateScore`). Callers pass it — drawMotionFrame
 * and every draw call site — so a photo-discarding template
 * (photoUsed === false) falls back to Zoom+Pan for a photo, the
 * same fallback a sceneless reference already gets. The one
 * exception is a template the contributor explicitly confirmed in
 * the picker after the "photo not used" warning (`allowDiscard`):
 * an informed choice is honoured, not overridden.
 */
export function resolveFrameStyle(
  style: string,
  sceneUsable: boolean,
  hasImage: boolean,
  score?: { score: number; photoUsed: boolean; allowDiscard?: boolean } | null,
): string {
  if (style === "reference" && !sceneUsable && hasImage) return "zoom-pan";
  // P3 scorer wiring: a template the scorer says discards the photo
  // must never be resolved for a photo — unless the contributor
  // explicitly confirmed that template in the picker.
  if (score && score.photoUsed === false && hasImage && !score.allowDiscard) return "zoom-pan";
  return style;
}

/**
 * Instruction sent to Gemini (with the same reference image / video frame
 * sheet as the subject call) asking for the scene as JSON. When a reference
 * video was given, pass its length so the timing is described in seconds
 * of that video; for a still image the timing is the observer's best
 * staggered guess.
 */
export function referenceScenePrompt(videoDurationSeconds?: number): string {
  const timingLine =
    typeof videoDurationSeconds === "number" && videoDurationSeconds > 0
      ? `This is a contact sheet of 5 frames sampled across a ${videoDurationSeconds.toFixed(1)}-second reference video, left to right. Describe the layout from the FIRST frame and the motion timing you can see across the frames, in seconds of the video.`
      : "This is a single still reference image. Describe its layout and give each element a staggered motion start time (bars/lines one after another, 0.8s each, about 2s apart) as if it were a 10-second clip.";
  return [
    "You are a stock-video art director. Look at this reference and describe its layout as JSON so a canvas motion engine can redraw it and animate its elements.",
    timingLine,
    "Reply with ONLY a JSON object (no markdown fences, no other text) in exactly this shape:",
    "{",
    '  "background": {"type": "navy-grid" | "navy" | "dark" | "light", "colors": ["#rrggbb", "..."]},',
    '  "duration": 10,',
    '  "elements": [',
    '    {"kind":"panel","x":0.06,"y":0.10,"w":0.88,"h":0.80,"color":"#0e1828","motion":"fade","start":0,"dur":0.3},',
    '    {"kind":"bar","x":0.24,"y":0.50,"w":0.06,"h":0.28,"color":"#f472b6","label":"Q1","motion":"rise","start":0,"dur":0.8},',
    '    {"kind":"line","color":"#3bbaef","motion":"draw","start":2.5,"dur":4.0,"points":[{"x":0.20,"y":0.62},{"x":0.29,"y":0.49},{"x":0.42,"y":0.37},{"x":0.56,"y":0.26}]},',
    '    {"kind":"text","x":0.10,"y":0.12,"w":0.50,"h":0.03,"color":"#cbd5e1","text":"HEADER TEXT","motion":"fade","start":0,"dur":0.5},',
    '    {"kind":"badge","x":0.72,"y":0.32,"w":0.20,"h":0.06,"color":"#141d2e","color2":"#10b981","text":"TOTAL GROWTH\\n+284.5%","motion":"fade","start":0,"dur":0.5},',
    '    {"kind":"dot","x":0.10,"y":0.13,"w":0.012,"h":0.012,"color":"#ef4444","motion":"pop","start":0,"dur":0.4}',
    "  ]",
    "}",
    "Rules: all x/y/w/h and point coordinates are fractions of the frame (0..1). For bars, y is the TOP of the bar at full height and h is its full height; bars rise from the bottom edge (y+h) upward. For lines, points are in draw order and the engine adds an arrowhead at the last point. Only include elements you can actually see. If the image is a photo of people or animals or a scene with no clear drawn elements, return {\"elements\": []}.",
  ].join("\n");
}

/* ---------------- renderer (data-driven, no per-reference code) ---------------- */

const ENGINE_FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

function shadeHex(hex: string, f: number): string {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, Math.round(((n >> 16) & 255) * f)));
  const g = Math.max(0, Math.min(255, Math.round(((n >> 8) & 255) * f)));
  const b = Math.max(0, Math.min(255, Math.round((n & 255) * f)));
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, "0")}`;
}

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

function easeOutCubic(p: number): number {
  return 1 - Math.pow(1 - p, 3);
}

function easeOutBack(p: number): number {
  const c = 1.70158;
  const q = p - 1;
  return 1 + (c + 1) * q * q * q + c * q * q;
}

/** Catmull-Rom spline through control points (same smoothing as the finchart line). */
function smoothPath(pts: { x: number; y: number }[]): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [];
  const SEG_PER = 24;
  for (let s = 0; s < pts.length - 1; s++) {
    const p0 = pts[Math.max(0, s - 1)]!;
    const p1 = pts[s]!;
    const p2 = pts[s + 1]!;
    const p3 = pts[Math.min(pts.length - 1, s + 2)]!;
    for (let k = 0; k < SEG_PER; k++) {
      const f = k / SEG_PER;
      out.push({
        x: 0.5 * (2 * p1.x + (-p0.x + p2.x) * f + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * f * f + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * f * f * f),
        y: 0.5 * (2 * p1.y + (-p0.y + p2.y) * f + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * f * f + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * f * f * f),
      });
    }
  }
  out.push(pts[pts.length - 1]!);
  return out;
}

function fitFont(ctx: CanvasRenderingContext2D, text: string, maxW: number, startPx: number, weight: number): number {
  let px = startPx;
  ctx.font = `${weight} ${px.toFixed(1)}px ${ENGINE_FONT}`;
  while (px > 6 && ctx.measureText(text).width > maxW) {
    px *= 0.92;
    ctx.font = `${weight} ${px.toFixed(1)}px ${ENGINE_FONT}`;
  }
  return px;
}

function drawBackground(ctx: CanvasRenderingContext2D, W: number, H: number, scene: ObservedScene) {
  const type = scene.background.type;
  const colors = scene.background.colors;
  if (type === "light") {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, colors[0] ?? "#f1f5f9");
    g.addColorStop(1, colors[1] ?? "#cbd5e1");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    return;
  }
  if (type === "dark") {
    const g = ctx.createRadialGradient(W * 0.5, H * 0.4, 0, W * 0.5, H * 0.4, Math.max(W, H) * 0.85);
    g.addColorStop(0, colors[0] ?? "#1e293b");
    g.addColorStop(1, colors[1] ?? "#0f172a");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    return;
  }
  // navy / navy-grid: deep navy radial backdrop, like the owner's reference.
  const bg = ctx.createRadialGradient(W * 0.5, H * 0.32, 0, W * 0.5, H * 0.32, Math.max(W, H) * 0.85);
  bg.addColorStop(0, colors[0] ?? "#0c1e42");
  bg.addColorStop(0.55, colors[1] ?? "#081226");
  bg.addColorStop(1, colors[2] ?? "#04081a");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  if (type === "navy-grid") {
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
  }
}

/**
 * Draw one observed frame. `tSec` is absolute seconds within the clip —
 * the caller converts its 0..1 progress with the clip length. Every element
 * animates only from the observed data: kind, geometry, colour and timing.
 */
export function drawObservedFrame(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  scene: ObservedScene,
  tSec: number
) {
  const u = Math.min(W, H) / 1080;
  drawBackground(ctx, W, H, scene);

  for (const el of scene.elements) {
    const p = clamp01((tSec - el.start) / el.dur);
    if (p <= 0) continue;
    const x = el.x * W;
    const y = el.y * H;
    const w = el.w * W;
    const h = el.h * H;

    if (el.kind === "panel") {
      ctx.save();
      ctx.globalAlpha = el.motion === "none" ? 1 : p;
      rr(ctx, x, y, w, h, Math.min(W, H) * 0.02);
      ctx.fillStyle = el.color;
      ctx.fill();
      ctx.strokeStyle = "rgba(148,163,184,0.30)";
      ctx.lineWidth = Math.max(1, 1.5 * u);
      ctx.stroke();
      ctx.restore();
      continue;
    }

    if (el.kind === "bar") {
      const e = easeOutCubic(p);
      const fullH = h;
      const barH = fullH * e;
      if (barH <= 0) continue;
      const bottom = y + fullH;
      const top = bottom - barH;
      const grad = ctx.createLinearGradient(0, top, 0, bottom);
      grad.addColorStop(0, el.color);
      grad.addColorStop(0.55, shadeHex(el.color, 0.55));
      grad.addColorStop(1, "#0a1322");
      ctx.save();
      ctx.shadowColor = el.color;
      ctx.shadowBlur = 14 * u;
      rrTop(ctx, x, top, w, barH, w * 0.14);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.restore();
      ctx.strokeStyle = "rgba(255,255,255,0.45)";
      ctx.lineWidth = Math.max(1, 1.5 * u);
      ctx.beginPath();
      ctx.moveTo(x + Math.max(2, w * 0.06), top + w * 0.14);
      ctx.lineTo(x + Math.max(2, w * 0.06), bottom - 2 * u);
      ctx.stroke();
      if (el.label) {
        ctx.font = `600 ${Math.max(9 * u, w * 0.28).toFixed(1)}px ${ENGINE_FONT}`;
        ctx.fillStyle = "#94a3b8";
        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        ctx.fillText(el.label, x + w / 2, bottom + 10 * u);
        ctx.textAlign = "left";
        ctx.textBaseline = "alphabetic";
      }
      continue;
    }

    if (el.kind === "line" && el.points && el.points.length >= 2) {
      const pts = smoothPath(el.points.map((pt) => ({ x: pt.x * W, y: pt.y * H })));
      const total = pts.length - 1;
      const drawn = p * total;
      if (drawn <= 0) continue;
      const trace = (width: number, style: string) => {
        ctx.strokeStyle = style;
        ctx.lineWidth = width;
        ctx.lineJoin = "round";
        ctx.lineCap = "round";
        ctx.beginPath();
        for (let i = 0; i < total; i++) {
          if (i > drawn) break;
          const a = pts[i]!;
          const b = pts[i + 1]!;
          const f = Math.min(1, drawn - i);
          const ex = a.x + (b.x - a.x) * f;
          const ey = a.y + (b.y - a.y) * f;
          if (i === 0) ctx.moveTo(a.x, a.y);
          ctx.lineTo(ex, ey);
        }
        ctx.stroke();
      };
      trace(11 * u, hexWithAlpha(el.color, 0.18));
      trace(4.5 * u, hexWithAlpha(el.color, 0.55));
      trace(2 * u, "rgba(255,255,255,0.95)");
      // Arrowhead at the moving head of the line.
      const hi = Math.min(total, Math.floor(drawn));
      const head = pts[hi]!;
      const prev = pts[Math.max(0, hi - 1)]!;
      const ang = Math.atan2(head.y - prev.y, head.x - prev.x);
      const arrowLen = Math.min(W, H) * 0.042;
      const arrowHalf = arrowLen * 0.31;
      const glow = ctx.createRadialGradient(head.x, head.y, 0, head.x, head.y, arrowLen * 1.6);
      glow.addColorStop(0, hexWithAlpha(el.color, 0.85));
      glow.addColorStop(1, hexWithAlpha(el.color, 0));
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(head.x, head.y, arrowLen * 1.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = hexWithAlpha(el.color, 0.55);
      ctx.lineWidth = Math.max(1, 1.2 * u);
      ctx.beginPath();
      ctx.arc(head.x, head.y, arrowLen * 0.95, 0, Math.PI * 2);
      ctx.stroke();
      const bx = head.x - Math.cos(ang) * arrowLen;
      const by = head.y - Math.sin(ang) * arrowLen;
      const px = -Math.sin(ang);
      const py = Math.cos(ang);
      ctx.fillStyle = el.color;
      ctx.beginPath();
      ctx.moveTo(head.x, head.y);
      ctx.lineTo(bx + px * arrowHalf, by + py * arrowHalf);
      ctx.lineTo(bx - px * arrowHalf, by - py * arrowHalf);
      ctx.closePath();
      ctx.fill();
      continue;
    }

    if (el.kind === "text" && el.text) {
      const alpha = el.motion === "none" ? 1 : p;
      const scale = el.motion === "pop" ? Math.max(0.01, easeOutBack(p)) : 1;
      ctx.save();
      ctx.globalAlpha = alpha;
      const cx = el.align === "center" ? x + w / 2 : el.align === "right" ? x + w : x;
      const cy = y + h / 2;
      ctx.translate(cx, cy);
      ctx.scale(scale, scale);
      const weight = el.bold ? 700 : 600;
      const px = fitFont(ctx, el.text, w, Math.max(8, h * 0.95), weight);
      ctx.fillStyle = el.color;
      ctx.textAlign = el.align ?? "left";
      ctx.textBaseline = "middle";
      ctx.fillText(el.text, 0, 0);
      ctx.restore();
      void px;
      continue;
    }

    if (el.kind === "badge" && el.text) {
      const alpha = el.motion === "none" ? 1 : p;
      ctx.save();
      ctx.globalAlpha = alpha;
      rr(ctx, x, y, w, h, h * 0.28);
      ctx.fillStyle = el.color;
      ctx.fill();
      ctx.strokeStyle = "rgba(148,163,184,0.35)";
      ctx.lineWidth = Math.max(1, 1.2 * u);
      ctx.stroke();
      const lines = el.text.split("\n").map((s) => s.trim()).filter(Boolean);
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      if (lines.length >= 2) {
        const tx = x + h * 0.42 + h * 0.27 + h * 0.16;
        // Accent dot, like the reference badge's green check circle.
        if (el.color2) {
          ctx.fillStyle = el.color2;
          ctx.beginPath();
          ctx.arc(x + h * 0.42, y + h / 2, h * 0.27, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = "#94a3b8";
        ctx.font = `600 ${(h * 0.17).toFixed(1)}px ${ENGINE_FONT}`;
        ctx.fillText(lines[0]!, tx, y + h * 0.34);
        ctx.fillStyle = "#ffffff";
        ctx.font = `700 ${(h * 0.3).toFixed(1)}px ${ENGINE_FONT}`;
        ctx.fillText(lines[1]!, tx, y + h * 0.7);
      } else {
        const label = lines[0] ?? "";
        const px = fitFont(ctx, label, w * 0.86, h * 0.5, 700);
        void px;
        ctx.fillStyle = "#ffffff";
        ctx.textAlign = "center";
        ctx.fillText(label, x + w / 2, y + h / 2);
        ctx.textAlign = "left";
      }
      ctx.restore();
      continue;
    }

    if (el.kind === "dot") {
      const alpha = el.motion === "none" ? 1 : p;
      const scale = el.motion === "pop" ? Math.max(0.01, easeOutBack(p)) : 1;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = el.color;
      ctx.beginPath();
      ctx.arc(x + w / 2, y + h / 2, (w / 2) * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      continue;
    }

    if (el.kind === "shape") {
      const alpha = el.motion === "none" ? 1 : p;
      const scale = el.motion === "pop" ? Math.max(0.01, easeOutBack(p)) : 1;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(x + w / 2, y + h / 2);
      ctx.scale(scale, scale);
      ctx.translate(-(x + w / 2), -(y + h / 2));
      ctx.fillStyle = el.color;
      if (el.shape === "circle") {
        ctx.beginPath();
        ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        rr(ctx, x, y, w, h, Math.min(W, H) * 0.01);
        ctx.fill();
      }
      ctx.restore();
      continue;
    }

    if (el.kind === "counter" && typeof el.value === "number") {
      // Animated number counting 0 -> value (Image-to-Motion
      // infographics). The label sits above the number; both fade in.
      const alpha = el.motion === "none" ? 1 : p;
      const shown = el.value * easeOutCubic(p);
      const numText =
        (Number.isInteger(el.value) ? Math.round(shown).toString() : shown.toFixed(1)) + (el.suffix ?? "");
      ctx.save();
      ctx.globalAlpha = alpha;
      const labelPx = fitFont(ctx, el.text ?? "", w, Math.max(8, h * 0.22), 600);
      void labelPx;
      if (el.text) {
        ctx.fillStyle = "#94a3b8";
        ctx.textAlign = "left";
        ctx.textBaseline = "top";
        ctx.font = `600 ${(h * 0.22).toFixed(1)}px ${ENGINE_FONT}`;
        ctx.fillText(el.text, x, y);
      }
      const numPx = fitFont(ctx, numText, w, Math.max(10, h * 0.55), 700);
      void numPx;
      ctx.fillStyle = el.color;
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.font = `700 ${(h * 0.55).toFixed(1)}px ${ENGINE_FONT}`;
      ctx.fillText(numText, x, y + h * 0.3);
      ctx.restore();
      continue;
    }

    if (el.kind === "ring" && typeof el.value === "number") {
      // Progress ring filling 0 -> value% (Image-to-Motion
      // infographics), with the number in the middle.
      const alpha = el.motion === "none" ? 1 : p;
      const frac = (el.value / 100) * easeOutCubic(p);
      const cx = x + w / 2;
      const cy = y + h / 2;
      const rad = Math.min(w, h) / 2 - Math.max(2, w * 0.04);
      const lw = Math.max(2, Math.min(w, h) * 0.09);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = "rgba(148,163,184,0.25)";
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      ctx.stroke();
      if (frac > 0) {
        ctx.strokeStyle = el.color;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.arc(cx, cy, rad, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
        ctx.stroke();
      }
      const numText = `${Math.round(el.value * easeOutCubic(p))}${el.suffix ?? "%"}`;
      const numPx = fitFont(ctx, numText, w * 0.6, Math.max(9, h * 0.24), 700);
      void numPx;
      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = `700 ${(h * 0.24).toFixed(1)}px ${ENGINE_FONT}`;
      ctx.fillText(numText, cx, cy);
      if (el.text) {
        ctx.fillStyle = "#94a3b8";
        ctx.textBaseline = "top";
        ctx.font = `600 ${(h * 0.13).toFixed(1)}px ${ENGINE_FONT}`;
        ctx.fillText(el.text, cx, y + h + 4 * u);
      }
      ctx.restore();
      continue;
    }

    if (el.kind === "node") {
      // Glowing network node (Image-to-Motion technology graphics):
      // a pulsing halo around a bright core. Connections between
      // nodes are ordinary "line" elements with points.
      const pulse = 0.75 + 0.25 * Math.sin(tSec * 2.4 + el.x * 12 + el.y * 9);
      const cx = x + w / 2;
      const cy = y + h / 2;
      const rad = Math.max(2, (w / 2) * pulse);
      const alpha = el.motion === "none" ? 1 : p;
      ctx.save();
      ctx.globalAlpha = alpha;
      const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad * 4);
      glow.addColorStop(0, hexWithAlpha(el.color, 0.8));
      glow.addColorStop(1, hexWithAlpha(el.color, 0));
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy, rad * 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(1.5, rad * 0.55), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      continue;
    }
  }
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.globalAlpha = 1;
}

function hexWithAlpha(hex: string, alpha: number): string {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r},${g},${b},${alpha})`;
}
