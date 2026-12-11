/**
 * Client-side video export for the Image-to-Motion mode.
 *
 * Offscreen canvas -> captureStream(0) + requestFrame() ->
 * MediaRecorder — the same deterministic pattern as MotionStudio's
 * runJob (one frame per drawn frame, real-time timestamps), so the
 * export is a real video file, never a renamed one. MP4 when the
 * browser can record it, otherwise WebM — the caller is told which
 * format actually came out, honestly.
 *
 * CH-46 (Gate 1 / P1): the rAF wall-clock loop is replaced by the
 * frame-index scheduler (CH-01), so exactly duration × fps frames are
 * drawn — one per slot, never skipped. The encoder flush is MEASURED,
 * not assumed: after stop() we wait for onstop AND the final
 * dataavailable chunk, and fail loudly if none arrives within 5 s.
 *
 * Export duration can run short on slower machines (encoder lag —
 * 10s exports measured ~7.3s on the owner's PC). Do not claim exact
 * durations until the owner exports from the built version. The
 * verifier (CH-02) now measures every finished file before the job
 * may be marked Done.
 */

import { runFrameScheduler, type SchedulerStats } from "./renderScheduler";
import type { ExportSettings } from "./renderConfig";
import { MOV_NOT_AVAILABLE_REASON } from "./webcodecsExport";

export type ExportFormat = "webm" | "mp4" | "mov";

const MP4_CANDIDATES = [
  'video/mp4;codecs="avc1.42E01E,mp4a.40.2"',
  'video/mp4;codecs="avc1.42E01E"',
  "video/mp4",
];

const WEBM_CANDIDATES = ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"];

/** MP4 mime this browser can record, or "" when MP4 is unavailable. */
export function detectMp4Mime(): string {
  if (typeof MediaRecorder === "undefined") return "";
  for (const m of MP4_CANDIDATES) {
    try {
      if (MediaRecorder.isTypeSupported(m)) return m;
    } catch {
      // Ignore — MP4 simply stays off in this browser.
    }
  }
  return "";
}

function pickMime(format: ExportFormat): { mime: string; actual: ExportFormat } {
  if (typeof MediaRecorder === "undefined") return { mime: "", actual: format };
  if (format === "mp4") {
    const mp4 = detectMp4Mime();
    if (mp4) return { mime: mp4, actual: "mp4" };
    // MP4 was asked for but this browser cannot record it — fall
    // back to WebM and say so in the result.
  }
  const webm = WEBM_CANDIDATES.find((m) => {
    try {
      return MediaRecorder.isTypeSupported(m);
    } catch {
      return false;
    }
  });
  return { mime: webm ?? "", actual: "webm" };
}

export type ExportStage = "rendering" | "encoding" | "finalizing";

export type ExportResult = {
  blob: Blob;
  url: string;
  format: ExportFormat;
  mime: string;
  sizeBytes: number;
  /** The fps the scheduler enforced (echoed for the verifier). */
  fps: number;
  /** Scheduler stats: frames drawn, slow draws, wall-clock. */
  scheduler: SchedulerStats;
  /** The ExportSettings snapshot the caller passed, echoed back. */
  settings?: ExportSettings;
};

/**
 * Measured encoder flush (CH-46, shared with MotionStudio.runJob).
 * The recorder's onstop firing is not proof the file is complete —
 * the final dataavailable chunk must arrive too. Call noteChunk()
 * from ondataavailable, requestStop() instead of recorder.stop(),
 * then await waitForFlush(): it resolves only when onstop has fired
 * AND a chunk arrived after stop() was requested, and rejects loudly
 * when no final chunk arrives within `timeoutMs` of stop().
 * waitForDrain() is the step before stop(): with a timeslice the
 * encoder delivers chunks while it works, so waiting for 600 ms of
 * quiet means its backlog is drained and stop() will not cut the tail.
 */
export type RecorderFlushTracker = {
  noteChunk: () => void;
  /** Wait until the encoder has gone quiet (no chunk for `quietMs`),
      capped at `capMs` — the drain before stop(). Resolves at once
      when no chunk has arrived yet; the flush check stays the backstop. */
  waitForDrain: (quietMs?: number, capMs?: number) => Promise<void>;
  requestStop: () => void;
  waitForFlush: () => Promise<void>;
};

export function createRecorderFlushTracker(
  recorder: MediaRecorder,
  timeoutMs = 5000,
): RecorderFlushTracker {
  let lastChunkAt = -1;
  let stopRequestedAt = -1;
  let stopped = false;
  recorder.addEventListener(
    "stop",
    () => {
      stopped = true;
    },
    { once: true },
  );
  return {
    noteChunk() {
      lastChunkAt = performance.now();
    },
    async waitForDrain(quietMs = 1000, capMs = 15_000) {
      if (lastChunkAt < 0) return;
      const deadline = performance.now() + capMs;
      for (;;) {
        if (performance.now() - lastChunkAt >= quietMs) return;
        if (performance.now() > deadline) return;
        await new Promise((r) => setTimeout(r, 100));
      }
    },
    requestStop() {
      stopRequestedAt = performance.now();
      if (recorder.state !== "inactive") recorder.stop();
    },
    async waitForFlush() {
      const startedWaitingAt = stopRequestedAt > 0 ? stopRequestedAt : performance.now();
      const deadline = startedWaitingAt + timeoutMs;
      for (;;) {
        if (stopped && stopRequestedAt > 0 && lastChunkAt >= stopRequestedAt) return;
        if (performance.now() > deadline) {
          throw new Error(
            "Encoder flush failed: no final video data arrived within 5 s of stop() — the file may be truncated, so it was not kept.",
          );
        }
        await new Promise((r) => setTimeout(r, 50));
      }
    },
  };
}

/**
 * Render `drawFrame` across `durationSec` seconds at W×H and return
 * the recorded video. `drawFrame(ctx, t01)` is called once per frame
 * with t01 0..1, paced by the frame-index scheduler (CH-01) at exactly
 * `fps` frames per second of requested duration. Progress is reported
 * at most ~4x/second so React re-renders don't steal main-thread time
 * from the encoder.
 * Throws on AbortError (user Stop), on an unsupported browser, or on
 * an encoder error — with the real message, never a silent failure.
 *
 * `fps` defaults to 30 so the existing Image-to-Motion caller (not in
 * the P1 scope) keeps compiling; MotionStudio passes its fps
 * explicitly. MOV is rejected honestly: no MOV muxer exists until
 * the P1-B spike passes, and an extension rename is forbidden.
 */
export async function exportCanvasVideo(opts: {
  width: number;
  height: number;
  durationSec: number;
  format: ExportFormat;
  qualityMbps: number;
  fps?: 30 | 60;
  /** ExportSettings snapshot for this render (echoed in the result). */
  settings?: ExportSettings;
  drawFrame: (ctx: CanvasRenderingContext2D, t01: number) => void;
  onProgress?: (p01: number) => void;
  onStage?: (stage: ExportStage) => void;
  signal?: AbortSignal;
}): Promise<ExportResult> {
  const { width, height, durationSec, qualityMbps, drawFrame } = opts;
  const fps = opts.fps ?? 30;
  if (opts.format === "mov") {
    // One canonical wording (CH-48): the MOV path is built in P1-B
    // but the muxer package is pending Gate 2 approval and the spike
    // has not run, so MOV is honestly unavailable — never a rename.
    throw new Error(MOV_NOT_AVAILABLE_REASON);
  }
  if (typeof MediaRecorder === "undefined") {
    throw new Error("Sorry — this browser cannot record video. Please try Chrome or Edge.");
  }
  const off = document.createElement("canvas");
  off.width = width;
  off.height = height;
  const octx = off.getContext("2d");
  if (!octx) throw new Error("This browser cannot render video.");
  if (!off.captureStream) {
    throw new Error("Sorry — this browser cannot record video. Please try Chrome or Edge.");
  }
  const { mime, actual } = pickMime(opts.format);
  const stream = off.captureStream(0);
  const captureTrack = stream.getVideoTracks()[0] as CanvasCaptureMediaStreamTrack | undefined;
  const canRequestFrame = !!captureTrack && typeof captureTrack.requestFrame === "function";
  const chunks: Blob[] = [];
  let recorder: MediaRecorder;
  try {
    recorder = mime
      ? new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: qualityMbps * 1_000_000 })
      : new MediaRecorder(stream);
  } catch {
    throw new Error("Sorry — this browser cannot record video. Please try Chrome or Edge.");
  }
  const flush = createRecorderFlushTracker(recorder);
  recorder.ondataavailable = (e) => {
    if (e.data.size) {
      chunks.push(e.data);
      flush.noteChunk();
    }
  };
  // CH-56: fail fast on encoder errors — without this, a dead
  // recorder is silent: the scheduler keeps drawing into it and the
  // export surfaces as a truncated file instead of the encoder's
  // real error. The draw callback below throws the recorded error
  // on the next frame.
  let recorderError: Error | null = null;
  recorder.onerror = (ev) => {
    const detail =
      (ev as { error?: { message?: string; name?: string } }).error?.message ??
      (ev as { error?: { name?: string } }).error?.name ??
      "unknown error";
    recorderError = new Error(`Video encoder error: ${detail} — no file was saved. Try 1080p / 30 FPS.`);
  };
  opts.onStage?.("rendering");
  // 250 ms timeslice: chunks arrive while the encoder works, so the
  // drain wait below can see the encoder go quiet. Without a
  // timeslice, data only arrives at stop() and a backed-up encoder
  // silently drops the tail of the file.
  recorder.start(250);
  let schedulerStats: SchedulerStats;
  try {
    let lastProgress = -1;
    schedulerStats = await runFrameScheduler(
      {
        durationSec,
        fps,
        mode: "image-to-motion",
        signal: opts.signal,
        chunkFrames: width >= 3840 || height >= 3840 ? 60 : 150,
        onProgress: (drawn, total) => {
          const p = drawn / total;
          if (p - lastProgress >= 0.25 || p >= 1) {
            lastProgress = p;
            opts.onProgress?.(p);
          }
        },
      },
      (index, t01) => {
        void index;
        // CH-56: fail fast if the encoder already errored.
        if (recorderError) throw recorderError;
        drawFrame(octx, t01);
        if (canRequestFrame) captureTrack!.requestFrame();
      },
    );
  } catch (e) {
    if (recorder.state !== "inactive") recorder.stop();
    try {
      await flush.waitForFlush();
    } catch {
      // The render already failed — the flush error must not mask it.
    }
    throw e;
  }
  // Let the encoder drain its backlog before stopping: on a slow
  // machine the encoder lags behind the canvas, and stopping too
  // early drops the last second of the export. The drain waits until
  // no chunk has arrived for 1 s (cap 15 s).
  opts.onStage?.("encoding");
  await flush.waitForDrain();
  flush.requestStop();
  // Measured flush (CH-46): onstop AND the final chunk, or fail loudly.
  await flush.waitForFlush();
  opts.onStage?.("finalizing");
  const blob = new Blob(chunks, { type: actual === "mp4" ? "video/mp4" : "video/webm" });
  return {
    blob,
    url: URL.createObjectURL(blob),
    format: actual,
    mime,
    sizeBytes: blob.size,
    fps,
    scheduler: schedulerStats,
    settings: opts.settings,
  };
}
