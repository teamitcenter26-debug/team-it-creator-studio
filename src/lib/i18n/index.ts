import { admin } from "./admin";
import { auth } from "./auth";
import { classes } from "./classes";
import { common } from "./common";
import { dashboard } from "./dashboard";
import { designs } from "./designs";
import { home } from "./home";
import { legal } from "./legal";
import { toolsMeta } from "./toolsMeta";
import { toolsMisc } from "./toolsMisc";
import { video } from "./video";
import type { Dict } from "./types";

/**
 * Merged translation dictionary for the whole site (owner, 2026-12-08).
 * Each area keeps its own file so the dictionaries stay maintainable;
 * keys are namespaced by area (nav.*, home.*, pricing.*, auth.*,
 * dash.*, admin.*, tools.*, video.*, legal.*). Missing keys fall back
 * to English, then to the key itself (see src/lib/language.tsx).
 */
export const DICT: Dict = {
  ...common,
  ...home,
  ...auth,
  ...classes,
  ...dashboard,
  ...toolsMeta,
  ...toolsMisc,
  ...video,
  ...admin,
  ...legal,
  ...designs,
};
