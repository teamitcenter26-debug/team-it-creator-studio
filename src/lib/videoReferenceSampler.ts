/**
 * Video Studio — video-reference sampler (CH-25, Gate 1 / P4).
 *
 * The old `loadVideoReference` sought and sampled without waiting, so
 * it captured the same frame 5 times (C4) and a seek could hang
 * forever (C14). This sampler waits for the frame to actually be
 * presented after each seek:
 *
 *   1. Seek, then wait for `requestVideoFrameCallback` (2 s timeout).
 *   2. If rVFC never fires for the paused video — KNOWN CONSTRAINT
 *      (U-06): it never fired in 90 s in headless Chromium during the
 *      investigation, and is unproven in real Chrome — fall back to
 *      playing the video muted at 0.25× and sampling on `timeupdate`.
 *   3. If two tiles are pixel-identical, re-sample once at ±5% of the
 *      duration. A tile that is still identical afterwards is kept
 *      but flagged, never silently.
 *   4. Dark-source tiles (mean brightness < 60) are brightened with
 *      `brightness(1.8)` for Gemini, and the caller is told (S5).
 *
 * The sampler never hangs forever: every wait is bounded (2 s per
 * seek, 2 s per rVFC wait, 5 s per play fallback, 5 s for metadata),
 * and a bad/corrupt file aborts with a clear message.
 *
 * Pure browser code, no React — the harness drives it directly
 * through the test page.
 */

/** How many frames are sampled from a reference video. */
export const SAMPLER_TILE_COUNT = 5;
/** Per-seek timeout: a seek that does not finish in this long aborts
    the whole sample with a clear message (C14). */
export const SAMPLER_SEEK_TIMEOUT_MS = 2000;
/** Per-seek wait for requestVideoFrameCallback after `seeked`. */
export const SAMPLER_RVFC_TIMEOUT_MS = 2000;
/** Bound for the play-at-0.25× fallback wait (per tile). */
export const SAMPLER_PLAY_TIMEOUT_MS = 5000;
/** Bound for the initial metadata load. */
export const SAMPLER_METADATA_TIMEOUT_MS = 5000;
/** Tile size on the contact sheet handed to Gemini. */
export const SAMPLER_TILE_W = 640;
export const SAMPLER_TILE_H = 360;
/** Mean brightness below this → the tile is dark for Gemini (S5). */
export const SAMPLER_DARK_BRIGHTNESS = 60;
/** Brightening applied to dark-source tiles for Gemini. */
export const SAMPLER_BRIGHTEN_FILTER = "brightness(1.8)";
/** Re-sample offset when two tiles are pixel-identical (±5% of the
    video duration). */
export const SAMPLER_RESAMPLE_FRACTION = 0.05;
/** Minimum playable duration worth sampling: 5 tiles need distinct
    times, and below 1 s the samples sit within ~0.2 s of each other
    — no motion timing can be read. A shorter file is either
    truncated or not a usable motion reference. */
export const SAMPLER_MIN_DURATION_SEC = 1;
/** Working size for the per-tile hash/brightness read. */
const TILE_PROBE_W = 160;
const TILE_PROBE_H = 90;

/** How one tile's frame was actually presented. */
export type SamplerWaitMethod = "rvfc" | "play";

export type SamplerTile = {
  /** Video time the tile was sampled at (seconds). */
  time: number;
  /** Hash of the tile's pixels (final pixels, after brightening). */
  hash: string;
  /** Mean brightness 0–255 of the tile's final pixels. */
  meanBrightness: number;
  /** True when this tile was brightened for Gemini (dark source). */
  brightened: boolean;
  /** True when this tile was re-sampled once at ±5% (it matched the
      previous tile pixel-for-pixel the first time). */
  resampled: boolean;
  /** How the frame was presented for this tile. */
  waitMethod: SamplerWaitMethod;
};

export type SampleVideoReferenceResult = {
  /** 5-tile contact sheet (JPEG) handed to Gemini. */
  sheetDataUrl: string;
  /** Video duration in seconds (10 s fallback when unreadable). */
  duration: number;
  tiles: SamplerTile[];
  /** True when any tile was brightened (dark source, S5). */
  darkSource: boolean;
  /** True when a tile was still pixel-identical to its neighbour
      after the one ±5% re-sample — kept, but flagged, never silent. */
  identicalAfterResample: boolean;
  /** "rvfc" only when every tile presented via rVFC; "play" as soon
      as any tile needed the play fallback (U-06). */
  waitMethod: SamplerWaitMethod;
  /** Wall-clock for the whole sample, milliseconds. */
  samplerMs: number;
};

const CORRUPT_MESSAGE =
  "That video could not be read — it may be corrupt or in an unsupported format. Please try an MP4 or WebM file, or use an image instead.";

/** FNV-1a hash of sampled pixels — identical frames hash identical. */
function hashPixels(data: Uint8ClampedArray): string {
  let h = 0x811c9dc5;
  // Every 4th pixel is plenty to tell two frames apart, and keeps
  // the hash cheap on a 160×90 probe.
  for (let i = 0; i < data.length; i += 16) {
    h ^= data[i]! | (data[i + 1]! << 8) | (data[i + 2]! << 16);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16);
}

function meanBrightness(data: Uint8ClampedArray): number {
  let total = 0;
  let n = 0;
  for (let i = 0; i < data.length; i += 16) {
    total += (data[i]! + data[i + 1]! + data[i + 2]!) / 3;
    n++;
  }
  return n === 0 ? 0 : total / n;
}

function waitForEvent(
  target: HTMLVideoElement,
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

type RvfVideo = HTMLVideoElement & {
  requestVideoFrameCallback?: (
    cb: (now: number, metadata: { presentedFrames: number; mediaTime: number }) => void,
  ) => number;
};

/** Wait for one presented frame after a seek. False on timeout or
    when the browser has no rVFC at all. */
function waitForPresentedFrame(video: RvfVideo, timeoutMs: number): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof video.requestVideoFrameCallback !== "function") {
      resolve(false);
      return;
    }
    const timer = setTimeout(() => resolve(false), timeoutMs);
    try {
      video.requestVideoFrameCallback(() => {
        clearTimeout(timer);
        resolve(true);
      });
    } catch {
      clearTimeout(timer);
      resolve(false);
    }
  });
}

/**
 * Seek to `t` (2 s timeout), then wait for the frame to be
 * presented. Returns how the frame was presented. Throws on a seek
 * that never lands or a frame that never presents by either route.
 */
async function seekAndPresent(
  video: RvfVideo,
  t: number,
): Promise<{ method: SamplerWaitMethod; presentedAt: number }> {
  video.currentTime = Math.max(0, t);
  const sought = await waitForEvent(video, "seeked", SAMPLER_SEEK_TIMEOUT_MS);
  if (!sought) {
    throw new Error(
      `Video seek timed out after ${SAMPLER_SEEK_TIMEOUT_MS / 1000} s at ${t.toFixed(2)} s — the file may be corrupt or unsupported. ${CORRUPT_MESSAGE}`,
    );
  }
  if (await waitForPresentedFrame(video, SAMPLER_RVFC_TIMEOUT_MS)) {
    return { method: "rvfc", presentedAt: video.currentTime };
  }
  // U-06 fallback: rVFC never fired for the paused video. Play muted
  // at 0.25× and sample on timeupdate — the frame is presented for
  // real this way, at the cost of the play/pause round trip.
  video.playbackRate = 0.25;
  try {
    await video.play();
  } catch {
    throw new Error(`The video could not be played to read a frame at ${t.toFixed(2)} s. ${CORRUPT_MESSAGE}`);
  }
  try {
    const presented = await new Promise<boolean>((resolve) => {
      const timer = setTimeout(() => resolve(false), SAMPLER_PLAY_TIMEOUT_MS);
      const onTick = () => {
        if (video.currentTime >= t - 0.05) {
          clearTimeout(timer);
          video.removeEventListener("timeupdate", onTick);
          resolve(true);
        }
      };
      video.addEventListener("timeupdate", onTick);
    });
    if (!presented) {
      throw new Error(
        `No video frame arrived within ${SAMPLER_PLAY_TIMEOUT_MS / 1000} s of playing from ${t.toFixed(2)} s. ${CORRUPT_MESSAGE}`,
      );
    }
    return { method: "play", presentedAt: video.currentTime };
  } finally {
    video.pause();
    video.playbackRate = 1;
  }
}

/**
 * Sample 5 frames from a reference video into a contact sheet.
 * Never hangs forever — every wait is bounded — and never returns 5
 * identical tiles silently: identical neighbours trigger one ±5%
 * re-sample, and a tile still identical afterwards is flagged in
 * the result.
 */
export async function sampleVideoReference(file: File): Promise<SampleVideoReferenceResult> {
  const startedAt = performance.now();
  const url = URL.createObjectURL(file);
  const video = document.createElement("video") as RvfVideo;
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  // The video MUST be in the document for requestVideoFrameCallback
  // to count presented frames (see exportVerify.ts): a detached
  // element is never presented. Tiny and nearly transparent; removed
  // again in the finally below.
  video.style.cssText =
    "position:fixed;left:0;top:0;width:160px;height:90px;opacity:0.01;pointer-events:none;";
  document.body.appendChild(video);
  video.src = url;
  try {
    const loaded = await new Promise<boolean>((resolve) => {
      const timer = setTimeout(() => resolve(false), SAMPLER_METADATA_TIMEOUT_MS);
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
    if (!loaded) throw new Error(CORRUPT_MESSAGE);
    let duration = video.duration;
    if (!Number.isFinite(duration)) {
      // MediaRecorder-produced files report Infinity until the end
      // is probed: seek far past the end and the browser clamps to
      // the real duration (durationchange / seeked). Without this,
      // the sampler would seek past the real content and stall.
      await new Promise<void>((resolve) => {
        const timer = setTimeout(() => resolve(), SAMPLER_METADATA_TIMEOUT_MS);
        const onChange = () => {
          clearTimeout(timer);
          video.removeEventListener("durationchange", onChange);
          video.removeEventListener("seeked", onChange);
          resolve();
        };
        video.addEventListener("durationchange", onChange);
        video.addEventListener("seeked", onChange);
        try {
          video.currentTime = Number.MAX_SAFE_INTEGER;
        } catch {
          resolve();
        }
      });
      duration = video.duration;
    }
    if (!Number.isFinite(duration) || duration <= 0) duration = 10;
    // A severely truncated file probes to a degenerate playable
    // duration (the 2% fixture probes to 0.13 s) — it still "seeks"
    // and still draws near-identical near-white frames, so the tile
    // checks alone cannot tell it from a static clip. Below 1 s no
    // motion timing can be read from 5 samples at all, so refuse
    // with a clear message (naming the image path) instead of
    // sampling a file that is truncated or not a usable reference.
    if (duration < SAMPLER_MIN_DURATION_SEC) {
      throw new Error(
        `The video is too short to sample frames from (${duration.toFixed(2)} s) — it may be truncated. Please try a longer video, or use an image instead.`,
      );
    }

    const sheet = document.createElement("canvas");
    sheet.width = SAMPLER_TILE_W * SAMPLER_TILE_COUNT;
    sheet.height = SAMPLER_TILE_H;
    const sctx = sheet.getContext("2d");
    if (!sctx) throw new Error("This browser cannot read video frames.");
    const probe = document.createElement("canvas");
    probe.width = TILE_PROBE_W;
    probe.height = TILE_PROBE_H;
    const pctx = probe.getContext("2d");
    if (!pctx) throw new Error("This browser cannot read video frames.");

    const tiles: SamplerTile[] = [];
    let darkSource = false;
    let identicalAfterResample = false;
    let waitMethod: SamplerWaitMethod = "rvfc";

    const sampleOne = async (seekTo: number): Promise<SamplerTile> => {
      const presented = await seekAndPresent(video, seekTo);
      if (presented.method === "play") waitMethod = "play";
      // Draw to the small probe first: brightness + hash are read
      // from the pixels Gemini will actually see.
      pctx.filter = "none";
      pctx.drawImage(video, 0, 0, TILE_PROBE_W, TILE_PROBE_H);
      let pixels = pctx.getImageData(0, 0, TILE_PROBE_W, TILE_PROBE_H).data;
      let brightness = meanBrightness(pixels);
      let brightened = false;
      if (brightness < SAMPLER_DARK_BRIGHTNESS) {
        // S5: a dark source reads as near-black to Gemini — brighten
        // the tile (and flag it) instead of sending a black frame.
        brightened = true;
        darkSource = true;
        pctx.filter = SAMPLER_BRIGHTEN_FILTER;
        pctx.drawImage(video, 0, 0, TILE_PROBE_W, TILE_PROBE_H);
        pctx.filter = "none";
        pixels = pctx.getImageData(0, 0, TILE_PROBE_W, TILE_PROBE_H).data;
        brightness = meanBrightness(pixels);
      }
      return {
        time: presented.presentedAt,
        hash: hashPixels(pixels),
        meanBrightness: brightness,
        brightened,
        resampled: false,
        waitMethod: presented.method,
      };
    };

    for (let i = 0; i < SAMPLER_TILE_COUNT; i++) {
      const seekTo = Math.min(duration - 0.05, Math.max(0, duration * (0.1 + i * 0.2)));
      let tile = await sampleOne(seekTo);
      const prev = tiles[i - 1];
      if (prev && tile.hash === prev.hash) {
        // C4: two tiles pixel-identical — re-sample once at ±5% of
        // the duration, further along when there is room, else back.
        const alt =
          seekTo + duration * SAMPLER_RESAMPLE_FRACTION <= duration - 0.05
            ? seekTo + duration * SAMPLER_RESAMPLE_FRACTION
            : seekTo - duration * SAMPLER_RESAMPLE_FRACTION;
        const retry = await sampleOne(Math.max(0, alt));
        retry.resampled = true;
        tile = retry;
        if (tile.hash === prev.hash) identicalAfterResample = true;
      }
      tiles.push(tile);
      // The sheet carries the brightened pixels, matching the hash.
      sctx.filter = tile.brightened ? SAMPLER_BRIGHTEN_FILTER : "none";
      sctx.drawImage(video, i * SAMPLER_TILE_W, 0, SAMPLER_TILE_W, SAMPLER_TILE_H);
      sctx.filter = "none";
    }

    // A file with no decodable frames still "seeks" fine — the
    // browser fires `seeked` and draws black — so a truncated file
    // can come back as 5 black tiles instead of an error. Five
    // essentially-black tiles (after the brightening attempt) mean
    // there is no readable picture here at all: abort with a clear
    // message instead of sending black frames to Gemini. (A real
    // dark video brightens well above this threshold.)
    if (tiles.every((t) => t.meanBrightness < 5)) {
      throw new Error(
        `The video contains no readable frames — it may be corrupt or truncated. ${CORRUPT_MESSAGE}`,
      );
    }
    // One distinct frame across all 5 samples means no motion timing
    // could be read from this video at all — a truncated file
    // repeats its one decodable frame, and a still-image clip has no
    // motion to time. Abort (with the image path named) instead of
    // returning 5 identical tiles: the flag alone would send Gemini
    // a contact sheet with no information in it.
    if (new Set(tiles.map((t) => t.hash)).size <= 1) {
      throw new Error(
        "The video appears to contain only a single still frame — no motion could be sampled from it. Please use an image instead, or try a different video.",
      );
    }

    return {
      sheetDataUrl: sheet.toDataURL("image/jpeg", 0.85),
      duration,
      tiles,
      darkSource,
      identicalAfterResample,
      waitMethod,
      samplerMs: Math.round(performance.now() - startedAt),
    };
  } finally {
    try {
      video.pause();
    } catch {
      // Ignore — teardown only.
    }
    video.remove();
    URL.revokeObjectURL(url);
  }
}
