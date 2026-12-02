"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  callGeminiWithPool,
  makeSampleImage,
  maskKey,
  prepareForApi,
} from "@/lib/gemini";
import { GeminiKeyModal, useActiveProvider, useGeminiKey, useMistralKey } from "@/components/StudioControls";
import PanelWorkspace from "@/components/PanelWorkspace";
import { useMonthlyVideoQuota } from "@/lib/monthlyVideoLimit";

type MotionStyle = "zoom-in" | "zoom-out" | "pan-left" | "pan-right" | "zoom-pan" | "drift" | "starfield" | "bargraph";
type Ratio = "16:9" | "9:16" | "1:1";
type Resolution = "720p" | "1080p" | "4k" | "square" | "portrait";
type Filter = "all" | "canvas" | "presets";

const TEMPLATES: { id: MotionStyle; name: string; desc: string }[] = [
  { id: "zoom-in", name: "Slow Zoom In", desc: "Camera pushes in gently — good for landscapes and products." },
  { id: "zoom-out", name: "Slow Zoom Out", desc: "Camera pulls back to reveal the whole scene." },
  { id: "pan-left", name: "Pan Left", desc: "Slow horizontal move to the left across the image." },
  { id: "pan-right", name: "Pan Right", desc: "Slow horizontal move to the right across the image." },
  { id: "zoom-pan", name: "Zoom + Pan", desc: "Pushes in while drifting sideways — a cinematic combo." },
  { id: "drift", name: "Gentle Drift", desc: "Slow push-in with a soft vertical drift." },
  { id: "starfield", name: "Glowing Stars Background", desc: "Animated navy starfield with twinkling stars — no photo needed." },
  { id: "bargraph", name: "Rising Bar Graph", desc: "Animated rising bars with a glowing trend arrow — no photo needed." },
];

const RATIO_DIMS: Record<Ratio, { w: number; h: number }> = {
  "16:9": { w: 1280, h: 720 },
  "9:16": { w: 720, h: 1280 },
  "1:1": { w: 720, h: 720 },
};

/** The five export sizes, in the order the owner specified. 4K is the default. */
const RESOLUTIONS: { id: Resolution; label: string; w: number; h: number; dims: string }[] = [
  { id: "720p", label: "720p (1280×720)", w: 1280, h: 720, dims: "1280 × 720" },
  { id: "1080p", label: "1080p (1920×1080)", w: 1920, h: 1080, dims: "1920 × 1080" },
  { id: "4k", label: "4K UHD (3840×2160)", w: 3840, h: 2160, dims: "3840 × 2160" },
  { id: "square", label: "Square (1080×1080)", w: 1080, h: 1080, dims: "1080 × 1080" },
  { id: "portrait", label: "Portrait (1080×1920)", w: 1080, h: 1920, dims: "1080 × 1920" },
];

function getResolution(id: Resolution) {
  return RESOLUTIONS.find((r) => r.id === id) ?? RESOLUTIONS[0]!;
}

const DURATIONS = [5, 10, 15, 30];
const PREVIEW_LOOP_S = 3; // the live preview motion repeats every 3 seconds
const PRESETS_KEY = "itcs_video_presets";

type SavedPreset = {
  id: string;
  name: string;
  style: MotionStyle;
  duration: number;
  fps: 30 | 60;
  resolution: Resolution;
};

/** One render in the sequential queue. Settings are snapshotted at queue time. */
type RenderJob = {
  id: string;
  label: string;
  status: "queued" | "rendering" | "done" | "failed";
  progress: number;
  downloadUrl: string;
  error: string;
  settings: {
    style: MotionStyle;
    duration: number;
    fps: 30 | 60;
    w: number;
    h: number;
    format: "webm" | "mp4";
    qualityMbps: number;
  };
  imageDataUrl: string;
  imageName: string;
};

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
  return style === "starfield" || style === "bargraph";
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
 * cyan as it passes. `t` is 0..1 across the clip.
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

/**
 * Draws the user's image centred over a procedural background with a slow
 * zoom and a slight vertical drift, so the animated backdrop stays visible
 * as a frame around it.
 */
function drawImageOverBackground(ctx: CanvasRenderingContext2D, img: HTMLImageElement, W: number, H: number, t: number) {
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

/** Draws one frame of the motion effect onto a canvas context. */
function drawMotionFrame(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
  W: number,
  H: number,
  style: MotionStyle,
  t: number
) {
  // Procedural animated backgrounds — drawn with no photo, or with the
  // user's photo placed over the background (the backdrop stays visible).
  if (style === "starfield") {
    drawStarfieldFrame(ctx, W, H, t);
    if (img) drawImageOverBackground(ctx, img, W, H, t);
    return;
  }
  if (style === "bargraph") {
    drawBarGraphFrame(ctx, W, H, t);
    if (img) drawImageOverBackground(ctx, img, W, H, t);
    return;
  }
  if (!img) return;
  ctx.fillStyle = "#08276a";
  ctx.fillRect(0, 0, W, H);
  const base = Math.max(W / img.width, H / img.height);
  let scale = base;
  let dx = 0;
  let dy = 0;
  if (style === "zoom-in") {
    scale = base * (1.05 + 0.15 * t);
  } else if (style === "zoom-out") {
    scale = base * (1.2 - 0.15 * t);
  } else if (style === "pan-left" || style === "pan-right") {
    scale = base * 1.15;
    const maxPan = Math.max(0, (img.width * scale - W) / 2);
    const dir = style === "pan-left" ? 1 : -1;
    dx = dir * maxPan * (1 - 2 * t);
  } else if (style === "zoom-pan") {
    scale = base * (1.05 + 0.15 * t);
    const maxPan = Math.max(0, (img.width * scale - W) / 2);
    dx = maxPan * (1 - 2 * t) * 0.8;
  } else if (style === "drift") {
    scale = base * (1.0 + 0.12 * t);
    const maxDrift = Math.max(0, (img.height * scale - H) / 2);
    dy = maxDrift * (2 * t - 1) * 0.7;
  }
  const dw = img.width * scale;
  const dh = img.height * scale;
  ctx.drawImage(img, (W - dw) / 2 + dx, (H - dh) / 2 + dy, dw, dh);
}

/**
 * Video Studio — a real, working tool in the sample's style.
 * Turns one still image into a short motion video (camera-style zoom/pan),
 * previewed on a canvas and exported as a .webm video file.
 * Everything runs in the visitor's own browser: the image is never
 * uploaded to a server. The video is made by the in-browser motion
 * engine, NOT by AI — the contributor's own Gemini key (shared pool
 * with the Metadata page) is only used for the optional motion
 * suggestion. Browsers can only record WebM, so MP4/MOV are shown
 * disabled with a plain note, never as a fake download.
 */
export default function MotionStudio() {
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

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const rafRef = useRef<number>(0);
  const startRef = useRef<number>(0);
  const recorderRef = useRef<MediaRecorder | null>(null);

  const [hasImage, setHasImage] = useState(false);
  const [imageName, setImageName] = useState("");
  const [imageDataUrl, setImageDataUrl] = useState("");
  const [sourceSize, setSourceSize] = useState<{ w: number; h: number } | null>(null);
  const [style, setStyle] = useState<MotionStyle>("zoom-in");
  const [duration, setDuration] = useState(10);
  const [fps, setFps] = useState<30 | 60>(30);
  const [resolution, setResolution] = useState<Resolution>("4k");
  const [qualityMbps, setQualityMbps] = useState(8);
  const [ratio, setRatio] = useState<Ratio>("16:9");
  const [previewZoom, setPreviewZoom] = useState(100);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [suggesting, setSuggesting] = useState(false);
  const [suggestion, setSuggestion] = useState("");

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [presets, setPresets] = useState<SavedPreset[]>([]);
  const [presetName, setPresetName] = useState("");
  const [presetMsg, setPresetMsg] = useState("");

  // Sequential render queue: renders run one at a time, in order.
  const [jobs, setJobs] = useState<RenderJob[]>([]);
  const activeJobRef = useRef<string | null>(null);
  const jobCounterRef = useRef(0);
  const isRendering = jobs.some((j) => j.status === "rendering");
  const activeCount = jobs.filter((j) => j.status === "rendering").length;
  const queuedCount = jobs.filter((j) => j.status === "queued").length;

  // Export format: WebM always works. MP4 is offered only when this
  // browser can actually record it (checked at runtime). MOV can never
  // be produced by a browser, so it stays off.
  const [format, setFormat] = useState<"webm" | "mp4">("webm");
  const [mp4Mime, setMp4Mime] = useState("");
  const mp4Supported = mp4Mime !== "";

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
          break;
        }
      } catch {
        // Ignore — MP4 simply stays off in this browser.
      }
    }
  }, []);

  const previewDims = RATIO_DIMS[ratio];
  const res = getResolution(resolution);
  // Procedural backgrounds are drawn at any size, so 4K is always available for them.
  const can4k = isProceduralStyle(style) || (sourceSize !== null && sourceSize.w >= 1920 && sourceSize.h >= 1080);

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
      drawMotionFrame(ctx, img, previewDims.w, previewDims.h, style, t);
    },
    [previewDims, style]
  );

  const stopLoop = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = 0;
    setPlaying(false);
  }, []);

  // Live preview: the motion cycles every 3 seconds and repeats until paused.
  const playLoop = useCallback(() => {
    stopLoop();
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (!imgRef.current && !isProceduralStyle(style)) return;
    startRef.current = performance.now() - progress * PREVIEW_LOOP_S * 1000;
    setPlaying(true);
    const tick = (now: number) => {
      const t = ((now - startRef.current) / (PREVIEW_LOOP_S * 1000)) % 1;
      drawPreview(t);
      setProgress(t);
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
    },
    [stopLoop]
  );
  useEffect(() => {
    drawPreview(0);
  }, [drawPreview, hasImage, ratio]);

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
        setImageName(name);
        setImageDataUrl(src);
        setSourceSize({ w: img.width, h: img.height });
        setError("");
        setProgress(0);
        setSuggestion("");
        if (resolution === "4k" && !(img.width >= 1920 && img.height >= 1080)) {
          setResolution("1080p");
        }
        drawPreview(0);
      };
      img.onerror = () => setError("That image could not be read. Please try a JPG, PNG or WebP file.");
      img.src = src;
    },
    [drawPreview, resolution]
  );

  const loadFile = (file: File) => {
    if (file.type.startsWith("video/")) {
      setError("Video files are not supported yet — motion is applied to still images (JPG, PNG or WebP).");
      return;
    }
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("Please choose a JPG, PNG or WebP image.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") loadImage(reader.result, file.name);
    };
    reader.onerror = () => setError("That file could not be read. Please try again.");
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
      setError("No image found on the clipboard — copy an image first, then paste.");
    } catch {
      setError("Your browser blocked clipboard access. Click the drop area and press Ctrl+V (Cmd+V on Mac) to paste.");
    }
  };

  const useRandomImage = () => {
    const sample = makeSampleImage();
    if (!sample.dataUrl) {
      setError("The sample image could not be made. Please upload your own image.");
      return;
    }
    loadImage(sample.dataUrl, "Random sample image");
  };

  const suggestMotion = async () => {
    if (!hasImage || !imageDataUrl || suggesting) return;
    if (!gemini.keySaved) {
      setKeyOpen(true);
      setError("Add your own Gemini API key first — it stays in this browser. The key setup opened for you.");
      return;
    }
    setSuggesting(true);
    setError("");
    setSuggestion("");
    try {
      const image = await prepareForApi(imageDataUrl);
      const instruction = [
        "You are a stock-video editor. Look at this still image and choose the best camera motion to turn it into a short stock video clip.",
        "Available motion styles (use exactly one of these ids): zoom-in, zoom-out, pan-left, pan-right, zoom-pan, drift, starfield, bargraph. (starfield and bargraph are animated backgrounds — the image is placed over the background.)",
        "Available durations in seconds: 5, 10, 15, 30.",
        "Reply in exactly this format and nothing else:",
        "Style: <one style id>",
        "Duration: <one number>",
        "Reason: <one short sentence>",
      ].join("\n");
      const result = await callGeminiWithPool(gemini.keys, gemini.activeId, instruction, image);
      const styleMatch = result.text.match(/Style:\s*(zoom-in|zoom-out|pan-left|pan-right|zoom-pan|drift|starfield|bargraph)/i);
      const durationMatch = result.text.match(/Duration:\s*(\d+)/);
      const reasonMatch = result.text.match(/Reason:\s*(.+)/i);
      const pickedStyle = styleMatch?.[1]?.toLowerCase() as MotionStyle | undefined;
      const pickedDuration = durationMatch ? parseInt(durationMatch[1]!, 10) : NaN;
      if (pickedStyle && DURATIONS.includes(pickedDuration)) {
        setStyle(pickedStyle);
        setDuration(pickedDuration);
        setProgress(0);
        drawPreview(0);
        setSuggestion(
          `Gemini suggests ${TEMPLATES.find((t) => t.id === pickedStyle)?.name ?? pickedStyle}, ${pickedDuration}s` +
            (reasonMatch?.[1] ? ` — ${reasonMatch[1].trim()}` : "") +
            ` (used key ${result.usedKeyMasked}${result.rotated ? `, switched from ${result.rotatedFromMasked} on quota` : ""}). Applied — preview it, then Start Render.`
        );
      } else {
        setSuggestion(`Gemini replied, but its suggestion could not be applied as-is: ${result.text}`);
      }
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") {
        setError("The suggestion was stopped.");
      } else if (e instanceof TypeError) {
        setError("Could not reach Google — check your connection and try again.");
      } else {
        setError(e instanceof Error ? e.message : "The suggestion failed. Try again.");
      }
    } finally {
      setSuggesting(false);
    }
  };

  const savePreset = () => {
    const name = presetName.trim();
    if (!name) {
      setPresetMsg("Give the preset a name first.");
      return;
    }
    const next = [
      ...presets,
      { id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`, name, style, duration, fps, resolution },
    ];
    persistPresets(next);
    setPresetName("");
    setPresetMsg(`Preset "${name}" saved in this browser.`);
  };

  const applyPreset = (p: SavedPreset) => {
    setStyle(p.style);
    setDuration(p.duration);
    setFps(p.fps);
    setResolution(p.resolution);
    setProgress(0);
    setPresetMsg(`Applied preset "${p.name}".`);
    drawPreview(0);
  };

  /** Queues a render of the current image + settings. Renders run one at a time. */
  const enqueueRender = async () => {
    // Procedural backgrounds need no photo; camera styles still do.
    if ((!hasImage || !imageDataUrl) && !isProceduralStyle(style)) return;
    // Free-plan monthly limit: check fresh from the DB before queuing.
    // Paid users and the owner skip the gate entirely. When the usage
    // table is missing the gate stays open — the limit cannot work
    // until supabase-video-limit.sql is run.
    const check = await videoQuota.checkLimit();
    if (!check.allowed) {
      setError(`You have reached this month's free limit of ${check.limit} videos. It resets on the 1st of next month — upgrade to a paid plan for unlimited videos.`);
      return;
    }
    const r = getResolution(resolution);
    const n = ++jobCounterRef.current;
    const job: RenderJob = {
      id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
      label: `Render #${n} — ${TEMPLATES.find((t) => t.id === style)?.name ?? style}, ${duration}s, ${r.label}, ${format === "mp4" ? "MP4" : "WebM"}`,
      status: "queued",
      progress: 0,
      downloadUrl: "",
      error: "",
      settings: {
        style,
        duration,
        fps,
        w: r.w,
        h: r.h,
        format,
        qualityMbps,
      },
      imageDataUrl,
      imageName,
    };
    setJobs((prev) => [...prev, job]);
    setError("");
  };

  /** Renders one queued job, then the queue moves on to the next one. */
  const runJob = useCallback(
    async (job: RenderJob) => {
      const setJob = (patch: Partial<RenderJob>) =>
        setJobs((prev) => prev.map((j) => (j.id === job.id ? { ...j, ...patch } : j)));
      try {
        // Free-plan monthly limit, re-checked before each render, so a
        // queue stops the moment the quota is exhausted mid-queue
        // (e.g. 1 left, 3 queued → 1 renders, the rest fail here).
        const check = await videoQuota.checkLimit();
        if (!check.allowed) {
          setJob({ status: "failed", error: `Monthly free limit of ${check.limit} videos reached. It resets on the 1st of next month — upgrade to a paid plan for unlimited videos.` });
          return;
        }
        setJob({ status: "rendering", progress: 0 });
        // Procedural backgrounds render with no image; camera styles need one.
        const img: HTMLImageElement | null = job.imageDataUrl
          ? await new Promise<HTMLImageElement>((resolve, reject) => {
              const im = new Image();
              im.onload = () => resolve(im);
              im.onerror = () => reject(new Error("The queued image could not be read."));
              im.src = job.imageDataUrl;
            })
          : null;
        if (!img && !isProceduralStyle(job.settings.style)) {
          throw new Error("The queued image could not be read.");
        }
        const s = job.settings;
        const off = document.createElement("canvas");
        off.width = s.w;
        off.height = s.h;
        const octx = off.getContext("2d");
        const previewCanvas = canvasRef.current;
        const pctx = previewCanvas?.getContext("2d") ?? null;
        if (!octx) throw new Error("This browser cannot render video.");
        if (typeof MediaRecorder === "undefined" || !off.captureStream) {
          throw new Error("Sorry — this browser cannot record video. Please try Chrome or Edge.");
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
        const stream = off.captureStream(s.fps);
        const chunks: Blob[] = [];
        let recorder: MediaRecorder;
        try {
          recorder = mime
            ? new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: s.qualityMbps * 1_000_000 })
            : new MediaRecorder(stream);
        } catch {
          throw new Error("Sorry — this browser cannot record video. Please try Chrome or Edge.");
        }
        recorderRef.current = recorder;
        recorder.ondataavailable = (e) => {
          if (e.data.size) chunks.push(e.data);
        };
        const stopped = new Promise<void>((resolve) => {
          recorder.onstop = () => resolve();
        });
        recorder.start();
        await new Promise<void>((resolve) => {
          const start = performance.now();
          const tick = (now: number) => {
            const t = Math.min((now - start) / (s.duration * 1000), 1);
            drawMotionFrame(octx, img, s.w, s.h, s.style, t);
            if (pctx && previewCanvas) {
              drawMotionFrame(pctx, img, previewCanvas.width, previewCanvas.height, s.style, t);
            }
            setJob({ progress: t });
            if (t < 1) {
              rafRef.current = requestAnimationFrame(tick);
            } else {
              resolve();
            }
          };
          rafRef.current = requestAnimationFrame(tick);
        });
        if (recorder.state !== "inactive") recorder.stop();
        await stopped;
        const blob = new Blob(chunks, { type: s.format === "mp4" ? "video/mp4" : "video/webm" });
        const url = URL.createObjectURL(blob);
        setJob({ status: "done", progress: 1, downloadUrl: url });
        // Count this render exactly once, right after it succeeded —
        // only Free users are counted (paid/owner are unlimited and
        // recordOne() no-ops for them). A failed count never fails
        // the result.
        await videoQuota.recordOne();
        // The video downloads directly as soon as its render finishes.
        const a = document.createElement("a");
        a.href = url;
        a.download = s.format === "mp4" ? "team-it-motion-video.mp4" : "team-it-motion-video.webm";
        a.click();
      } catch (e) {
        setJob({ status: "failed", error: e instanceof Error ? e.message : "Rendering failed." });
      } finally {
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


  const visibleTemplates = TEMPLATES.filter((t) => {
    const q = search.trim().toLowerCase();
    return !q || t.name.toLowerCase().includes(q) || t.desc.toLowerCase().includes(q);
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
    <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900 text-slate-100 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 px-4 py-3 sm:px-6">
        <div>
          <p className="text-sm font-bold text-white">AI Motion Video Studio</p>
          <p className="mt-0.5 text-xs text-slate-400">
            Runs entirely in your browser. Your image is never uploaded — and the video is made by the motion engine, not AI.
          </p>
        </div>
        <span
          className={`rounded-full px-3 py-1 text-xs font-semibold ${
            isRendering ? "bg-cyan/20 text-cyan" : "bg-slate-800 text-slate-300"
          }`}
        >
          {isRendering ? "● Rendering…" : "Standby"}
        </span>
      </div>

      <PanelWorkspace
        id="video-studio"
        tone="dark"
        columns="lg:grid-cols-[360px_minmax(0,1fr)]"
        titles={["Upload, Keys & Templates", "Live Preview & Export"]}
      >
        {/* ---------- LEFT: upload, key pool, templates ---------- */}
        <div>
          <p className="text-sm font-semibold text-white">Upload Files</p>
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
            className="mt-2 cursor-pointer rounded-xl border border-dashed border-slate-600 bg-slate-950 px-4 py-8 text-center hover:border-cyan"
          >
            <p className="text-sm font-semibold text-slate-200">Drag image here, or click to browse</p>
            <p className="mt-1 text-xs text-slate-500">
              Supports JPG, PNG, WebP. Video files are not supported yet — motion is applied to still images.
            </p>
            <input
              id="vs-file-input"
              type="file"
              accept="image/jpeg,image/png,image/webp"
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
              Loaded: {imageName}
              {sourceSize ? ` (${sourceSize.w} × ${sourceSize.h})` : ""}
            </p>
          )}

          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={pasteFromClipboard}
              className="flex-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm font-semibold text-slate-200 hover:bg-slate-700"
            >
              Paste Image
            </button>
            <button
              type="button"
              onClick={useRandomImage}
              className="flex-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm font-semibold text-slate-200 hover:bg-slate-700"
            >
              Random Image
            </button>
          </div>

          {/* Gemini Key Pool — shared with the Metadata page */}
          <div className="mt-4 rounded-xl border border-slate-800 bg-slate-950 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold text-slate-200">
                Gemini Key Pool ({gemini.keys.length} {gemini.keys.length === 1 ? "Key" : "Keys"})
                {activeKey ? (
                  <span className="ml-2 font-normal text-slate-400">• Active: {maskKey(activeKey.key)}</span>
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
                {gemini.keySaved ? "Gemini Ready ✓" : "Set Gemini key"}
              </button>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              The same keys you manage on the Metadata page. Add as many of your own keys as you like — generation uses the
              Active key and switches on quota.
            </p>
          </div>
          <GeminiKeyModal gemini={gemini} mistral={mistral} provider={provider} onProviderChange={setProvider} open={keyOpen} onClose={() => setKeyOpen(false)} />

          {/* AI Motion Suggestion */}
          <div className="mt-4 rounded-xl border border-slate-800 bg-slate-950 p-3">
            <button
              type="button"
              onClick={suggestMotion}
              disabled={!hasImage || suggesting || isRendering}
              className="w-full rounded-lg bg-cyan px-4 py-2 text-sm font-semibold text-white hover:bg-cyan-dark disabled:opacity-50"
            >
              {suggesting ? "Asking Gemini…" : "✦ Suggest motion with Gemini"}
            </button>
            <p className="mt-2 text-xs leading-relaxed text-slate-500">
              Gemini looks at your image and suggests the best motion style and length. The video itself is still made by the
              motion engine — Gemini only suggests. Uses your own key from the pool above.
            </p>
            {suggestion && <p className="mt-2 rounded-lg bg-slate-900 px-3 py-2 text-xs leading-relaxed text-slate-300">{suggestion}</p>}
          </div>

          {/* Animation Templates */}
          <div className="mt-6">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-white">Animation Templates</p>
              <span className="rounded-full bg-slate-800 px-2 py-0.5 text-xs text-slate-300">{TEMPLATES.length}</span>
            </div>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search templates by name or style…"
              aria-label="Search templates"
              className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500"
            />
            <div className="mt-2 flex gap-2">
              {(["all", "canvas", "presets"] as Filter[]).map((f) => (
                <button key={f} type="button" onClick={() => setFilter(f)} aria-pressed={filter === f} className={chip(filter === f)}>
                  {f === "all" ? "All" : f === "canvas" ? "Canvas" : "Presets"}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  const random = TEMPLATES[Math.floor(Math.random() * TEMPLATES.length)]!;
                  setStyle(random.id);
                  setProgress(0);
                  drawPreview(0);
                }}
                className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:bg-slate-700"
              >
                Random
              </button>
            </div>

            {filter !== "presets" && (
              <div className="mt-3 grid grid-cols-2 gap-2">
                {visibleTemplates.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setStyle(t.id);
                      setProgress(0);
                      drawPreview(0);
                    }}
                    aria-pressed={style === t.id}
                    className={`rounded-xl border p-3 text-left ${
                      style === t.id ? "border-cyan bg-cyan/10" : "border-slate-800 bg-slate-950 hover:border-slate-600"
                    }`}
                  >
                    <p className="text-sm font-semibold text-white">{t.name}</p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-400">{t.desc}</p>
                    <span className="mt-2 inline-block rounded-full bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-slate-300">
                      Canvas
                    </span>
                  </button>
                ))}
                {visibleTemplates.length === 0 && (
                  <p className="col-span-2 text-xs text-slate-500">No template matches “{search}”.</p>
                )}
              </div>
            )}

            {filter !== "canvas" && (
              <div className="mt-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Your presets</p>
                <div className="mt-2 flex gap-2">
                  <input
                    type="text"
                    value={presetName}
                    onChange={(e) => setPresetName(e.target.value)}
                    placeholder="Preset name, e.g. Slow product zoom"
                    aria-label="Preset name"
                    className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500"
                  />
                  <button
                    type="button"
                    onClick={savePreset}
                    className="shrink-0 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm font-semibold text-slate-200 hover:bg-slate-700"
                  >
                    Save Preset
                  </button>
                </div>
                {presets.length === 0 ? (
                  <p className="mt-2 text-xs text-slate-500">
                    No presets saved yet — set a motion, duration, frame rate and resolution, then save it here. Presets stay in
                    this browser.
                  </p>
                ) : (
                  <ul className="mt-2 space-y-2">
                    {presets.map((p) => (
                      <li key={p.id} className="flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-950 px-3 py-2">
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
                          aria-label={`Delete preset ${p.name}`}
                          className="rounded-lg border border-slate-700 px-2 py-1 text-xs text-slate-400 hover:border-red-400/60 hover:text-red-300"
                        >
                          Delete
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
              LIVE PREVIEW
            </p>
            <span className="rounded-full bg-cyan/20 px-2 py-0.5 text-xs font-semibold text-cyan">3s loop</span>
            {selectedTemplate && <span className="rounded-full bg-slate-800 px-2 py-0.5 text-xs text-slate-300">{selectedTemplate.name}</span>}
            <div className="ml-auto flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-950 p-1" aria-label="Frame ratio">
              <span className="px-2 text-xs font-semibold text-slate-400">Frame</span>
              {(["16:9", "9:16", "1:1"] as Ratio[]).map((r) => (
                <button key={r} type="button" onClick={() => setRatio(r)} aria-pressed={ratio === r} className={chip(ratio === r)}>
                  {r}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-3 overflow-hidden rounded-xl border border-slate-800 bg-black">
            <canvas
              ref={canvasRef}
              width={previewDims.w}
              height={previewDims.h}
              className="mx-auto block h-auto max-h-[520px] w-auto max-w-full"
              style={{ transform: `scale(${previewZoom / 100})`, transformOrigin: "center top" }}
              aria-label="Motion video preview"
            />
          </div>
          {!hasImage && !isProceduralStyle(style) && (
            <p className="mt-2 text-sm text-slate-400">Choose an image, paste one, or try a random image to see your motion preview here.</p>
          )}
          {!hasImage && isProceduralStyle(style) && (
            <p className="mt-2 text-sm text-slate-400">
              No photo needed — this background is drawn by the motion engine. Add a photo to place it over the background.
            </p>
          )}

          <div className="mt-3 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => (playing ? stopLoop() : playLoop())}
              disabled={(!hasImage && !isProceduralStyle(style)) || isRendering}
              className="rounded-lg bg-navy px-5 py-2.5 text-sm font-semibold text-white hover:bg-navyDark disabled:opacity-50"
            >
              {playing ? "Pause preview" : "Play preview"}
            </button>
            <div className="min-w-0 flex-1">
              <div className="h-2 overflow-hidden rounded-full bg-slate-800" aria-hidden="true">
                <div className="h-full bg-cyan" style={{ width: `${Math.round(progress * 100)}%` }} />
              </div>
              <p className="mt-1 text-xs text-slate-400">
                {(progress * PREVIEW_LOOP_S).toFixed(1)}s / 3s loop
              </p>
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-400">
              Preview zoom
              <input
                type="range"
                min={50}
                max={150}
                step={5}
                value={previewZoom}
                onChange={(e) => setPreviewZoom(Number(e.target.value))}
                aria-label="Preview zoom"
                className="w-24 accent-cyan"
              />
              {previewZoom}%
            </label>
          </div>

          {/* Export to Video */}
          <div className="mt-6 rounded-xl border border-slate-800 bg-slate-950 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-bold text-white">Export to Video</p>
              <span className="rounded-full bg-slate-800 px-2 py-0.5 text-xs text-slate-300">
                {format === "mp4" ? "MP4" : "WebM"} • {res.dims} • {fps} FPS • {duration}s
              </span>
            </div>

            <div className="mt-4 grid gap-5 sm:grid-cols-2">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Duration (seconds) <span className="ml-1 normal-case text-rose-300">Min 5s for Stock</span>
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {DURATIONS.map((d) => (
                    <button key={d} type="button" onClick={() => setDuration(d)} aria-pressed={duration === d} className={bigBtn(duration === d)}>
                      {d}s
                    </button>
                  ))}
                </div>
                <label className="mt-2 flex items-center gap-2 text-xs text-slate-400">
                  Custom:
                  <input
                    type="number"
                    min={5}
                    max={60}
                    value={duration}
                    onChange={(e) => {
                      const v = parseInt(e.target.value, 10);
                      if (!Number.isNaN(v)) setDuration(Math.min(60, Math.max(5, v)));
                    }}
                    aria-label="Custom duration in seconds"
                    className="w-20 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-sm text-slate-100"
                  />
                  seconds
                </label>
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Resolution</p>
                <select
                  value={resolution}
                  onChange={(e) => setResolution(e.target.value as Resolution)}
                  aria-label="Export resolution"
                  className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100"
                >
                  {RESOLUTIONS.map((r) => (
                    <option key={r.id} value={r.id} disabled={r.id === "4k" && !can4k}>
                      {r.label}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-xs text-slate-500">
                  Output: {res.dims}
                  {!can4k && hasImage && sourceSize
                    ? ` — 4K needs a source of at least 1920 × 1080 (yours is ${sourceSize.w} × ${sourceSize.h}).`
                    : ""}
                </p>
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Framerate</p>
                <div className="mt-2 flex gap-2">
                  {([30, 60] as const).map((f) => (
                    <button key={f} type="button" onClick={() => setFps(f)} aria-pressed={fps === f} className={bigBtn(fps === f)}>
                      {f} FPS
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Format</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled
                    title="A browser cannot produce MOV — it can only record WebM (and MP4 on some browsers), so MOV stays off."
                    className="cursor-not-allowed rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-semibold text-slate-500 opacity-50"
                  >
                    MOV (QT)
                  </button>
                  <button
                    type="button"
                    disabled={!mp4Supported}
                    title={
                      mp4Supported
                        ? undefined
                        : "This browser cannot record MP4 — it can only record WebM, so MP4 stays off here."
                    }
                    onClick={() => setFormat("mp4")}
                    aria-pressed={format === "mp4"}
                    className={`${bigBtn(format === "mp4")} disabled:cursor-not-allowed disabled:opacity-40`}
                  >
                    MP4 (H.264)
                  </button>
                  <button type="button" onClick={() => setFormat("webm")} aria-pressed={format === "webm"} className={bigBtn(format === "webm")}>
                    WebM (VP9)
                  </button>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  WebM records in any browser. MP4 is offered only when this browser can record it; MOV cannot be produced in a
                  browser.
                </p>
              </div>
            </div>

            <div className="mt-5">
              <label className="flex items-center justify-between gap-3 text-xs font-semibold uppercase tracking-wide text-slate-400">
                Quality level ({qualityMbps} Mbps bitrate)
              </label>
              <input
                type="range"
                min={2}
                max={20}
                step={1}
                value={qualityMbps}
                onChange={(e) => setQualityMbps(Number(e.target.value))}
                aria-label="Video quality in megabits per second"
                className="mt-2 w-full accent-cyan"
              />
              <p className="text-xs text-slate-500">Higher bitrate = sharper video, bigger file.</p>
            </div>

            {error && <p className="mt-4 rounded-md bg-red-500/10 px-3 py-2 text-sm font-medium text-red-300">{error}</p>}

            <button
              type="button"
              onClick={enqueueRender}
              disabled={!hasImage && !isProceduralStyle(style)}
              className="mt-5 w-full rounded-xl bg-cyan px-5 py-4 text-base font-bold text-white hover:bg-cyan-dark disabled:opacity-50"
            >
              ▶  Start Render
            </button>
            <p className="mt-2 text-xs text-slate-500">
              Renders run one at a time, in order. Keep this tab visible while rendering. Each video downloads directly when
              its render finishes.
            </p>
            {/* Free-plan monthly video usage (paid plans are unlimited). */}
            {videoQuota.isFree && (
              <p className="mt-2 text-xs font-semibold text-slate-300">
                This month: {videoQuota.used === null ? "—" : videoQuota.used} / {videoQuota.limit} videos
              </p>
            )}
            {videoQuota.isFree && videoQuota.used !== null && videoQuota.used >= videoQuota.limit && (
              <p className="mt-1 text-xs text-slate-400">
                Free monthly limit reached —{" "}
                <Link href="/pricing" className="font-semibold text-cyan hover:underline">
                  upgrade to a paid plan for unlimited videos →
                </Link>
              </p>
            )}

            {/* Render Queue System (Sequential) */}
            <div className="mt-5 rounded-xl border border-slate-800 bg-slate-900 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold uppercase tracking-wide text-slate-300">Render Queue System (Sequential)</p>
                <span className="rounded-full bg-slate-800 px-2 py-0.5 text-xs text-slate-300">
                  {activeCount}/1 active{queuedCount > 0 ? ` • ${queuedCount} queued` : ""}
                </span>
              </div>
              {jobs.length === 0 ? (
                <p className="mt-2 text-xs text-slate-500">No renders in queue. Click Start Render to begin rendering.</p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {jobs.map((job) => (
                    <li key={job.id} className="rounded-lg border border-slate-800 bg-slate-950 px-3 py-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-100">{job.label}</span>
                        <span
                          className={`shrink-0 text-xs font-semibold ${
                            job.status === "done"
                              ? "text-emerald-300"
                              : job.status === "failed"
                                ? "text-red-300"
                                : job.status === "rendering"
                                  ? "text-cyan"
                                  : "text-slate-400"
                          }`}
                        >
                          {job.status === "rendering"
                            ? `Rendering… ${Math.round(job.progress * 100)}%`
                            : job.status === "done"
                              ? "Done ✓"
                              : job.status === "failed"
                                ? "Failed"
                                : "Queued"}
                        </span>
                      </div>
                      {job.status === "rendering" && (
                        <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-800" aria-hidden="true">
                          <div className="h-full bg-cyan" style={{ width: `${Math.round(job.progress * 100)}%` }} />
                        </div>
                      )}
                      {job.error && <p className="mt-1 text-xs font-medium text-red-300">{job.error}</p>}
                      {job.status === "done" && job.downloadUrl && (
                        <a
                          href={job.downloadUrl}
                          download={job.settings.format === "mp4" ? "team-it-motion-video.mp4" : "team-it-motion-video.webm"}
                          className="mt-2 inline-block rounded-lg bg-emerald-400 px-4 py-2 text-xs font-semibold text-slate-900 hover:opacity-90"
                        >
                          Download video ({job.settings.format === "mp4" ? ".mp4" : ".webm"}) ↓
                        </a>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <p className="mt-3 text-xs text-slate-500">
              Exported video is {res.dims}, {duration} seconds, {fps} FPS, {format === "mp4" ? "MP4" : "WebM"} — check the
              file before you submit it anywhere.
            </p>
          </div>
        </div>
      </PanelWorkspace>
    </div>
  );
}
