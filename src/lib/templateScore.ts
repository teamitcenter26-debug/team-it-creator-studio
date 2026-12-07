/**
 * Video Studio — template scorer (CH-05, Gate 1 / P3).
 *
 * Scores all 17 templates 0–100 with one fixed, published formula —
 * no hidden weights, no per-template special cases outside this file.
 *
 *   category match      +40  — the template's content is the scene's
 *                               content (a chart photo → finchart).
 *                               With no scene at all, a template that
 *                               needs no photo matches the "make a
 *                               video from nothing" context.
 *   photo full-frame    +30  — the photo fills the frame (camera
 *                               styles, festive).
 *   photo overlay       +10  — the photo is placed over the template's
 *                               own background (starfield, bargraph).
 *   photo-discarding   −100  — the template draws its own scene and
 *                               the uploaded photo never appears…
 *                               UNLESS the scene explicitly IS that
 *                               content (a chart photo → finchart
 *                               recreates the chart; the content is
 *                               preserved, the pixels are redrawn).
 *   no-photo camera    −100  — a camera style (or festive) with no
 *                               photo has nothing to move.
 *   reference, no usable scene −100 — Reference Match with nothing
 *                               observed falls back to Zoom+Pan.
 *   ratio               ±10  — the frame ratio fits the photo's aspect
 *                               (+10) or fights it (−10); with no photo
 *                               there is nothing to crop, so +10.
 *   performance      0…−20  — from the capability probe's median draw
 *                               cost (CH-03): at or under the frame
 *                               slot costs 0; 3× the slot costs −20.
 *   measured pass       +10  — the template passed its matrix render
 *                               at this tier (no data yet → 0, and no
 *                               template is ever labelled Recommended
 *                               without it — T-SCR-5).
 *
 * Result is clamped to 0…100. `photoUsed` says whether the uploaded
 * photo (pixels, or — for a scene-explicit match — its observed
 * content) survives into the video.
 *
 * PHOTO BEHAVIOUR — verified against the draw code in
 * `drawMotionFrame` (MotionStudio.tsx), not guessed from the report:
 * the 7 discarding templates are exactly the branches that return
 * without ever calling drawImage / drawImageOverBackground:
 * finchart, infographic, tech, flow, sale, eid, newyear.
 * starfield and bargraph DO draw the photo (drawImageOverBackground,
 * 74% overlay). Camera styles + festive draw it full-frame.
 * `reference` redraws the observed elements, never the pixels.
 *
 * This module is pure (no imports, no DOM) so the scorer tests run
 * in plain Node (scripts/test-template-score.ts, CH-14).
 */

export type TemplateId =
  | "zoom-in"
  | "zoom-out"
  | "pan-left"
  | "pan-right"
  | "zoom-pan"
  | "drift"
  | "festive"
  | "starfield"
  | "bargraph"
  | "finchart"
  | "infographic"
  | "tech"
  | "flow"
  | "reference"
  | "sale"
  | "eid"
  | "newyear";

/** What the uploaded photo / observed scene explicitly is.
    "christmas" is the observer's "festive" (a Christmas/winter
    festive photo) — it is NOT Eid or New Year content. */
export type SceneCategory =
  | "financial-chart"
  | "bar-graph"
  | "infographic"
  | "sale"
  | "christmas"
  | "eid"
  | "newyear"
  | "tech"
  | "abstract"
  | "photo"
  | null;

/** What a template does with the uploaded photo. */
export type PhotoBehaviour = "full-frame" | "overlay" | "discards" | "reference";

/** Content a template recreates — the category-match key. */
export type TemplateContent =
  | "photo"
  | "christmas"
  | "eid"
  | "newyear"
  | "abstract"
  | "financial-chart"
  | "bar-graph"
  | "infographic"
  | "tech"
  | "sale"
  | "reference";

export const TEMPLATE_META: Record<
  TemplateId,
  {
    content: TemplateContent;
    behaviour: PhotoBehaviour;
    needsPhoto: boolean;
    /**
     * Scene categories this template explicitly recreates, so the
     * photo-discarding −100 is waived for them (the content is
     * preserved as observed elements, the pixels are redrawn).
     * finchart recreates any chart; eid/newyear recreate festive
     * scenes; the rest recreate only their own exact content.
     */
    explicitFor: SceneCategory[];
  }
> = {
  "zoom-in": { content: "photo", behaviour: "full-frame", needsPhoto: true, explicitFor: [] },
  "zoom-out": { content: "photo", behaviour: "full-frame", needsPhoto: true, explicitFor: [] },
  "pan-left": { content: "photo", behaviour: "full-frame", needsPhoto: true, explicitFor: [] },
  "pan-right": { content: "photo", behaviour: "full-frame", needsPhoto: true, explicitFor: [] },
  "zoom-pan": { content: "photo", behaviour: "full-frame", needsPhoto: true, explicitFor: [] },
  drift: { content: "photo", behaviour: "full-frame", needsPhoto: true, explicitFor: [] },
  festive: { content: "christmas", behaviour: "full-frame", needsPhoto: true, explicitFor: [] },
  starfield: { content: "abstract", behaviour: "overlay", needsPhoto: false, explicitFor: [] },
  bargraph: { content: "bar-graph", behaviour: "overlay", needsPhoto: false, explicitFor: [] },
  finchart: {
    content: "financial-chart",
    behaviour: "discards",
    needsPhoto: false,
    explicitFor: ["financial-chart", "bar-graph"],
  },
  infographic: {
    content: "infographic",
    behaviour: "discards",
    needsPhoto: false,
    explicitFor: ["infographic"],
  },
  tech: { content: "tech", behaviour: "discards", needsPhoto: false, explicitFor: ["tech"] },
  flow: { content: "abstract", behaviour: "discards", needsPhoto: false, explicitFor: ["abstract"] },
  reference: { content: "reference", behaviour: "reference", needsPhoto: false, explicitFor: [] },
  sale: { content: "sale", behaviour: "discards", needsPhoto: false, explicitFor: ["sale"] },
  eid: { content: "eid", behaviour: "discards", needsPhoto: false, explicitFor: ["eid"] },
  newyear: { content: "newyear", behaviour: "discards", needsPhoto: false, explicitFor: ["newyear"] },
};

/** All 17 template ids, in picker order. */
export const TEMPLATE_IDS: TemplateId[] = [
  "zoom-in",
  "zoom-out",
  "pan-left",
  "pan-right",
  "zoom-pan",
  "drift",
  "festive",
  "starfield",
  "bargraph",
  "finchart",
  "infographic",
  "tech",
  "flow",
  "reference",
  "sale",
  "eid",
  "newyear",
];

/**
 * The 7 photo-discarding templates (C19) — verified in
 * `drawMotionFrame`: their branches return without drawing the photo.
 */
export const PHOTO_DISCARDING_TEMPLATES: TemplateId[] = [
  "finchart",
  "infographic",
  "tech",
  "flow",
  "sale",
  "eid",
  "newyear",
];

/** The 7 templates that need a photo and have nothing to move without one (T-SCR-3). */
export const NO_PHOTO_EXCLUDED_TEMPLATES: TemplateId[] = [
  "zoom-in",
  "zoom-out",
  "pan-left",
  "pan-right",
  "zoom-pan",
  "drift",
  "festive",
];

/** Photo behaviour per template — the table the picker badges read. */
export const PHOTO_BEHAVIOUR: Record<TemplateId, PhotoBehaviour> = Object.fromEntries(
  TEMPLATE_IDS.map((id) => [id, TEMPLATE_META[id]!.behaviour]),
) as Record<TemplateId, PhotoBehaviour>;

export type ScoreInput = {
  /** An uploaded photo is loaded. */
  hasPhoto: boolean;
  /** What the photo / observed scene explicitly is (null = unknown). */
  sceneCategory?: SceneCategory;
  /** Gemini observed a usable element scene (Reference Match input). */
  sceneUsable?: boolean;
  /** Frame ratio the render will use. */
  ratio?: "16:9" | "9:16" | "1:1" | "4:5";
  /** Uploaded photo's aspect (width / height), when a photo is loaded. */
  imageAspect?: number | null;
  /** Probe median draw time in ms (CH-03), when measured. */
  probeMedianDrawMs?: number | null;
  /** Export frame rate the probe measured for. */
  fps?: 30 | 60;
  /** The template passed its matrix render at this tier (no data → false). */
  measuredPass?: boolean;
};

export type TemplateScore = {
  id: TemplateId;
  score: number;
  reason: string;
  /** The photo (pixels, or its observed content for a scene-explicit
      match) survives into the video. */
  photoUsed: boolean;
  photoBehaviour: PhotoBehaviour;
  categoryMatch: boolean;
  /** May be labelled Recommended: only with measured test data. */
  recommended: boolean;
};

const RATIO_ASPECT: Record<NonNullable<ScoreInput["ratio"]>, number> = {
  "16:9": 16 / 9,
  "9:16": 9 / 16,
  "1:1": 1,
  "4:5": 4 / 5,
};

/** Map a Classic reference-match subject to a scene category.
    The observer's "festive" means a Christmas/winter festive photo. */
export function subjectToSceneCategory(subject: string | null | undefined): SceneCategory {
  switch ((subject ?? "").toLowerCase()) {
    case "financial-chart":
      return "financial-chart";
    case "bar-graph":
      return "bar-graph";
    case "starfield":
      return "abstract";
    case "festive":
      return "christmas";
    default:
      return "photo";
  }
}

/** Map an Image-to-Motion plan category to a scene category. */
export function planCategoryToSceneCategory(
  category: string | null | undefined,
): SceneCategory {
  switch (category) {
    case "financial-graph":
      return "financial-chart";
    case "business-infographic":
      return "infographic";
    case "abstract-background":
      return "abstract";
    case "technology-graphics":
      return "tech";
    case "other":
      return "photo";
    default:
      return null;
  }
}

/**
 * Score one template for one context with the fixed formula above.
 * Pure — same input, same score, every time.
 */
export function scoreTemplate(id: TemplateId, input: ScoreInput): TemplateScore {
  const meta = TEMPLATE_META[id];
  const hasPhoto = input.hasPhoto;
  const sceneCategory = input.sceneCategory ?? null;
  const sceneUsable = input.sceneUsable ?? false;
  const reasons: string[] = [];
  let score = 0;

  // Category match (+40). The scene's content must be the
  // template's content: a chart photo matches finchart, not a camera
  // style. But a camera style's "photo" content matches any scene
  // that IS a photograph — generic photo, Christmas, Eid, New Year,
  // abstract — just not graphic content (charts, infographics, tech,
  // sale), where the graphic template is the match. A photo whose
  // content is not yet known counts as a generic photo, so camera
  // styles stay matchable before any auto-match runs. With no photo
  // and no scene at all, a template that needs no photo matches the
  // "make a video from nothing" context. Reference matches any
  // usable scene.
  const effectiveScene: SceneCategory =
    sceneCategory ?? (hasPhoto ? "photo" : null);
  const PHOTO_LIKE: SceneCategory[] = ["photo", "christmas", "eid", "newyear", "abstract"];
  let categoryMatch = false;
  if (effectiveScene !== null) {
    categoryMatch =
      meta.content === effectiveScene ||
      (meta.content === "photo" && PHOTO_LIKE.includes(effectiveScene)) ||
      (id === "reference" && sceneUsable);
  } else {
    categoryMatch = !meta.needsPhoto && !(id === "reference" && !sceneUsable);
  }
  if (categoryMatch) {
    score += 40;
    reasons.push("content matches the scene");
  }

  // Photo term. The scene-explicit exception: a discarding template
  // whose explicit content IS the scene recreates that content, so
  // the photo is used (as observed elements), not dropped.
  const sceneExplicit =
    sceneCategory !== null && meta.explicitFor.includes(sceneCategory);
  let photoUsed: boolean;
  if (!hasPhoto) {
    // No photo loaded: a template that needs one uses no photo;
    // a procedural template has nothing to discard.
    photoUsed = !meta.needsPhoto && (id !== "reference" || sceneUsable);
  } else if (id === "reference") {
    photoUsed = sceneUsable;
  } else if (meta.behaviour === "discards") {
    photoUsed = sceneExplicit;
  } else {
    photoUsed = true; // full-frame / overlay
  }
  if (hasPhoto) {
    if (meta.behaviour === "full-frame") {
      score += 30;
      reasons.push("photo fills the frame");
    } else if (meta.behaviour === "overlay") {
      score += 10;
      reasons.push("photo shown over the background");
    } else if (meta.behaviour === "discards") {
      if (sceneExplicit) {
        reasons.push("photo content recreated as this scene");
      } else {
        score -= 100;
        reasons.push("photo not used — this template draws its own scene");
      }
    } else if (id === "reference") {
      if (sceneUsable) reasons.push("reference scene redrawn from your photo");
      else {
        score -= 100;
        reasons.push("no usable scene observed — nothing to recreate");
      }
    }
  } else {
    // No photo: camera styles and festive have nothing to move;
    // reference without a usable scene draws a plain navy frame.
    if (meta.needsPhoto) {
      score -= 100;
      reasons.push("needs a photo — none loaded");
    } else if (id === "reference" && !sceneUsable) {
      score -= 100;
      reasons.push("needs an observed scene — none available");
    } else {
      reasons.push("needs no photo");
    }
  }

  // Ratio fit (±10) — +10 when the ratio fits the photo (or there
  // is no photo to crop), −10 when it crops the photo.
  if (hasPhoto && input.ratio && input.imageAspect && input.imageAspect > 0) {
    const target = RATIO_ASPECT[input.ratio];
    const fit = Math.abs(Math.log(input.imageAspect / target)) < 0.15;
    if (fit) {
      score += 10;
      reasons.push(`ratio ${input.ratio} fits the photo`);
    } else {
      score -= 10;
      reasons.push(`ratio ${input.ratio} crops the photo`);
    }
  } else if (!hasPhoto) {
    score += 10;
    reasons.push("no photo to crop at this ratio");
  }

  // Performance term (0 to −20) from the probe draw cost (CH-03):
  // at or under the frame slot costs nothing; 3× the slot costs −20.
  const median = input.probeMedianDrawMs ?? null;
  const fps = input.fps ?? 30;
  if (median !== null && median > 0) {
    const slotMs = 1000 / fps;
    const over = median / slotMs - 1;
    if (over > 0) {
      const penalty = Math.min(20, Math.round(over * 10));
      score -= penalty;
      reasons.push(`slow draw (${median.toFixed(1)} ms/frame) −${penalty}`);
    }
  }

  // Measured pass (+10) — the only route to a Recommended label.
  const measuredPass = input.measuredPass ?? false;
  if (measuredPass) {
    score += 10;
    reasons.push("passed its render test at this tier");
  }

  const clamped = Math.min(100, Math.max(0, score));
  return {
    id,
    score: clamped,
    reason: reasons.length > 0 ? reasons.join("; ") : "no strong match",
    photoUsed,
    photoBehaviour: meta.behaviour,
    categoryMatch,
    recommended: measuredPass && clamped >= 80,
  };
}

/** Score all 17 templates for one context, best first (ties keep picker order). */
export function scoreAllTemplates(input: ScoreInput): TemplateScore[] {
  return TEMPLATE_IDS.map((id) => scoreTemplate(id, input)).sort(
    (a, b) => b.score - a.score || TEMPLATE_IDS.indexOf(a.id) - TEMPLATE_IDS.indexOf(b.id),
  );
}

/** Best-scoring template for one context (null only when no templates exist). */
export function bestTemplate(input: ScoreInput, excludeId?: TemplateId): TemplateScore | null {
  const list = scoreAllTemplates(input).filter((s) => s.id !== excludeId);
  return list[0] ?? null;
}

/**
 * Constrained Random (CH-23 / T-RND-1): draw only from templates
 * scoring ≥ 50 for this context, uniformly, optionally excluding one
 * id (so Regenerate never repeats the current template when another
 * compatible one exists). Returns null when nothing scores ≥ 50 —
 * the caller falls back to the best-scoring template and says so.
 */
export function pickRandomTemplate(
  input: ScoreInput,
  rng: () => number = Math.random,
  excludeId?: TemplateId,
): TemplateScore | null {
  let pool = scoreAllTemplates(input).filter((s) => s.score >= 50);
  if (excludeId !== undefined) {
    const without = pool.filter((s) => s.id !== excludeId);
    if (without.length > 0) pool = without;
  }
  if (pool.length === 0) return null;
  const pick = pool[Math.floor(rng() * pool.length)]!;
  return pick;
}
