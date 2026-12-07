/**
 * Video Studio — read-back export verification (CH-02, Gate 1 / P1).
 *
 * Runs on EVERY finished file before the job may be marked Done
 * (CH-52). It measures the file instead of trusting the UI: a file
 * that fails any check is "Incomplete", never Done, never
 * auto-downloaded, never shown as "Success".
 *
 * Measured, in order:
 *   1. container + codec from the file HEADER (never the extension):
 *      ftyp brand `qt  ` → MOV, `isom`/`mp42` → MP4; EBML DocType
 *      `webm` → WebM; `avc1` → H.264, `vp09`/`vp08` → VP9/VP8.
 *   2. duration from the <video> element (±0.5 s of the request).
 *   3. resolution from the <video> element (exact match).
 *   4. real fps: played back at 1× through a ~8 s window while
 *      `requestVideoFrameCallback` counts presented frames
 *      (presentedFrames / mediaTime). Fallback when rVFC never fires
 *      (paused-video behaviour is unproven, U-06): canvas-hash
 *      stepping at 1/fps over a 2 s window.
 *   5. dropped / duplicate frames: pixel hashes of sampled frames —
 *      consecutive identical hashes count as duplicates.
 *   6. black-frame sampling: mean luminance of each sampled frame.
 *   7. A/V match: our renders carry no audio track; an unexpected
 *      audio track is reported (not a failure — the renderers never
 *      add audio, so its presence means the blob is not ours).
 *
 * Frame-count estimate = measured fps × measured duration, rounded.
 * ffprobe remains the authority for exact frame counts (the harness,
 * CH-13, cross-checks client vs ffprobe within ±2%, AC-4).
 */

import type { ExportFormat } from "./renderConfig";

export type VerifyExpected = {
  durationSec: number;
  fps: number;
  width: number;
  height: number;
  format: ExportFormat;
};

export type VerificationResult = {
  passed: boolean;
  /** Human-readable reasons; empty when passed. */
  failures: string[];
  /** Measured duration in seconds (null when the file would not load). */
  durationSec: number | null;
  expectedDurationSec: number;
  /** Measured average fps (null when it could not be measured). */
  fpsMeasured: number | null;
  fpsMethod: "rvfc-playback" | "hash-stepping" | "unavailable";
  framesExpected: number;
  /** round(measured fps × measured duration); null when fps unknown. */
  framesEstimated: number | null;
  width: number | null;
  height: number | null;
  container: "mp4" | "mov" | "webm" | "unknown";
  codec: "h264" | "vp8" | "vp9" | "unknown";
  /** Fraction of sampled frames that are (near-)black, 0..1. */
  blackFrameFraction: number;
  sampledFrames: number;
  distinctSampledFrames: number;
  duplicateSamples: number;
  /** True when the file carries an audio track (ours never do). */
  hasAudio: boolean | null;
  /** Verification wall-clock, milliseconds. */
  verifyMs: number;
};

const HEADER_BYTES = 64 * 1024;
const SEEK_TIMEOUT_MS = 2000;
const MAX_SAMPLES = 40;

/** Container + codec from raw header bytes — never the extension. */
export function detectContainerAndCodec(
  bytes: Uint8Array,
): { container: VerificationResult["container"]; codec: VerificationResult["codec"] } {
  const ascii = (from: number, len: number) => {
    let s = "";
    for (let i = from; i < Math.min(bytes.length, from + len); i++) {
      s += String.fromCharCode(bytes[i] ?? 0);
    }
    return s;
  };
  const contains = (needle: string) => {
    const hay = ascii(0, Math.min(bytes.length, HEADER_BYTES));
    return hay.includes(needle);
  };
  // WebM: EBML magic + DocType "webm".
  if (
    bytes.length >= 4 &&
    bytes[0] === 0x1a &&
    bytes[1] === 0x45 &&
    bytes[2] === 0xdf &&
    bytes[3] === 0xa3
  ) {
    const codec = contains("vp09")
      ? "vp9"
      : contains("vp08")
        ? "vp8"
        : "unknown";
    return { container: "webm", codec };
  }
  // MP4 / MOV: "ftyp" at offset 4, brand at offset 8.
  if (bytes.length >= 12 && ascii(4, 4) === "ftyp") {
    const brand = ascii(8, 4);
    const container = brand === "qt  " ? "mov" : "mp4";
    const codec = contains("avc1") || contains("avcC") ? "h264" : contains("vp09") ? "vp9" : "unknown";
    return { container, codec };
  }
  return { container: "unknown", codec: "unknown" };
}

/** Simple 32-bit hash of downscaled RGBA pixels. */
function hashPixels(data: Uint8ClampedArray): number {
  let h = 2166136261;
  for (let i = 0; i < data.length; i += 4) {
    h ^= data[i] ?? 0;
    h = Math.imul(h, 16777619);
    h ^= data[i + 1] ?? 0;
    h = Math.imul(h, 16777619);
    h ^= data[i + 2] ?? 0;
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function meanLuminance(data: Uint8ClampedArray): number {
  let sum = 0;
  let n = 0;
  for (let i = 0; i < data.length; i += 4) {
    sum += 0.2126 * (data[i] ?? 0) + 0.7152 * (data[i + 1] ?? 0) + 0.0722 * (data[i + 2] ?? 0);
    n++;
  }
  return n === 0 ? 0 : sum / n;
}

function waitForEvent(
  target: EventTarget,
  event: string,
  timeoutMs: number,
): Promise<boolean> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      target.removeEventListener(event, onEvent);
      resolve(false);
    }, timeoutMs);
    const onEvent = () => {
      clearTimeout(timer);
      resolve(true);
    };
    target.addEventListener(event, onEvent, { once: true });
  });
}

type RvfMetadata = { presentedFrames: number; mediaTime: number };

function nextRvf(
  video: HTMLVideoElement & {
    requestVideoFrameCallback?: (
      cb: (now: number, metadata: RvfMetadata) => void,
    ) => number;
  },
  timeoutMs: number,
): Promise<RvfMetadata | null> {
  return new Promise((resolve) => {
    if (typeof video.requestVideoFrameCallback !== "function") {
      resolve(null);
      return;
    }
    const timer = setTimeout(() => resolve(null), timeoutMs);
    try {
      video.requestVideoFrameCallback((_now, metadata) => {
        clearTimeout(timer);
        resolve(metadata);
      });
    } catch {
      clearTimeout(timer);
      resolve(null);
    }
  });
}

async function seekTo(video: HTMLVideoElement, t: number): Promise<boolean> {
  video.currentTime = Math.max(0, t);
  return waitForEvent(video, "seeked", SEEK_TIMEOUT_MS);
}

/**
 * Verify one finished export. Never throws for a bad file — a bad
 * file returns { passed: false, failures: [...] } instead.
 */
export async function verifyExportedVideo(
  blob: Blob,
  expected: VerifyExpected,
): Promise<VerificationResult> {
  const startedAt = performance.now();
  const failures: string[] = [];
  const framesExpected = Math.max(1, Math.round(expected.durationSec * expected.fps));

  const result: VerificationResult = {
    passed: false,
    failures,
    durationSec: null,
    expectedDurationSec: expected.durationSec,
    fpsMeasured: null,
    fpsMethod: "unavailable",
    framesExpected,
    framesEstimated: null,
    width: null,
    height: null,
    container: "unknown",
    codec: "unknown",
    blackFrameFraction: 0,
    sampledFrames: 0,
    distinctSampledFrames: 0,
    duplicateSamples: 0,
    hasAudio: null,
    verifyMs: 0,
  };

  // 1. Container + codec from the header.
  try {
    const head = new Uint8Array(await blob.slice(0, HEADER_BYTES).arrayBuffer());
    const detected = detectContainerAndCodec(head);
    result.container = detected.container;
    result.codec = detected.codec;
  } catch {
    failures.push("Could not read the file header.");
  }
  if (result.container === "unknown") {
    failures.push("Container could not be identified from the file header.");
  } else if (result.container !== expected.format) {
    failures.push(
      `Container is ${result.container.toUpperCase()}, not ${expected.format.toUpperCase()} as requested.`,
    );
  }
  if (expected.format === "mp4" || expected.format === "mov") {
    if (result.codec !== "unknown" && result.codec !== "h264") {
      failures.push(`Video codec is ${result.codec}, expected H.264 for ${expected.format.toUpperCase()}.`);
    }
  } else if (result.codec !== "unknown" && result.codec !== "vp8" && result.codec !== "vp9") {
    failures.push(`Video codec is ${result.codec}, expected VP8/VP9 for WebM.`);
  }

  // 2–7. Load the file and measure it.
  const url = URL.createObjectURL(blob);
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  // The video MUST be in the document for requestVideoFrameCallback
  // to count presented frames: a detached element is never presented,
  // so rVFC under-read the frame rate by ~half. Tiny and nearly
  // transparent; removed again in the finally below.
  video.style.cssText =
    "position:fixed;left:0;top:0;width:160px;height:90px;opacity:0.01;pointer-events:none;";
  document.body.appendChild(video);
  video.src = url;
  try {
    const loaded = await new Promise<boolean>((resolve) => {
      const timer = setTimeout(() => resolve(false), 10_000);
      video.addEventListener(
        "loadedmetadata",
        () => {
          clearTimeout(timer);
          resolve(true);
        },
        { once: true },
      );
      video.addEventListener(
        "error",
        () => {
          clearTimeout(timer);
          resolve(false);
        },
        { once: true },
      );
    });
    if (!loaded || !Number.isFinite(video.duration) || video.duration <= 0) {
      failures.push("The exported file could not be loaded for verification.");
      result.verifyMs = Math.round(performance.now() - startedAt);
      return finish(result, failures, startedAt);
    }

    result.durationSec = video.duration;
    result.width = video.videoWidth;
    result.height = video.videoHeight;
    const audioTracks =
      (video as HTMLVideoElement & { audioTracks?: { length: number } }).audioTracks;
    result.hasAudio = audioTracks ? audioTracks.length > 0 : null;
    if (result.hasAudio) {
      failures.push("The file carries an audio track; this exporter records video only.");
    }

    // Duration ±0.5 s.
    if (Math.abs(video.duration - expected.durationSec) > 0.5) {
      failures.push(
        `Duration is ${video.duration.toFixed(2)} s, expected ${expected.durationSec.toFixed(2)} s (±0.5 s).`,
      );
    }
    // Resolution exact.
    if (video.videoWidth !== expected.width || video.videoHeight !== expected.height) {
      failures.push(
        `Resolution is ${video.videoWidth}×${video.videoHeight}, expected ${expected.width}×${expected.height}.`,
      );
    }

    // 4. Real fps — rVFC playback window first.
    const fps = await measureFpsByPlayback(video);
    const applyStepped = (stepped: {
      fps: number;
      samples: number;
      distinct: number;
      duplicates: number;
    }) => {
      result.fpsMeasured = stepped.fps;
      result.fpsMethod = "hash-stepping";
      result.sampledFrames += stepped.samples;
      result.distinctSampledFrames += stepped.distinct;
      result.duplicateSamples += stepped.duplicates;
    };
    if (fps !== null) {
      result.fpsMeasured = fps;
      result.fpsMethod = "rvfc-playback";
      // rVFC playback can under-read on a weak decoder: frames are
      // dropped while PLAYING, not while recording. If it disagrees
      // with the request by more than the tolerance, arbitrate with
      // hash stepping (seeks decode single frames, so decode speed
      // cannot skew it). A truly slow file fails the arbitration too.
      if (Math.abs(fps - expected.fps) > 2) {
        const stepped = await measureFpsByHashStepping(video, expected);
        if (stepped !== null) applyStepped(stepped);
      }
    } else {
      const stepped = await measureFpsByHashStepping(video, expected);
      if (stepped !== null) applyStepped(stepped);
    }
    if (result.fpsMeasured === null) {
      failures.push("Real frame rate could not be measured (no frame callback and hash stepping failed).");
    } else {
      result.framesEstimated = Math.round(result.fpsMeasured * video.duration);
      if (Math.abs(result.fpsMeasured - expected.fps) > 2) {
        failures.push(
          `Real frame rate is ${result.fpsMeasured.toFixed(1)} FPS, expected ${expected.fps} FPS (±2).`,
        );
      }
    }

    // 5–6. Sampled frames: duplicates + black frames.
    const sampled = await sampleFrames(video, expected);
    result.sampledFrames += sampled.samples;
    result.distinctSampledFrames += sampled.distinct;
    result.duplicateSamples += sampled.duplicates;
    if (sampled.samples > 0) {
      // Black-frame fraction is over the dedicated sample pass only —
      // the hash-stepping fps pass does not count black frames.
      result.blackFrameFraction = sampled.blackFrames / sampled.samples;
      if (sampled.duplicates / sampled.samples > 0.2) {
        failures.push(
          `${sampled.duplicates} of ${sampled.samples} sampled frames are duplicates of the previous sample — frames were dropped or repeated.`,
        );
      }
      if (result.blackFrameFraction > 0.5) {
        failures.push(
          `${Math.round(result.blackFrameFraction * 100)}% of sampled frames are black — the export may be a black video.`,
        );
      }
      if (sampled.seekFailures / Math.max(1, sampled.samples + sampled.seekFailures) > 0.25) {
        failures.push(`${sampled.seekFailures} frame seeks timed out during verification.`);
      }
    }
  } finally {
    try {
      video.pause();
    } catch {
      // Ignore — teardown only.
    }
    video.remove();
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(url);
  }

  return finish(result, failures, startedAt);
}

function finish(
  result: VerificationResult,
  failures: string[],
  startedAt: number,
): VerificationResult {
  result.verifyMs = Math.round(performance.now() - startedAt);
  result.passed = failures.length === 0;
  return result;
}

/**
 * Play a ~8 s window at 1× and count presented frames via rVFC.
 * Playback MUST be 1×: at 4× the compositor can only present at the
 * display rate, so rVFC counted 15 FPS for a true 30 FPS file. The
 * window is 8 s (not 2.5 s): at 30 FPS a 2.5 s window holds only 75
 * frames, so two dropped presentations already skew the estimate by
 * ~2.7% — an 8 s window holds ~240 frames and the same loss is ~1%.
 * Returns null when rVFC never fires (U-06: paused-video behaviour).
 */
async function measureFpsByPlayback(
  video: HTMLVideoElement,
): Promise<number | null> {
  const rvfVideo = video as HTMLVideoElement & {
    requestVideoFrameCallback?: (
      cb: (now: number, metadata: RvfMetadata) => void,
    ) => number;
  };
  if (typeof rvfVideo.requestVideoFrameCallback !== "function") return null;
  const duration = video.duration;
  if (!Number.isFinite(duration) || duration < 3) return null;
  const t0 = Math.min(1, duration * 0.1);
  const windowSec = Math.min(8, duration - t0 - 0.5);
  if (windowSec < 1) return null;
  if (!(await seekTo(video, t0))) return null;
  try {
    video.playbackRate = 1;
    await video.play();
  } catch {
    return null;
  }
  try {
    const first = await nextRvf(rvfVideo, SEEK_TIMEOUT_MS);
    if (!first) return null;
    const targetTime = first.mediaTime + windowSec;
    const deadline = performance.now() + 20_000;
    while (video.currentTime < targetTime && performance.now() < deadline) {
      await new Promise((r) => setTimeout(r, 100));
      if (video.ended || video.paused) break;
    }
    const last = await nextRvf(rvfVideo, SEEK_TIMEOUT_MS);
    if (!last) return null;
    const dt = last.mediaTime - first.mediaTime;
    const df = last.presentedFrames - first.presentedFrames;
    if (dt <= 0 || df <= 0) return null;
    return df / dt;
  } finally {
    try {
      video.pause();
    } catch {
      // Ignore — teardown only.
    }
    video.playbackRate = 1;
  }
}

/**
 * Hash-stepping fallback: seek in 1/fps steps across a 2 s window and
 * count distinct frame hashes. Slow (one seek per frame) — only used
 * when rVFC playback measurement fails.
 */
async function measureFpsByHashStepping(
  video: HTMLVideoElement,
  expected: VerifyExpected,
): Promise<{ fps: number; samples: number; distinct: number; duplicates: number } | null> {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 36;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  const windowStart = Math.min(1, video.duration * 0.1);
  const windowSec = 2;
  const steps = Math.min(60, Math.max(10, Math.round(windowSec * expected.fps)));
  let distinct = 0;
  let duplicates = 0;
  let prevHash: number | null = null;
  let ok = 0;
  for (let i = 0; i < steps; i++) {
    const t = windowStart + (i / expected.fps);
    if (t >= video.duration) break;
    if (!(await seekTo(video, t))) continue;
    try {
      ctx.drawImage(video, 0, 0, 64, 36);
    } catch {
      continue;
    }
    const hash = hashPixels(ctx.getImageData(0, 0, 64, 36).data);
    ok++;
    if (prevHash !== null && hash === prevHash) duplicates++;
    else distinct++;
    prevHash = hash;
  }
  if (ok < 10 || distinct === 0) return null;
  return { fps: (distinct / windowSec) * (steps / Math.max(1, ok)), samples: ok, distinct, duplicates };
}

/** Evenly spaced frame samples across the whole file. */
async function sampleFrames(
  video: HTMLVideoElement,
  expected: VerifyExpected,
): Promise<{
  samples: number;
  distinct: number;
  duplicates: number;
  blackFrames: number;
  seekFailures: number;
}> {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 36;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const out = { samples: 0, distinct: 0, duplicates: 0, blackFrames: 0, seekFailures: 0 };
  if (!ctx || !Number.isFinite(video.duration) || video.duration <= 0) return out;
  const count = Math.min(MAX_SAMPLES, Math.max(8, Math.round(expected.durationSec / 1)));
  let prevHash: number | null = null;
  for (let i = 0; i < count; i++) {
    const t = ((i + 0.5) / count) * video.duration;
    if (!(await seekTo(video, t))) {
      out.seekFailures++;
      continue;
    }
    try {
      ctx.drawImage(video, 0, 0, 64, 36);
    } catch {
      out.seekFailures++;
      continue;
    }
    const data = ctx.getImageData(0, 0, 64, 36).data;
    const hash = hashPixels(data);
    out.samples++;
    if (prevHash !== null && hash === prevHash) out.duplicates++;
    else out.distinct++;
    prevHash = hash;
    if (meanLuminance(data) < 8) out.blackFrames++;
  }
  return out;
}
