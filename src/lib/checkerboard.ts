/** Checkerboard shown behind transparent previews — on the
 *  detail page (with a White toggle) and, per the owner's
 *  2026-12-13 order, first thing on the listing cards too. */
export const CHECKERBOARD_STYLE = {
  backgroundColor: "#ffffff",
  backgroundImage:
    "linear-gradient(45deg, #d8dee9 25%, transparent 25%), linear-gradient(-45deg, #d8dee9 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #d8dee9 75%), linear-gradient(-45deg, transparent 75%, #d8dee9 75%)",
  backgroundSize: "20px 20px",
  backgroundPosition: "0 0, 0 10px, 10px -10px, -10px 0px",
} as const;
