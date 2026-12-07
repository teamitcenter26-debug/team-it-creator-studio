/**
 * Video Studio — export configuration (CH-04, Gate 1 / P1).
 *
 * One source of truth for export settings and export dimensions, shared
 * by the Classic Studio and Image-to-Motion engines. Before this module
 * each engine derived its size from its own picker state, which is how
 * a 9:16 preview could produce a 16:9 file (C17).
 *
 * Nothing here touches pricing, plans, quotas, or any other page.
 */

export type ExportTier = "720p" | "1080p" | "1440p" | "4k";
export type ExportRatio = "16:9" | "9:16" | "1:1" | "4:5";
export type ExportFormat = "mp4" | "mov" | "webm";

/** Custom aspect ratio, as a width:height pair (e.g. { w: 4, h: 5 }). */
export type CustomRatio = { w: number; h: number };

export type ExportSettings = {
  /** Template id (Classic) or motion-plan id (Image-to-Motion). */
  template: string;
  /** Requested clip length in seconds. 30 s minimum (CH-53, P2). */
  duration: number;
  /** Frames per second the scheduler must enforce. */
  fps: 30 | 60;
  /** Resolution tier — the short edge is fixed by the tier. */
  tier: ExportTier;
  /** Frame aspect ratio. */
  ratio: ExportRatio;
  /** Container the user picked. MOV is selectable only after the P1-B
      spike passes; until then the UI must show it as unavailable. */
  format: ExportFormat;
  /** Target video bitrate in megabits per second. */
  bitrate: number;
  /** Hash of the source image (cache / dedupe key), "" when no image. */
  imageHash: string;
  /** Observed-scene id for reference-matched renders, "" otherwise. */
  sceneId: string;
  /** Only when the user picked a custom ratio. */
  customRatio?: CustomRatio;
};

/** Short-edge pixels per tier: "720p" means the frame's short edge is
    720 px, whatever the ratio (1280×720, 720×1280, 720×720, 720×900). */
export const TIER_SHORT_EDGE: Record<ExportTier, number> = {
  "720p": 720,
  "1080p": 1080,
  "1440p": 1440,
  "4k": 2160,
};

const RATIO_FRACTIONS: Record<ExportRatio, { w: number; h: number }> = {
  "16:9": { w: 16, h: 9 },
  "9:16": { w: 9, h: 16 },
  "1:1": { w: 1, h: 1 },
  "4:5": { w: 4, h: 5 },
};

/**
 * Export dimensions for a (tier, ratio) pair. The tier fixes the SHORT
 * edge; the ratio fixes the shape. Dimensions are always even (H.264
 * requires even width/height).
 *
 *   720p  → 1280×720 / 720×1280 / 720×720 / 720×900
 *   1080p → 1920×1080 / 1080×1920 / 1080×1080 / 1080×1350
 *   1440p → 2560×1440 / 1440×2560 / 1440×1440 / 1440×1800
 *   4K    → 3840×2160 / 2160×3840 / 2160×2160 / 2160×2700
 *
 * With `customRatio`, the frame keeps that aspect and fits inside the
 * tier's short edge (both edges evened down).
 */
export function getExportDimensions(
  tier: ExportTier,
  ratio: ExportRatio,
  customRatio?: CustomRatio,
): { w: number; h: number } {
  const shortEdge = TIER_SHORT_EDGE[tier];
  const frac =
    customRatio && customRatio.w > 0 && customRatio.h > 0
      ? customRatio
      : RATIO_FRACTIONS[ratio];
  const even = (n: number) => Math.max(2, Math.floor(n / 2) * 2);
  if (frac.w >= frac.h) {
    const h = shortEdge;
    const w = even((shortEdge * frac.w) / frac.h);
    return { w, h };
  }
  const w = shortEdge;
  const h = even((shortEdge * frac.h) / frac.w);
  return { w, h };
}

/** File extension for an export format (never used as format proof —
    the container is always read back from the file header, CH-02). */
export function formatExtension(format: ExportFormat): string {
  return format === "mp4" ? "mp4" : format === "mov" ? "mov" : "webm";
}

// ---------------------------------------------------------------------------
// Duration floor (CH-16/CH-32/CH-53, Gate 1 / P2) — one source of truth
// for the 30 s minimum, shared by both studios and the harness.
// ---------------------------------------------------------------------------

/** Minimum export duration in seconds (R7). Nothing may render shorter. */
export const MIN_EXPORT_DURATION_SEC = 30;
/** Maximum custom duration in seconds. */
export const MAX_EXPORT_DURATION_SEC = 120;
/** The exact rejection message for a custom duration below the floor —
    shown verbatim, never silently clamped up (CH-53). */
export const MIN_DURATION_REJECTION = "Minimum duration is 30 seconds";
/** The duration presets offered in both studios. */
export const EXPORT_DURATIONS: readonly number[] = [30, 45, 60, 90];

export type DurationValidation =
  | { ok: true; value: number }
  | { ok: false; error: string };

/**
 * Validate a duration the user typed (or a saved/Gemini value). Below
 * 30 s is REJECTED with the exact message — never silently raised to
 * 30. Above 120 s is clamped to 120 (the old max-clamp behaviour).
 */
export function validateDurationSeconds(value: number): DurationValidation {
  if (!Number.isFinite(value) || value < MIN_EXPORT_DURATION_SEC) {
    return { ok: false, error: MIN_DURATION_REJECTION };
  }
  return { ok: true, value: Math.min(MAX_EXPORT_DURATION_SEC, Math.floor(value)) };
}

/**
 * Clamp a stored / loaded duration into the legal range (for presets
 * and projects saved before the floor existed). This is for values
 * the user did not just type — typed values go through
 * `validateDurationSeconds` and its rejection instead.
 */
export function clampDurationSeconds(value: number): number {
  if (!Number.isFinite(value)) return MIN_EXPORT_DURATION_SEC;
  return Math.min(
    MAX_EXPORT_DURATION_SEC,
    Math.max(MIN_EXPORT_DURATION_SEC, Math.floor(value)),
  );
}

/**
 * Snap a suggested duration (Gemini, reference match) to the nearest
 * preset, never below the 30 s floor. Named in the UI where it is
 * applied, so a suggestion is never silently changed.
 */
export function nearestPresetDuration(value: number): number {
  const v = Number.isFinite(value) ? value : MIN_EXPORT_DURATION_SEC;
  const clamped = Math.max(MIN_EXPORT_DURATION_SEC, v);
  return EXPORT_DURATIONS.reduce((best, d) =>
    Math.abs(d - clamped) < Math.abs(best - clamped) ? d : best,
  );
}
