/**
 * Video Studio — frame-index scheduler (CH-01, Gate 1 / P1).
 *
 * The core fix for the FPS defect (30 FPS selected produced ~5.75 FPS
 * files) and the 4K collapse (5 s requested → 0.62 s file, 7 frames).
 *
 * The old engines paced by wall-clock `requestAnimationFrame`: a slow
 * frame simply never got drawn, so the file came back short and nobody
 * measured it. This scheduler paces by FRAME INDEX instead:
 *
 *   totalFrames = duration × fps
 *   frame i is drawn at t = i / (totalFrames − 1)  (Classic)
 *                    or i / totalFrames            (Image-to-Motion)
 *
 * One frame per slot, never skipped. Frames are paced to their slot
 * time (i / fps seconds after the start), so the recorder receives
 * frames at the selected rate and the file duration matches the
 * request. A slow draw lengthens the wall-clock — it never shortens
 * the file: the next frame is drawn immediately (catch-up, no skip)
 * and the overrun is recorded in the stats, where the verifier
 * (CH-02) can see the file came out long instead of short.
 *
 * Shared by both engines (Classic via MotionStudio.runJob, Image-to-
 * Motion via motionExport.exportCanvasVideo).
 */

export type SchedulerMode = "classic" | "image-to-motion";

export type SchedulerStats = {
  /** Frames the scheduler was asked to draw (duration × fps). */
  totalFrames: number;
  /** Frames actually drawn — always equal to totalFrames unless aborted. */
  framesDrawn: number;
  /** Always 0: the scheduler never skips a slot. Kept so a future
      reader can tell "skipped" from "never attempted". */
  framesSkipped: number;
  /** Frames whose draw took longer than the per-frame budget. */
  slowFrames: number;
  /** Slowest single draw, milliseconds. */
  maxDrawMs: number;
  /** Median draw time, milliseconds (slow-draw guard input). */
  medianDrawMs: number;
  /** Wall-clock from first to last frame, milliseconds. */
  wallClockMs: number;
};

/** Exact frame count for a render: duration × fps, at least 1. */
export function frameCountFor(durationSec: number, fps: number): number {
  return Math.max(1, Math.round(durationSec * fps));
}

/**
 * Normalised time t (0..1) for frame `index` of `totalFrames`.
 * Classic sweeps the full 0..1 range inclusive (last frame is t = 1);
 * Image-to-Motion uses i / totalFrames so the loop wraps cleanly.
 */
export function frameTime01(
  index: number,
  totalFrames: number,
  mode: SchedulerMode,
): number {
  if (totalFrames <= 1) return 0;
  return mode === "classic"
    ? index / (totalFrames - 1)
    : index / totalFrames;
}

export type RunSchedulerOptions = {
  durationSec: number;
  fps: number;
  mode: SchedulerMode;
  /** AbortSignal: aborting rejects with an AbortError, mid-frame safe. */
  signal?: AbortSignal;
  /**
   * Per-frame time budget in ms. A draw slower than this counts as a
   * slow frame (recorded, never skipped). Default: 8× the slot length,
   * floored at 250 ms.
   */
  frameBudgetMs?: number;
  /**
   * Chunk size for long renders (4K): after every `chunkFrames`
   * frames the scheduler takes an extra macrotask yield so the encoder
   * and the browser get main-thread time. Default 150.
   */
  chunkFrames?: number;
  /** Progress callback (drawn, total) — callers throttle UI updates. */
  onProgress?: (drawn: number, total: number) => void;
};

const sleep = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Draw every frame in index order. `draw(index, t01)` is called once
 * per slot; it may be sync or async. Resolves with stats; rejects
 * with an AbortError when `signal` aborts.
 */
export async function runFrameScheduler(
  opts: RunSchedulerOptions,
  draw: (index: number, t01: number) => void | Promise<void>,
): Promise<SchedulerStats> {
  const totalFrames = frameCountFor(opts.durationSec, opts.fps);
  const slotMs = 1000 / opts.fps;
  const budgetMs = opts.frameBudgetMs ?? Math.max(250, slotMs * 8);
  const chunkFrames = Math.max(1, opts.chunkFrames ?? 150);
  const drawTimes: number[] = [];
  let slowFrames = 0;
  let maxDrawMs = 0;

  const start = performance.now();
  const throwIfAborted = () => {
    if (opts.signal?.aborted) {
      throw new DOMException("Aborted", "AbortError");
    }
  };

  for (let i = 0; i < totalFrames; i++) {
    throwIfAborted();
    // Pace to the slot time: frame i is due at start + i × slotMs.
    // A fast machine waits here (yielding to the encoder); a slow
    // machine arrives late and draws immediately — never skipping.
    const dueAt = start + i * slotMs;
    const waitMs = dueAt - performance.now();
    if (waitMs > 0) await sleep(waitMs);
    throwIfAborted();

    const drawStart = performance.now();
    await draw(i, frameTime01(i, totalFrames, opts.mode));
    const drawMs = performance.now() - drawStart;
    drawTimes.push(drawMs);
    if (drawMs > maxDrawMs) maxDrawMs = drawMs;
    if (drawMs > budgetMs) slowFrames++;

    // Yield after every frame so the recorder/encoder runs between
    // draws. At a chunk boundary (4K discipline) take one extra
    // macrotask yield so the browser reclaims main-thread time
    // before the next chunk starts.
    await sleep(0);
    if ((i + 1) % chunkFrames === 0 && i + 1 < totalFrames) {
      await sleep(0);
    }
    opts.onProgress?.(i + 1, totalFrames);
  }

  const wallClockMs = performance.now() - start;
  const sorted = [...drawTimes].sort((a, b) => a - b);
  const medianDrawMs =
    sorted.length === 0 ? 0 : sorted[Math.floor(sorted.length / 2)] ?? 0;
  return {
    totalFrames,
    framesDrawn: totalFrames,
    framesSkipped: 0,
    slowFrames,
    maxDrawMs,
    medianDrawMs,
    wallClockMs,
  };
}
