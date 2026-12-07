/**
 * Video Studio — auto canvas (CH-06, Gate 1 / P3).
 *
 * Recommends the frame ratio from the uploaded image's dimensions
 * (plus the analysis result where available) — the C7 fix. A
 * recommendation only: the contributor can always pick another ratio,
 * and with Auto Canvas off the ratio never changes by itself
 * (T-CAN-3). Pure, no DOM.
 */

export type CanvasRatio = "16:9" | "9:16" | "1:1" | "4:5";

export type AutoCanvasResult = {
  ratio: CanvasRatio;
  reason: string;
  /** The recommended ratio keeps the subject in frame (cover-fit
      crop under 30% on the cropped edge). */
  subjectSafe: boolean;
  /** Set when even the best ratio crops heavily (very wide / tall
      source) — the UI shows it as a subject-safety note. */
  note?: string;
};

const RATIO_ASPECT: Record<CanvasRatio, number> = {
  "16:9": 16 / 9,
  "9:16": 9 / 16,
  "1:1": 1,
  "4:5": 4 / 5,
};

/**
 * Cover-fit crop fraction when a `imageAspect` (w/h) photo is framed
 * at `ratio`: the share of the cropped edge that is lost. 0 means
 * the photo's shape already is the ratio.
 */
export function cropFraction(imageAspect: number, ratio: CanvasRatio): number {
  if (!(imageAspect > 0)) return 0;
  const target = RATIO_ASPECT[ratio];
  return 1 - Math.min(imageAspect / target, target / imageAspect);
}

/**
 * One-line subject-safety note for framing an image at a ratio, or
 * null when the crop is safe. A chosen ratio that would crop heavily
 * gets a warning instead of a silent subject crop (CH-06).
 */
export function ratioCropNote(
  image: { width: number; height: number },
  ratio: CanvasRatio,
): string | null {
  if (!(image.width > 0 && image.height > 0)) return null;
  const crop = cropFraction(image.width / image.height, ratio);
  if (crop <= 0.3) return null;
  const direction = image.width / image.height > RATIO_ASPECT[ratio] ? "sides" : "top and bottom";
  return (
    `Framing this ${image.width}×${image.height} photo at ${ratio} crops about ` +
    `${Math.round(crop * 100)}% off the ${direction} — check the subject stays in frame.`
  );
}

/**
 * Recommend the frame ratio for an image. Wide → 16:9, square-ish →
 * 1:1, tall → 4:5, very tall → 9:16. `analysis` is accepted for the
 * future (a category could steer the ratio) and is unused today —
 * the dimensions alone decide, and the reason says so.
 */
export function autoCanvas(
  image: { width: number; height: number },
  _analysis?: { category?: string | null } | null,
): AutoCanvasResult {
  const w = image.width;
  const h = image.height;
  if (!(w > 0 && h > 0)) {
    return { ratio: "16:9", reason: "No image size to read — keeping 16:9.", subjectSafe: true };
  }
  const aspect = w / h;
  let ratio: CanvasRatio;
  let reason: string;
  if (aspect >= 1.2) {
    ratio = "16:9";
    reason = `Wide photo (${w}×${h}) — 16:9 keeps the whole width in frame.`;
  } else if (aspect >= 0.9) {
    ratio = "1:1";
    reason = `Near-square photo (${w}×${h}) — 1:1 fits it with almost no crop.`;
  } else if (aspect >= 0.75) {
    ratio = "4:5";
    reason = `Tall photo (${w}×${h}) — 4:5 fits it with almost no crop.`;
  } else {
    ratio = "9:16";
    reason = `Portrait photo (${w}×${h}) — 9:16 keeps the whole height in frame.`;
  }
  const crop = cropFraction(aspect, ratio);
  const subjectSafe = crop <= 0.3;
  const note =
    aspect > 2.5
      ? "Very wide panorama — even 16:9 crops the top and bottom; check the subject stays in frame."
      : aspect < 0.4
        ? "Very tall photo — even 9:16 crops the sides; check the subject stays in frame."
        : undefined;
  return { ratio, reason, subjectSafe, note };
}
