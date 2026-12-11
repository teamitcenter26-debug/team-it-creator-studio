/**
 * Video Studio — capability probe (CH-03, Gate 1 / P2).
 *
 * Before a render the studio measures what the machine can
 * actually draw, so the warning is a measured number, not a
 * guess. The probe draws 5 frames at the real export size (one
 * warm-up frame first, excluded from the measurement), takes the
 * MEDIAN draw time, and rates sustainability from the estimated
 * wall-clock multiple against the clip's real time:
 *
 *   sustainable      — est. wall ≤ 1.5× real time (draws keep up)
 *   slow-but-possible — est. wall ≤ 3× real time (AC-3's wall bar:
 *                      the scheduler stretches wall-clock, never
 *                      shortens the file, so the render finishes —
 *                      just slowly)
 *   not sustainable  — est. wall > 3× real time
 *
 * The probe runs for every tier/fps (CH-56 — it used to warn only
 * at 60 FPS / 4K, so the owner's failing 1440p/30 FPS renders got
 * no warning at all). A non-sustainable rating BLOCKS the queue
 * (CH-50): the render waits until the user chooses render-anyway
 * or a lower tier/fps; the choice is recorded. A failed probe
 * hides itself rather than blocking — no result means no gate.
 * The probe also checks the 500 MB in-tab blob budget (CH-30's
 * budget, estimated from bitrate × duration).
 *
 * Nothing here touches pricing, plans, quotas, or any other page.
 */

import type { ExportFormat, ExportTier } from "./renderConfig";

/** In-tab blob budget for finished videos (CH-30). */
export const RENDER_BLOB_BUDGET_BYTES = 500 * 1024 * 1024;
/** Probe frames per (tier, fps, format) — warm-up excluded (CH-03). */
export const PROBE_FRAMES = 5;

export type ProbeRating = "sustainable" | "slow-but-possible" | "not-sustainable";

export type RenderProbeResult = {
  /** Key the caller built from its settings (tier|ratio|fps|style|duration)
      so a result is only ever shown for the settings it measured. */
  key: string;
  tier: ExportTier;
  fps: 30 | 60;
  width: number;
  height: number;
  format: ExportFormat;
  durationSec: number;
  probeFrames: number;
  /** Warm-up draw, excluded from the median (ms). */
  warmupMs: number;
  /** Median of the 5 probe draws (ms) — the number the warning shows. */
  medianDrawMs: number;
  maxDrawMs: number;
  /** Slot length for the fps (ms): 33.3 at 30 FPS, 16.7 at 60 FPS. */
  slotMs: number;
  rating: ProbeRating;
  realtimeSec: number;
  /** Estimated wall-clock for the full render (seconds). */
  estimatedWallSec: number;
  /** estimatedWallSec / realtimeSec. */
  wallMultiple: number;
  bitrateMbps: number;
  /** Estimated finished-file size (bytes, bitrate × duration). */
  blobBytesEstimate: number;
  blobWithinBudget: boolean;
  blobBudgetBytes: number;
  deviceMemoryGb: number | null;
  hardwareConcurrency: number | null;
  /** One-line human summary, shown next to the FPS / 4K controls. */
  summary: string;
};

export type ProbeChoice =
  | "render-anyway"
  | "switch-30"
  | "retry-1440p"
  | "retry-1080p";

export type ProbeDecision = {
  key: string;
  choice: ProbeChoice;
  /** ISO timestamp of the choice. */
  at: string;
  rating: ProbeRating;
  medianDrawMs: number;
  tier: ExportTier;
  fps: 30 | 60;
};

const PROBE_DECISIONS_KEY = "itcs_probe_decisions_v1";
const MAX_STORED_DECISIONS = 50;

/**
 * Rate a median draw time: the scheduler paces frames to their slot,
 * so a render's wall-clock is totalFrames × max(median, slot) — a
 * slow draw stretches the wall, never shortens the file.
 */
export function rateProbeDraw(
  medianDrawMs: number,
  fps: number,
  durationSec: number,
): { rating: ProbeRating; estimatedWallSec: number; wallMultiple: number } {
  const slotMs = 1000 / fps;
  const totalFrames = Math.max(1, Math.round(durationSec * fps));
  const estimatedWallSec = (totalFrames * Math.max(medianDrawMs, slotMs)) / 1000;
  const wallMultiple = estimatedWallSec / Math.max(1, durationSec);
  const rating: ProbeRating =
    wallMultiple <= 1.5
      ? "sustainable"
      : wallMultiple <= 3
        ? "slow-but-possible"
        : "not-sustainable";
  return { rating, estimatedWallSec, wallMultiple };
}

/** Estimated finished-file bytes from bitrate × duration. */
export function estimateBlobBytes(bitrateMbps: number, durationSec: number): number {
  return Math.round(((bitrateMbps * 1_000_000) / 8) * durationSec);
}

/** 500 MB in-tab blob-budget check (CH-30). */
export function checkBlobBudget(
  estimatedBytes: number,
  usedBytes = 0,
): { withinBudget: boolean; budgetBytes: number; totalBytes: number } {
  const totalBytes = estimatedBytes + usedBytes;
  return {
    withinBudget: totalBytes <= RENDER_BLOB_BUDGET_BYTES,
    budgetBytes: RENDER_BLOB_BUDGET_BYTES,
    totalBytes,
  };
}

export type RunRenderProbeOptions = {
  key: string;
  tier: ExportTier;
  fps: 30 | 60;
  width: number;
  height: number;
  format: ExportFormat;
  durationSec: number;
  /** Target bitrate, megabits per second. Default 8. */
  bitrateMbps?: number;
  /** Bytes already held by finished jobs (blob budget input). Default 0. */
  usedBlobBytes?: number;
  /** Draw one probe frame. `t01` 0..1, `index` 0..4. */
  drawFrame: (ctx: CanvasRenderingContext2D, t01: number, index: number) => void;
};

/**
 * Run the capability probe: 1 warm-up draw (excluded) + 5 measured
 * draws at the real export size, median taken. Never throws for a
 * slow machine — a slow draw is a measurement, not an error. Throws
 * only when this browser cannot render at all (no 2d context).
 */
export async function runRenderProbe(
  opts: RunRenderProbeOptions,
): Promise<RenderProbeResult> {
  const bitrateMbps = opts.bitrateMbps ?? 8;
  const off = document.createElement("canvas");
  off.width = opts.width;
  off.height = opts.height;
  const ctx = off.getContext("2d");
  if (!ctx) throw new Error("This browser cannot render video, so the capability probe cannot run.");
  const slotMs = 1000 / opts.fps;

  // Warm-up: compile shaders / lay out the frame once, excluded.
  // The 1×1 readback forces the canvas to rasterize — without it the
  // timed draws only record ops (deferred rasterization) and the
  // probe measures ~0.5 ms even for a 64 ms frame (CH-56: headless
  // probe read 0.6 ms at 720p / 0.3 ms at 4K/60 while the same
  // finchart draw costs 10.7 ms / 64 ms with a readback). A probe
  // that cannot see draw cost can never warn, so the gate is blind.
  const warmStart = performance.now();
  opts.drawFrame(ctx, 0, -1);
  ctx.getImageData(0, 0, 1, 1);
  const warmupMs = performance.now() - warmStart;
  // Let the browser breathe between draws so the probe measures
  // drawing, not main-thread queueing.
  await new Promise((r) => setTimeout(r, 0));

  const times: number[] = [];
  for (let i = 0; i < PROBE_FRAMES; i++) {
    const start = performance.now();
    opts.drawFrame(ctx, (i + 0.5) / PROBE_FRAMES, i);
    ctx.getImageData(0, 0, 1, 1);
    times.push(performance.now() - start);
    await new Promise((r) => setTimeout(r, 0));
  }
  const sorted = [...times].sort((a, b) => a - b);
  const medianDrawMs = sorted[Math.floor(sorted.length / 2)] ?? 0;
  const maxDrawMs = sorted[sorted.length - 1] ?? 0;
  const { rating, estimatedWallSec, wallMultiple } = rateProbeDraw(
    medianDrawMs,
    opts.fps,
    opts.durationSec,
  );
  const blobBytesEstimate = estimateBlobBytes(bitrateMbps, opts.durationSec);
  const budget = checkBlobBudget(blobBytesEstimate, opts.usedBlobBytes ?? 0);
  const nav = typeof navigator !== "undefined" ? navigator : null;
  const deviceMemoryGb =
    nav && typeof (nav as Navigator & { deviceMemory?: unknown }).deviceMemory === "number"
      ? ((nav as Navigator & { deviceMemory: number }).deviceMemory as number)
      : null;
  const hardwareConcurrency =
    nav && typeof nav.hardwareConcurrency === "number" ? nav.hardwareConcurrency : null;
  const estWall = Math.round(estimatedWallSec);
  const summary =
    `Probe: median draw ${medianDrawMs.toFixed(1)} ms/frame at ${opts.width}×${opts.height}, ${opts.fps} FPS ` +
    `(${rating === "sustainable" ? "sustainable" : rating === "slow-but-possible" ? "slow but possible" : "not sustainable"} — ` +
    `est. wall ${estWall}s for a ${opts.durationSec}s clip, ${wallMultiple.toFixed(1)}× real time). ` +
    `Est. file ${(blobBytesEstimate / 1_000_000).toFixed(1)} MB of the 500 MB budget` +
    `${budget.withinBudget ? "" : " — OVER BUDGET"}.`;
  return {
    key: opts.key,
    tier: opts.tier,
    fps: opts.fps,
    width: opts.width,
    height: opts.height,
    format: opts.format,
    durationSec: opts.durationSec,
    probeFrames: PROBE_FRAMES,
    warmupMs,
    medianDrawMs,
    maxDrawMs,
    slotMs,
    rating,
    realtimeSec: opts.durationSec,
    estimatedWallSec,
    wallMultiple,
    bitrateMbps,
    blobBytesEstimate,
    blobWithinBudget: budget.withinBudget,
    blobBudgetBytes: budget.budgetBytes,
    deviceMemoryGb,
    hardwareConcurrency,
    summary,
  };
}

/** Record the user's probe choice (CH-50) — kept in this browser. */
export function recordProbeDecision(decision: ProbeDecision): void {
  try {
    if (typeof localStorage === "undefined") return;
    const raw = localStorage.getItem(PROBE_DECISIONS_KEY);
    const list: ProbeDecision[] = raw ? (JSON.parse(raw) as ProbeDecision[]) : [];
    const next = [decision, ...list.filter((d) => d.key !== decision.key)].slice(0, MAX_STORED_DECISIONS);
    localStorage.setItem(PROBE_DECISIONS_KEY, JSON.stringify(next));
  } catch {
    // Storage unavailable — the in-memory state still holds the choice.
  }
}

/** Read recorded probe choices (newest first). */
export function readProbeDecisions(): ProbeDecision[] {
  try {
    if (typeof localStorage === "undefined") return [];
    const raw = localStorage.getItem(PROBE_DECISIONS_KEY);
    if (!raw) return [];
    const list = JSON.parse(raw) as ProbeDecision[];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

/** The recorded choice for one probe key, if the user already made one. */
export function probeDecisionFor(key: string): ProbeDecision | undefined {
  return readProbeDecisions().find((d) => d.key === key);
}
