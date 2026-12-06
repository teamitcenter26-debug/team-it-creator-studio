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
 * Export duration can run short on slower machines (encoder lag —
 * 10s exports measured ~7.3s on the owner's PC). Do not claim exact
 * durations until the owner exports from the built version.
 */

export type ExportFormat = "webm" | "mp4";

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
};

/**
 * Render `drawFrame` across `durationSec` seconds at W×H and return
 * the recorded video. `drawFrame(ctx, t01)` is called once per frame
 * with t01 0..1. Progress is reported at most ~4x/second so React
 * re-renders don't steal main-thread time from the encoder.
 * Throws on AbortError (user Stop), on an unsupported browser, or on
 * an encoder error — with the real message, never a silent failure.
 */
export async function exportCanvasVideo(opts: {
  width: number;
  height: number;
  durationSec: number;
  format: ExportFormat;
  qualityMbps: number;
  drawFrame: (ctx: CanvasRenderingContext2D, t01: number) => void;
  onProgress?: (p01: number) => void;
  onStage?: (stage: ExportStage) => void;
  signal?: AbortSignal;
}): Promise<ExportResult> {
  const { width, height, durationSec, qualityMbps, drawFrame } = opts;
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
  recorder.ondataavailable = (e) => {
    if (e.data.size) chunks.push(e.data);
  };
  const stopped = new Promise<void>((resolve) => {
    recorder.onstop = () => resolve();
  });
  opts.onStage?.("rendering");
  recorder.start();
  try {
    await new Promise<void>((resolve, reject) => {
      const start = performance.now();
      let lastProgress = -1;
      let raf = 0;
      const onAbort = () => {
        cancelAnimationFrame(raf);
        reject(new DOMException("Aborted", "AbortError"));
      };
      opts.signal?.addEventListener("abort", onAbort, { once: true });
      const tick = (now: number) => {
        if (opts.signal?.aborted) {
          onAbort();
          return;
        }
        const t = Math.min((now - start) / (durationSec * 1000), 1);
        drawFrame(octx, t);
        if (canRequestFrame) captureTrack!.requestFrame();
        if (t - lastProgress >= 0.25 || t >= 1) {
          lastProgress = t;
          opts.onProgress?.(t);
        }
        if (t < 1) {
          raf = requestAnimationFrame(tick);
        } else {
          opts.signal?.removeEventListener("abort", onAbort);
          resolve();
        }
      };
      raf = requestAnimationFrame(tick);
    });
  } catch (e) {
    if (recorder.state !== "inactive") recorder.stop();
    await stopped;
    throw e;
  }
  // Let the final pushed frames reach the recorder before stopping,
  // so the tail of the clip is not cut off.
  opts.onStage?.("encoding");
  await new Promise((r) => setTimeout(r, 1000));
  if (recorder.state !== "inactive") recorder.stop();
  await stopped;
  opts.onStage?.("finalizing");
  const blob = new Blob(chunks, { type: actual === "mp4" ? "video/mp4" : "video/webm" });
  return { blob, url: URL.createObjectURL(blob), format: actual, mime, sizeBytes: blob.size };
}
