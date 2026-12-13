/** Checkerboard shown behind transparent previews — on the
 *  detail page (with a White toggle) and, per the owner's
 *  2026-12-13 order, first thing on the listing cards too.
 *  Colour matched to the owner's reference screenshot
 *  (2026-12-13 ~11:05): classic light-gray transparency
 *  checkerboard, white + light gray squares. */
export const CHECKERBOARD_STYLE = {
  backgroundColor: "#ffffff",
  backgroundImage:
    "linear-gradient(45deg, #e2e2e2 25%, transparent 25%), linear-gradient(-45deg, #e2e2e2 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #e2e2e2 75%), linear-gradient(-45deg, transparent 75%, #e2e2e2 75%)",
  backgroundSize: "16px 16px",
  backgroundPosition: "0 0, 0 8px, 8px -8px, -8px 0px",
} as const;
