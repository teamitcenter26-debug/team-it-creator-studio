/**
 * Video Studio — WebCodecs export path + MOV Route 1 (CH-07, CH-47,
 * CH-48, Gate 1 / P1-B).
 *
 * STATUS (2026-12-07, Gate 2 — Dependency & Security Approval):
 * - Gate 2 installed mediabunny 1.66.5 exactly (`npm install
 *   --save-exact mediabunny@1.66.5`; MPL-2.0). The package IS
 *   installed now: package.json / package-lock.json updated.
 * - `loadMediabunny` now uses a literal `import("mediabunny")`
 *   (switched in this Gate 2 step — see the note below) and
 *   `src/types/mediabunny.d.ts` was DELETED (the package ships its
 *   own types). The MOV spike runs in Gate 2.
 * - `WEBCODECS_EXPORT_ENABLED` is STILL `false` (disabled by
 *   default). The product MOV path stays off until (a) the package
 *   is installed (done, Gate 2, A2), (b) the spike passes ffprobe +
 *   VLC / QuickTime (scope §8.5), and (c) the flag is flipped in
 *   code. The flag flip is a separate release step AFTER the spike
 *   passes — it is NOT done in this Gate 2 pass, so the format
 *   picker still honestly reports MOV as not yet available.
 *   MediaRecorder (MP4/WebM, `motionExport.ts`) stays the fallback
 *   in all cases, including browsers without WebCodecs.
 * - If the spike FAILS, this module and the spike runner are
 *   DELETED (D4) and P2 proceeds with MediaRecorder only. Nothing
 *   is deleted now.
 *
 * What this module implements:
 * - CH-07: the WebCodecs export path — `VideoEncoder` (H.264
 *   `avc1.42E01E`) + the shared P1 frame-index scheduler (CH-01) +
 *   a muxer interface (`VideoMuxer`). `exportVideoWebCodecs`
 *   currently supports only `format: "mov"`; other formats throw an
 *   honest not-implemented error.
 * - CH-47: the spike (`runMovSpike`) — exactly 150 frames (5 s,
 *   720p, 30 FPS) with explicit timestamps (0 µs, 33 333 µs, …),
 *   decoder config captured from the first keyframe (SPS/PPS →
 *   avcC), chunks fed in order, chunks in / accepted / rejected /
 *   errors recorded, finalised, byte size recorded. The spike
 *   RETURNS measurements; the runner (`scripts/test-mov-spike.ts`)
 *   judges pass/fail with ffprobe as the authority. Spike pass bar
 *   (scope §8.5): retention ≥ 98% of pushed frames where fixed
 *   MediaRecorder retains < 95% on the same harness, AND ffprobe
 *   shows a QuickTime container + h264.
 * - CH-48: MOV Route 1 (primary) — VideoEncoder (H.264) →
 *   Mediabunny `MovOutputFormat` writing a real QuickTime container
 *   (`ftyp` `qt  `, `moov` mvhd/tkhd/mdhd/stbl, `avc1` + `avcC`,
 *   `mdat`); no re-encode, no upload. `exportMov` is the product
 *   entry point; `getMovAvailability()` is what P2's format picker
 *   reads. MOV is selectable ONLY after the spike passes.
 * - CH-49 (server transcode, Route 2) is CONDITIONAL and NOT in
 *   scope — nothing for it is implemented here.
 *
 * Dynamic import note (HISTORICAL — switched in Gate 2,
 * 2026-12-07): the muxer was loaded with a fully dynamic specifier
 * (`import(specifier)` where `specifier` is a variable). That was
 * deliberate under Gate 1 — a literal `import("mediabunny")` would
 * have made webpack fail the build while the package was absent.
 * Webpack compiled the dynamic form into an EMPTY context module
 * (built chunk 1489, module 7864: `keys()` returns `[]` and every
 * request rejects with `Cannot find module '…'` / MODULE_NOT_FOUND).
 * Gate 2 installed the package, so `loadMediabunny` below now uses
 * the literal `import("mediabunny")` and `src/types/mediabunny.d.ts`
 * was deleted (the package ships its own types). Do NOT revert to
 * the dynamic form: it cannot see the installed package.
 */

import { runFrameScheduler, type SchedulerStats } from "./renderScheduler";
import type { ExportSettings } from "./renderConfig";
import type {
  BufferTarget as MediabunnyBufferTarget,
  EncodedPacket as MediabunnyEncodedPacket,
  EncodedVideoPacketSource as MediabunnyPacketSource,
  MovOutputFormat as MediabunnyMovFormat,
  Mp4OutputFormat as MediabunnyMp4Format,
  Output as MediabunnyOutput,
} from "mediabunny";

/** Product flag — WebCodecs export is DISABLED by default. Flip only
    after the spike passes AND the Gate 2 package approval lands. */
export const WEBCODECS_EXPORT_ENABLED = false;

/** The muxer package, pinned exactly as reviewed in scope §5. */
export const MEDIABUNNY_PACKAGE = "mediabunny";
export const MEDIABUNNY_VERSION = "1.66.5";

/**
 * The one canonical "MOV is not available" message. Every MOV entry
 * point (this module, `motionExport.ts`, the format picker in P2)
 * uses this exact wording so the user always hears the same reason.
 */
export const MOV_NOT_AVAILABLE_REASON =
  "MOV export is not yet available — the MOV spike has not passed yet, so MOV is not selectable. Choose MP4 or WebM.";

export const WEBCODECS_DISABLED_REASON =
  "WebCodecs export is disabled — the WebCodecs path is behind a disabled-by-default flag until the MOV spike passes and the flag is flipped in code. MediaRecorder export (MP4/WebM) still works.";

export const WEBCODECS_UNSUPPORTED_REASON =
  "This browser does not support WebCodecs (VideoEncoder is missing). Use Chrome or Edge for the WebCodecs path; MediaRecorder export (MP4/WebM) still works.";

/** The fixed spike setup (scope §8.5): 5 s, 720p, 30 FPS. */
export const MOV_SPIKE_SPEC = {
  durationSec: 5,
  width: 1280,
  height: 720,
  fps: 30,
  /** Exactly 150 frames: 5 s × 30 FPS. */
  frames: 150,
} as const;

/** localStorage key recording a passed spike (set only by the spike
    runner, after ffprobe passes — never set by hand). */
export const MOV_SPIKE_PASSED_KEY =
  "team-it-creator-studio:mov-spike-passed";

let movSpikePassedInMemory = false;

/**
 * Record that the MOV spike passed (called by the spike runner after
 * ffprobe + playback verification pass). Persists to localStorage so
 * the availability survives a reload; P2's format picker reads it
 * through `getMovAvailability()`.
 */
export function markMovSpikePassed(): void {
  movSpikePassedInMemory = true;
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(MOV_SPIKE_PASSED_KEY, "1");
    }
  } catch {
    // Storage unavailable — the in-memory flag still holds for this session.
  }
}

/** Test helper: clear a recorded spike pass. */
export function resetMovSpikePassed(): void {
  movSpikePassedInMemory = false;
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.removeItem(MOV_SPIKE_PASSED_KEY);
    }
  } catch {
    // Ignore — teardown only.
  }
}

export function isMovSpikePassed(): boolean {
  if (movSpikePassedInMemory) return true;
  try {
    if (typeof localStorage !== "undefined") {
      return localStorage.getItem(MOV_SPIKE_PASSED_KEY) === "1";
    }
  } catch {
    // Ignore — storage unreadable means "not passed".
  }
  return false;
}

/** True when this browser has the WebCodecs encoder API at all. */
export function isWebCodecsSupported(): boolean {
  return (
    typeof VideoEncoder !== "undefined" &&
    typeof VideoFrame !== "undefined" &&
    typeof EncodedVideoChunk !== "undefined"
  );
}

export type MovAvailability = {
  /** Selectable in the format picker only when true. */
  available: boolean;
  /** Why MOV is unavailable (undefined when available). */
  reason?: string;
  webCodecsSupported: boolean;
  spikePassed: boolean;
  /**
   * True only when the spike has passed — the spike passing proves
   * the muxer was installed and worked. Until then this is false:
   * the sync check never pretends the package is present.
   */
  muxerInstalled: boolean;
  flagEnabled: boolean;
};

/**
 * MOV availability for P2's format picker (CH-48). Synchronous and
 * safe to call from render: it never attempts an import. MOV is
 * available only when ALL hold: the product flag is on, the spike
 * passed (which proves the muxer is installed and works), and the
 * browser has WebCodecs. Before that, `available` is false with the
 * reason — never a fake "available".
 */
export function getMovAvailability(): MovAvailability {
  const webCodecsSupported = isWebCodecsSupported();
  const spikePassed = isMovSpikePassed();
  const flagEnabled = WEBCODECS_EXPORT_ENABLED;
  // Installation is proven by the passed spike, not assumed.
  const muxerInstalled = spikePassed;
  const available = flagEnabled && spikePassed && webCodecsSupported;
  let reason: string | undefined;
  if (!available) {
    if (!flagEnabled || !spikePassed) {
      reason = MOV_NOT_AVAILABLE_REASON;
    } else {
      reason = WEBCODECS_UNSUPPORTED_REASON;
    }
  }
  return {
    available,
    reason,
    webCodecsSupported,
    spikePassed,
    muxerInstalled,
    flagEnabled,
  };
}

/** Minimal mediabunny surface this module uses.
    Gate 2 note (verified against the real 1.66.5 types): the real
    `EncodedVideoPacketSource.add` takes a mediabunny
    `EncodedPacket`, NOT a DOM `EncodedVideoChunk` — convert with
    `EncodedPacket.fromEncodedChunk(chunk)` and await the returned
    `Promise<void>` (backpressure). Passing the raw chunk is a
    type error AND would be wrong at runtime. */
type MediabunnyModule = {
  Output: new (options: {
    format: MediabunnyMovFormat | MediabunnyMp4Format;
    target: MediabunnyBufferTarget;
  }) => MediabunnyOutput;
  BufferTarget: new () => MediabunnyBufferTarget;
  MovOutputFormat: new (options?: {
    fastStart?: "in-memory" | "fragmented" | false;
  }) => MediabunnyMovFormat;
  Mp4OutputFormat: new (options?: {
    fastStart?: "in-memory" | "fragmented" | false;
  }) => MediabunnyMp4Format;
  EncodedVideoPacketSource: new (
    codec: string,
  ) => MediabunnyPacketSource;
  EncodedPacket: {
    fromEncodedChunk(
      chunk: EncodedVideoChunk | EncodedAudioChunk,
    ): MediabunnyEncodedPacket;
  };
};

function isMediabunnyModule(value: unknown): value is MediabunnyModule {
  if (typeof value !== "object" || value === null) return false;
  const mod = value as Record<string, unknown>;
  return (
    typeof mod.Output === "function" &&
    typeof mod.BufferTarget === "function" &&
    typeof mod.MovOutputFormat === "function" &&
    typeof mod.Mp4OutputFormat === "function" &&
    typeof mod.EncodedVideoPacketSource === "function" &&
    typeof mod.EncodedPacket === "function" &&
    typeof (mod.EncodedPacket as { fromEncodedChunk?: unknown }).fromEncodedChunk === "function"
  );
}

/**
 * Load the muxer package at runtime. Gate 2 (2026-12-07): the
 * package IS installed (mediabunny 1.66.5), so this is now a literal
 * `import("mediabunny")` — webpack bundles the installed package.
 * (Under Gate 1 this was a dynamic `import(specifier)` on purpose,
 * which webpack compiled into an empty context that rejected every
 * request; that form MUST NOT come back.) A failure throws an Error
 * whose message is exactly `MOV_NOT_AVAILABLE_REASON` (with the
 * import detail appended), never a crash and never a fake module.
 */
export async function loadMediabunny(): Promise<MediabunnyModule> {
  let mod: unknown;
  try {
    mod = await import("mediabunny");
  } catch (e) {
    throw new Error(
      `${MOV_NOT_AVAILABLE_REASON} (muxer import failed: ${
        e instanceof Error ? e.message : String(e)
      })`,
    );
  }
  if (!isMediabunnyModule(mod)) {
    throw new Error(
      `${MOV_NOT_AVAILABLE_REASON} (the installed mediabunny package does not expose the expected API shape — Output / BufferTarget / MovOutputFormat / EncodedVideoPacketSource / EncodedPacket.fromEncodedChunk).`,
    );
  }
  return mod;
}

/**
 * Probe whether the muxer package can actually be loaded right now.
 * Never throws: true only when the import succeeds and the API shape
 * matches. The spike runner uses this to decide SKIP vs RUN.
 */
export async function probeMuxerInstalled(): Promise<boolean> {
  try {
    await loadMediabunny();
    return true;
  } catch {
    return false;
  }
}

/** Async availability: the sync `getMovAvailability()` plus a live
    muxer probe. Used by the spike runner, not by the picker. */
export async function probeMovAvailability(): Promise<MovAvailability> {
  const base = getMovAvailability();
  const installed = await probeMuxerInstalled();
  return { ...base, muxerInstalled: installed };
}

// ---------------------------------------------------------------------------
// Muxer interface (CH-07)
// ---------------------------------------------------------------------------

export type MuxerChunk = {
  chunk: EncodedVideoChunk;
  meta: EncodedVideoChunkMetadata | undefined;
};

/**
 * The muxer interface the WebCodecs path programs against: encoded
 * chunks in, a finished file out. Implementations count every chunk
 * they accept or reject and record every error — the spike (CH-47)
 * reads those counters, and a muxer that silently dropped chunks
 * would fail the spike's retention bar.
 */
export interface VideoMuxer {
  /** Feed one chunk, in output order. Must never throw for a bad
      chunk: count it as rejected and record the error instead.
      Async because the real mediabunny `EncodedVideoPacketSource.add`
      returns `Promise<void>` — the caller MUST await it, otherwise a
      rejected add becomes an unhandled rejection and the chunk is
      counted accepted before it is really in. (Gate 2 fix: the
      Gate 1 code called it synchronously and overcounted.) */
  addChunk(chunk: EncodedVideoChunk, meta?: EncodedVideoChunkMetadata): Promise<void>;
  /** Finalise and return the finished file. Throws on failure. */
  finalize(): Promise<Blob>;
  readonly chunksAccepted: number;
  readonly chunksRejected: number;
  readonly errors: string[];
}

/**
 * MOV Route 1 muxer (CH-48): Mediabunny `MovOutputFormat` writing a
 * real QuickTime container. Constructed lazily — the constructor
 * itself does no I/O; `start()` runs on the first `addChunk` so a
 * muxer that never receives a chunk never starts.
 */
export class MediabunnyMovMuxer implements VideoMuxer {
  private output: MediabunnyOutput | null = null;
  private target: MediabunnyBufferTarget | null = null;
  private source: MediabunnyPacketSource | null = null;
  private started = false;
  private startPromise: Promise<void> | null = null;
  private _chunksAccepted = 0;
  private _chunksRejected = 0;
  private _errors: string[] = [];

  constructor(private mod: MediabunnyModule) {}

  get chunksAccepted(): number {
    return this._chunksAccepted;
  }

  get chunksRejected(): number {
    return this._chunksRejected;
  }

  get errors(): string[] {
    return [...this._errors];
  }

  private ensureStarted(): void {
    if (this.started) return;
    this.started = true;
    try {
      const target = new this.mod.BufferTarget();
      const output = new this.mod.Output({
        format: new this.mod.MovOutputFormat(),
        target,
      });
      const source = new this.mod.EncodedVideoPacketSource("avc");
      output.addVideoTrack(source);
      this.target = target;
      this.output = output;
      this.source = source;
      this.startPromise = output.start();
    } catch (e) {
      this._errors.push(
        `Muxer start failed: ${e instanceof Error ? e.message : String(e)}`,
      );
      this._chunksRejected++;
    }
  }

  async addChunk(chunk: EncodedVideoChunk, meta?: EncodedVideoChunkMetadata): Promise<void> {
    this.ensureStarted();
    if (!this.source || !this.startPromise) {
      this._chunksRejected++;
      this._errors.push("Muxer has no video track — chunk rejected.");
      return;
    }
    try {
      // Real mediabunny add() takes an EncodedPacket, not the raw
      // DOM chunk — convert, then await the returned Promise<void>
      // (backpressure) so the chunk is counted accepted only once
      // it is really in. The encoder metadata (incl. the decoder
      // config on the first keyframe) is passed through as `meta`.
      const packet = this.mod.EncodedPacket.fromEncodedChunk(chunk);
      await this.source.add(packet, meta);
      this._chunksAccepted++;
    } catch (e) {
      this._chunksRejected++;
      this._errors.push(
        `Chunk rejected at timestamp ${chunk.timestamp} µs: ${
          e instanceof Error ? e.message : String(e)
        }`,
      );
    }
  }

  async finalize(): Promise<Blob> {
    if (!this.output || !this.target || !this.startPromise) {
      throw new Error(
        "MOV muxing failed: the muxer never started, so no MOV file exists.",
      );
    }
    await this.startPromise;
    await this.output.finalize();
    const buffer = this.target.buffer;
    if (!buffer || buffer.byteLength === 0) {
      throw new Error(
        "MOV muxing failed: the muxer finalised but produced 0 bytes — no file was kept.",
      );
    }
    return new Blob([buffer], { type: "video/quicktime" });
  }
}

/**
 * MP4 muxer (CH-56, staged): the same shape as `MediabunnyMovMuxer`,
 * writing a real MP4 container via mediabunny `Mp4OutputFormat`.
 * The Classic MP4 renders (the owner's format) go through this when
 * the WebCodecs flag is on; the MOV muxer above is untouched. Used
 * only by `exportMp4WebCodecs`, which is flag-gated — do NOT call
 * this from a live path while the flag is off.
 */
export class MediabunnyMp4Muxer implements VideoMuxer {
  private output: MediabunnyOutput | null = null;
  private target: MediabunnyBufferTarget | null = null;
  private source: MediabunnyPacketSource | null = null;
  private started = false;
  private startPromise: Promise<void> | null = null;
  private _chunksAccepted = 0;
  private _chunksRejected = 0;
  private _errors: string[] = [];

  constructor(private mod: MediabunnyModule) {}

  get chunksAccepted(): number {
    return this._chunksAccepted;
  }

  get chunksRejected(): number {
    return this._chunksRejected;
  }

  get errors(): string[] {
    return [...this._errors];
  }

  private ensureStarted(): void {
    if (this.started) return;
    this.started = true;
    try {
      const target = new this.mod.BufferTarget();
      const output = new this.mod.Output({
        format: new this.mod.Mp4OutputFormat(),
        target,
      });
      const source = new this.mod.EncodedVideoPacketSource("avc");
      output.addVideoTrack(source);
      this.target = target;
      this.output = output;
      this.source = source;
      this.startPromise = output.start();
    } catch (e) {
      this._errors.push(
        `Muxer start failed: ${e instanceof Error ? e.message : String(e)}`,
      );
      this._chunksRejected++;
    }
  }

  async addChunk(chunk: EncodedVideoChunk, meta?: EncodedVideoChunkMetadata): Promise<void> {
    this.ensureStarted();
    if (!this.source || !this.startPromise) {
      this._chunksRejected++;
      this._errors.push("Muxer has no video track — chunk rejected.");
      return;
    }
    try {
      const packet = this.mod.EncodedPacket.fromEncodedChunk(chunk);
      await this.source.add(packet, meta);
      this._chunksAccepted++;
    } catch (e) {
      this._chunksRejected++;
      this._errors.push(
        `Chunk rejected at timestamp ${chunk.timestamp} µs: ${
          e instanceof Error ? e.message : String(e)
        }`,
      );
    }
  }

  async finalize(): Promise<Blob> {
    if (!this.output || !this.target || !this.startPromise) {
      throw new Error(
        "MP4 muxing failed: the muxer never started, so no MP4 file exists.",
      );
    }
    await this.startPromise;
    await this.output.finalize();
    const buffer = this.target.buffer;
    if (!buffer || buffer.byteLength === 0) {
      throw new Error(
        "MP4 muxing failed: the muxer finalised but produced 0 bytes — no file was kept.",
      );
    }
    return new Blob([buffer], { type: "video/mp4" });
  }
}

// ---------------------------------------------------------------------------
// Shared encode step: scheduler + VideoEncoder (CH-07 / CH-47)
// ---------------------------------------------------------------------------

export type EncodedChunks = {
  /** Chunks in output order, with the metadata the muxer needs. */
  chunks: MuxerChunk[];
  /** Frames the scheduler drew and the encoder was given. */
  framesPushed: number;
  /** True once a keyframe's metadata carried a decoder config
      (SPS/PPS → avcC). Without it the muxer cannot write a valid
      QuickTime file. */
  decoderConfigCaptured: boolean;
  scheduler: SchedulerStats;
  errors: string[];
};

export type EncodeFramesOptions = {
  width: number;
  height: number;
  durationSec: number;
  fps: 30 | 60;
  /** Target bitrate, megabits per second. Default 8. */
  bitrateMbps?: number;
  settings?: ExportSettings;
  drawFrame: (ctx: CanvasRenderingContext2D, t01: number) => void;
  onProgress?: (p01: number) => void;
  signal?: AbortSignal;
};

/**
 * Draw every frame through the shared P1 scheduler (CH-01) and
 * encode it with VideoEncoder (H.264 `avc1.42E01E`,
 * `bitrateMode: 'constant'`). Each frame gets an EXPLICIT timestamp
 * — frame `i` at `i × 1 000 000 / fps` µs (0 µs, 33 333 µs, … at
 * 30 FPS) — so the encoder never has to guess timing from
 * wall-clock. The first frame and every 30th frame are keyframes;
 * the decoder config is captured from the first keyframe's metadata.
 * Returns the collected chunks in output order; muxing is the
 * caller's job (`MediabunnyMovMuxer`), which keeps encode and mux
 * separately measurable for the spike.
 */
export async function encodeFramesToChunks(
  opts: EncodeFramesOptions,
): Promise<EncodedChunks> {
  if (!isWebCodecsSupported()) {
    throw new Error(WEBCODECS_UNSUPPORTED_REASON);
  }
  const bitrateMbps = opts.bitrateMbps ?? 8;
  const off = document.createElement("canvas");
  off.width = opts.width;
  off.height = opts.height;
  const octx = off.getContext("2d");
  if (!octx) throw new Error("This browser cannot render video.");

  const chunks: MuxerChunk[] = [];
  const errors: string[] = [];
  let decoderConfigCaptured = false;
  let encoderError: Error | null = null;

  const encoder = new VideoEncoder({
    output: (chunk, meta) => {
      if (meta?.decoderConfig && !decoderConfigCaptured) {
        decoderConfigCaptured = true;
      }
      chunks.push({ chunk, meta });
    },
    error: (e) => {
      encoderError = e instanceof Error ? e : new Error(String(e));
      errors.push(`VideoEncoder error: ${encoderError.message}`);
    },
  });
  encoder.configure({
    codec: "avc1.42E01E",
    width: opts.width,
    height: opts.height,
    bitrate: bitrateMbps * 1_000_000,
    framerate: opts.fps,
    bitrateMode: "constant",
  });

  let schedulerStats: SchedulerStats;
  try {
    let lastProgress = -1;
    schedulerStats = await runFrameScheduler(
      {
        durationSec: opts.durationSec,
        fps: opts.fps,
        mode: "image-to-motion",
        signal: opts.signal,
        chunkFrames: 150,
        onProgress: (drawn, total) => {
          const p = drawn / total;
          if (p - lastProgress >= 0.25 || p >= 1) {
            lastProgress = p;
            opts.onProgress?.(p);
          }
        },
      },
      async (index, t01) => {
        opts.drawFrame(octx, t01);
        // Explicit timestamp: frame i is due at i / fps seconds.
        const timestamp = Math.round((index * 1_000_000) / opts.fps);
        const frame = new VideoFrame(off, { timestamp });
        try {
          // Keyframe on the first frame and every 30th frame (1/s):
          // the first keyframe's metadata carries the decoder config.
          encoder.encode(frame, {
            keyFrame: index === 0 || index % 30 === 0,
          });
        } finally {
          frame.close();
        }
        // CH-56: bound the encoder queue — on a weak machine the
        // encoder lags the draw loop; without a bound, queued frames
        // grow without limit while the scheduler keeps drawing. Yield
        // while the queue is deep; on a fast machine the queue stays
        // short and this never triggers. The wait counts in the
        // scheduler's draw time (it is pipeline time per frame), and
        // it stops early on encoder error or abort.
        while (
          encoder.encodeQueueSize > 30 &&
          !encoderError &&
          !opts.signal?.aborted
        ) {
          await new Promise<void>((resolve) => setTimeout(resolve, 5));
        }
      },
    );
  } catch (e) {
    try {
      encoder.close();
    } catch {
      // Ignore — teardown only.
    }
    throw e;
  }
  await encoder.flush();
  encoder.close();
  if (encoderError) throw encoderError;
  if (!decoderConfigCaptured) {
    errors.push(
      "No decoder config was captured from any keyframe — the muxer cannot write avcC, so the MOV file would be invalid.",
    );
  }
  return {
    chunks,
    framesPushed: schedulerStats.framesDrawn,
    decoderConfigCaptured,
    scheduler: schedulerStats,
    errors,
  };
}

// ---------------------------------------------------------------------------
// CH-48 — MOV Route 1 product export
// ---------------------------------------------------------------------------

export type WebCodecsExportOptions = {
  width: number;
  height: number;
  durationSec: number;
  /** Only "mov" is implemented in P1-B. */
  format: "mov";
  bitrateMbps?: number;
  fps?: 30 | 60;
  settings?: ExportSettings;
  drawFrame: (ctx: CanvasRenderingContext2D, t01: number) => void;
  onProgress?: (p01: number) => void;
  signal?: AbortSignal;
};

export type WebCodecsExportResult = {
  blob: Blob;
  url: string;
  format: "mov";
  sizeBytes: number;
  fps: number;
  scheduler: SchedulerStats;
  /** Muxer counters: every pushed chunk accounted for. */
  chunksAccepted: number;
  chunksRejected: number;
  muxerErrors: string[];
  settings?: ExportSettings;
};

/**
 * The WebCodecs export path (CH-07). Disabled by default: throws
 * `WEBCODECS_DISABLED_REASON` while the flag is off, and throws the
 * honest MOV message while the muxer is unavailable. A browser
 * without WebCodecs throws `WEBCODECS_UNSUPPORTED_REASON` — the
 * caller falls back to MediaRecorder (`motionExport.ts`).
 */
export async function exportVideoWebCodecs(
  opts: WebCodecsExportOptions,
): Promise<WebCodecsExportResult> {
  if (!WEBCODECS_EXPORT_ENABLED) {
    throw new Error(WEBCODECS_DISABLED_REASON);
  }
  return exportMov(opts);
}

/**
 * MOV Route 1 (CH-48): VideoEncoder (H.264) → Mediabunny
 * `MovOutputFormat`, a real QuickTime container, no re-encode, no
 * upload. Fails honestly when the muxer cannot be loaded — the
 * error message names the failure; no file is produced, nothing is
 * renamed, nothing crashes. (Gate 2: the package is installed, so
 * a load failure now means the package/API is broken, not that
 * approval is pending.)
 */
export async function exportMov(
  opts: WebCodecsExportOptions,
): Promise<WebCodecsExportResult> {
  const fps = opts.fps ?? 30;
  // The muxer is loaded FIRST: while Gate 2 has not installed it,
  // this throws the honest "not yet available" error before any
  // frame is drawn, so no partial work and no fake file exist.
  const mod = await loadMediabunny();
  const encoded = await encodeFramesToChunks({
    width: opts.width,
    height: opts.height,
    durationSec: opts.durationSec,
    fps,
    bitrateMbps: opts.bitrateMbps,
    settings: opts.settings,
    drawFrame: opts.drawFrame,
    onProgress: opts.onProgress,
    signal: opts.signal,
  });
  const muxer = new MediabunnyMovMuxer(mod);
  for (const { chunk, meta } of encoded.chunks) {
    await muxer.addChunk(chunk, meta);
  }
  if (muxer.chunksRejected > 0) {
    throw new Error(
      `MOV muxing failed: ${muxer.chunksRejected} of ${encoded.chunks.length} encoded chunks were rejected by the muxer (${muxer.errors[0] ?? "no detail"}). No file was kept.`,
    );
  }
  const blob = await muxer.finalize();
  return {
    blob,
    url: URL.createObjectURL(blob),
    format: "mov",
    sizeBytes: blob.size,
    fps,
    scheduler: encoded.scheduler,
    chunksAccepted: muxer.chunksAccepted,
    chunksRejected: muxer.chunksRejected,
    muxerErrors: muxer.errors,
    settings: opts.settings,
  };
}

// ---------------------------------------------------------------------------
// CH-56 — WebCodecs MP4 export (STAGED, flag-gated, not live)
// ---------------------------------------------------------------------------

export type WebCodecsMp4ExportOptions = {
  width: number;
  height: number;
  durationSec: number;
  /** Only "mp4" is implemented here — the owner's format. */
  format: "mp4";
  bitrateMbps?: number;
  fps?: 30 | 60;
  settings?: ExportSettings;
  drawFrame: (ctx: CanvasRenderingContext2D, t01: number) => void;
  onProgress?: (p01: number) => void;
  signal?: AbortSignal;
};

export type WebCodecsMp4ExportResult = {
  blob: Blob;
  url: string;
  format: "mp4";
  sizeBytes: number;
  fps: number;
  scheduler: SchedulerStats;
  /** Muxer counters: every pushed chunk accounted for. */
  chunksAccepted: number;
  chunksRejected: number;
  muxerErrors: string[];
  settings?: ExportSettings;
};

/**
 * The WebCodecs MP4 export path (CH-56). Same explicit-timestamp
 * encoder as the MOV path (`encodeFramesToChunks` — frame i at
 * i × 1,000,000 / fps µs, so duration is exact by construction no
 * matter how long drawing takes), muxed to MP4 by mediabunny
 * instead of QuickTime. DISABLED by default: throws
 * `WEBCODECS_DISABLED_REASON` while `WEBCODECS_EXPORT_ENABLED` is
 * false. Classic `runJob` calls this when the flag is on; the
 * MediaRecorder path is untouched while the flag is off. Do NOT flip
 * the flag without Gate 2/3 approval — the wiring is staged only.
 */
export async function exportMp4WebCodecs(
  opts: WebCodecsMp4ExportOptions,
): Promise<WebCodecsMp4ExportResult> {
  if (!WEBCODECS_EXPORT_ENABLED) {
    throw new Error(WEBCODECS_DISABLED_REASON);
  }
  const fps = opts.fps ?? 30;
  // The muxer is loaded FIRST: a load failure throws an honest
  // MP4-specific error before any frame is drawn, so no partial
  // work and no fake file exist. (loadMediabunny's own error names
  // MOV, so it is reworded here.)
  let mod: MediabunnyModule;
  try {
    mod = await loadMediabunny();
  } catch (e) {
    throw new Error(
      `MP4 (WebCodecs) muxing is not available — the muxer could not be loaded (${e instanceof Error ? e.message : String(e)}). MediaRecorder export still works.`,
    );
  }
  const encoded = await encodeFramesToChunks({
    width: opts.width,
    height: opts.height,
    durationSec: opts.durationSec,
    fps,
    bitrateMbps: opts.bitrateMbps,
    settings: opts.settings,
    drawFrame: opts.drawFrame,
    onProgress: opts.onProgress,
    signal: opts.signal,
  });
  const muxer = new MediabunnyMp4Muxer(mod);
  for (const { chunk, meta } of encoded.chunks) {
    await muxer.addChunk(chunk, meta);
  }
  if (muxer.chunksRejected > 0) {
    throw new Error(
      `MP4 muxing failed: ${muxer.chunksRejected} of ${encoded.chunks.length} encoded chunks were rejected by the muxer (${muxer.errors[0] ?? "no detail"}). No file was kept.`,
    );
  }
  const blob = await muxer.finalize();
  return {
    blob,
    url: URL.createObjectURL(blob),
    format: "mp4",
    sizeBytes: blob.size,
    fps,
    scheduler: encoded.scheduler,
    chunksAccepted: muxer.chunksAccepted,
    chunksRejected: muxer.chunksRejected,
    muxerErrors: muxer.errors,
    settings: opts.settings,
  };
}

// ---------------------------------------------------------------------------
// CH-47 — the MOV spike (design + measurement; the RUN is Gate 2)
// ---------------------------------------------------------------------------

export type MovSpikeOptions = {
  /** Defaults to the fixed spike spec: 5 s, 1280×720, 30 FPS. */
  width?: number;
  height?: number;
  durationSec?: number;
  fps?: 30 | 60;
  bitrateMbps?: number;
  drawFrame: (ctx: CanvasRenderingContext2D, t01: number) => void;
  onProgress?: (p01: number) => void;
  signal?: AbortSignal;
};

export type MovSpikeResult = {
  /** True ONLY when the spike did not run because the muxer package
      is absent (Gate 2 pending). Any other failure is recorded in
      `errors` with `skipped: false` — a failed spike must read as a
      failure, never as a skip. */
  skipped: boolean;
  skipReason?: string;
  framesExpected: number;
  framesPushed: number;
  /** Encoded chunks handed to the muxer. */
  chunksIn: number;
  chunksAccepted: number;
  chunksRejected: number;
  errors: string[];
  decoderConfigCaptured: boolean;
  /** Finished file size in bytes, null when no file was produced. */
  byteSize: number | null;
  /** chunksAccepted / framesPushed, null when nothing was pushed. */
  retention: number | null;
  /** The muxed file — present only when muxing succeeded. */
  blob?: Blob;
  scheduler: SchedulerStats | null;
  wallMs: number;
};

/**
 * The MOV spike (CH-47, scope §8.5). Encodes exactly
 * `durationSec × fps` frames (150 by default) with explicit
 * timestamps, captures the decoder config from the first keyframe,
 * feeds every chunk in order to the muxer, finalises, and records
 * byte size. It RETURNS measurements — it does not judge itself:
 * the runner (`scripts/test-mov-spike.ts`) applies the pass bar
 * with ffprobe as the authority (QuickTime container + h264 +
 * 150 frames ±2% + VLC/QuickTime playback), because the muxer's own
 * success callback is not evidence.
 *
 * While the package is absent this returns `{ skipped: true,
 * skipReason: MOV_NOT_AVAILABLE_REASON, ... }` — the spike is
 * PENDING Gate 2, not failed. The spike is NOT gated on the product
 * flag: it is a test, run explicitly by the runner, not a product
 * export.
 */
export async function runMovSpike(
  opts: MovSpikeOptions,
): Promise<MovSpikeResult> {
  const startedAt = performance.now();
  const width = opts.width ?? MOV_SPIKE_SPEC.width;
  const height = opts.height ?? MOV_SPIKE_SPEC.height;
  const durationSec = opts.durationSec ?? MOV_SPIKE_SPEC.durationSec;
  const fps = opts.fps ?? MOV_SPIKE_SPEC.fps;
  const framesExpected = Math.round(durationSec * fps);
  const wallMs = () => Math.round(performance.now() - startedAt);

  // The muxer load is the Gate 2 gate: absent package → skip.
  let mod: MediabunnyModule;
  try {
    mod = await loadMediabunny();
  } catch (e) {
    return {
      skipped: true,
      skipReason:
        e instanceof Error ? e.message : MOV_NOT_AVAILABLE_REASON,
      framesExpected,
      framesPushed: 0,
      chunksIn: 0,
      chunksAccepted: 0,
      chunksRejected: 0,
      errors: [],
      decoderConfigCaptured: false,
      byteSize: null,
      retention: null,
      scheduler: null,
      wallMs: wallMs(),
    };
  }

  if (!isWebCodecsSupported()) {
    return {
      skipped: false,
      framesExpected,
      framesPushed: 0,
      chunksIn: 0,
      chunksAccepted: 0,
      chunksRejected: 0,
      errors: [WEBCODECS_UNSUPPORTED_REASON],
      decoderConfigCaptured: false,
      byteSize: null,
      retention: null,
      scheduler: null,
      wallMs: wallMs(),
    };
  }

  let encoded: EncodedChunks;
  try {
    encoded = await encodeFramesToChunks({
      width,
      height,
      durationSec,
      fps,
      bitrateMbps: opts.bitrateMbps,
      drawFrame: opts.drawFrame,
      onProgress: opts.onProgress,
      signal: opts.signal,
    });
  } catch (e) {
    return {
      skipped: false,
      framesExpected,
      framesPushed: 0,
      chunksIn: 0,
      chunksAccepted: 0,
      chunksRejected: 0,
      errors: [
        `Encoding failed: ${e instanceof Error ? e.message : String(e)}`,
      ],
      decoderConfigCaptured: false,
      byteSize: null,
      retention: null,
      scheduler: null,
      wallMs: wallMs(),
    };
  }

  const muxer = new MediabunnyMovMuxer(mod);
  for (const { chunk, meta } of encoded.chunks) {
    await muxer.addChunk(chunk, meta);
  }
  const errors = [...encoded.errors, ...muxer.errors];
  let blob: Blob | undefined;
  let byteSize: number | null = null;
  try {
    blob = await muxer.finalize();
    byteSize = blob.size;
  } catch (e) {
    errors.push(
      `Muxer finalise failed: ${e instanceof Error ? e.message : String(e)}`,
    );
  }
  const retention =
    encoded.framesPushed > 0
      ? muxer.chunksAccepted / encoded.framesPushed
      : null;
  return {
    skipped: false,
    framesExpected,
    framesPushed: encoded.framesPushed,
    chunksIn: encoded.chunks.length,
    chunksAccepted: muxer.chunksAccepted,
    chunksRejected: muxer.chunksRejected,
    errors,
    decoderConfigCaptured: encoded.decoderConfigCaptured,
    byteSize,
    retention,
    blob,
    scheduler: encoded.scheduler,
    wallMs: wallMs(),
  };
}
