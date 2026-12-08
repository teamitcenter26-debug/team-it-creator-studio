/**
 * Per-page colour system (owner, voice call 2026-12-06 — colour
 * choices delegated to my analysis): every page / admin section has
 * its OWN accent colour, so a visitor always knows where they are —
 * Home is navy, Admission is cyan, Paid Class is amber, and so on.
 * The active nav link (site header) and the active admin tab show
 * in their section's colour: coloured bold text, a light tinted
 * background, and a solid coloured bar / border as the indicator.
 * Inactive links and tabs keep their plain neutral style.
 *
 * Rules of the analysis:
 * - Brand colours lead: Navy #08276A, Cyan #00ADF1, Indigo #4F46E5
 *   stay the site's identity; the extra hues are harmonious with
 *   them (sky, emerald, violet, amber, rose, orange, teal, green).
 * - TEXT colours are the darker 700-level shade (readable on white);
 *   the vivid brand hue is kept for the bar / border, so the colour
 *   still reads as the section's own. Cyan #00ADF1 as text on white
 *   would be too light, so its text uses cyan-dark #0093CE.
 * - Class strings are written out IN FULL here (no template-built
 *   class names): Tailwind only generates classes it can see in
 *   the source, so dynamic `text-[${hex}]` would silently vanish.
 */

export type SectionColour = {
  /** Accent hex (documentation / the bar colour). */
  hex: string;
  /** Text colour of the active link/tab — dark enough on white. */
  text: string;
  /** Light tinted background of the active link/tab. */
  tint: string;
  /** Solid bar / border colour of the active indicator. */
  bar: string;
  /** Border colour of the active admin tab pill. */
  border: string;
};

const NAVY: SectionColour = {
  hex: "#08276A",
  text: "text-[#08276A]",
  tint: "bg-[#08276A]/10",
  bar: "bg-[#08276A]",
  border: "border-[#08276A]",
};
const CYAN: SectionColour = {
  hex: "#00ADF1",
  text: "text-[#0093CE]",
  tint: "bg-[#00ADF1]/10",
  bar: "bg-[#00ADF1]",
  border: "border-[#00ADF1]",
};
/** Darker cyan — the offline sibling of the online Admission (cyan):
 *  same family, its own shade, so the two admission links/tabs never
 *  share a colour. */
const CYAN_DARK: SectionColour = {
  hex: "#0891B2",
  text: "text-[#0E7490]",
  tint: "bg-[#0891B2]/10",
  bar: "bg-[#0891B2]",
  border: "border-[#0891B2]",
};
const INDIGO: SectionColour = {
  hex: "#4F46E5",
  text: "text-[#4F46E5]",
  tint: "bg-[#4F46E5]/10",
  bar: "bg-[#4F46E5]",
  border: "border-[#4F46E5]",
};
const SKY: SectionColour = {
  hex: "#0284C7",
  text: "text-[#0369A1]",
  tint: "bg-[#0284C7]/10",
  bar: "bg-[#0284C7]",
  border: "border-[#0284C7]",
};
const EMERALD: SectionColour = {
  hex: "#10B981",
  text: "text-[#047857]",
  tint: "bg-[#10B981]/10",
  bar: "bg-[#10B981]",
  border: "border-[#10B981]",
};
const VIOLET: SectionColour = {
  hex: "#8B5CF6",
  text: "text-[#6D28D9]",
  tint: "bg-[#8B5CF6]/10",
  bar: "bg-[#8B5CF6]",
  border: "border-[#8B5CF6]",
};
const AMBER: SectionColour = {
  hex: "#F59E0B",
  text: "text-[#B45309]",
  tint: "bg-[#F59E0B]/10",
  bar: "bg-[#F59E0B]",
  border: "border-[#F59E0B]",
};
const ROSE: SectionColour = {
  hex: "#F43F5E",
  text: "text-[#BE123C]",
  tint: "bg-[#F43F5E]/10",
  bar: "bg-[#F43F5E]",
  border: "border-[#F43F5E]",
};
const ORANGE: SectionColour = {
  hex: "#F97316",
  text: "text-[#C2410C]",
  tint: "bg-[#F97316]/10",
  bar: "bg-[#F97316]",
  border: "border-[#F97316]",
};
const TEAL: SectionColour = {
  hex: "#14B8A6",
  text: "text-[#0F766E]",
  tint: "bg-[#14B8A6]/10",
  bar: "bg-[#14B8A6]",
  border: "border-[#14B8A6]",
};
const GREEN: SectionColour = {
  hex: "#22C55E",
  text: "text-[#15803D]",
  tint: "bg-[#22C55E]/10",
  bar: "bg-[#22C55E]",
  border: "border-[#22C55E]",
};
const LIME: SectionColour = {
  hex: "#65A30D",
  text: "text-[#3F6212]",
  tint: "bg-[#65A30D]/10",
  bar: "bg-[#65A30D]",
  border: "border-[#65A30D]",
};

/**
 * Site header nav colours, keyed by the link href (NAV_LINKS in
 * src/lib/site.ts). Home = brand navy, Admission = brand cyan,
 * Paid Class = amber, Features = brand indigo, Video Studio =
 * violet, Image Upscaler = sky, Metadata Generator = emerald,
 * Metadata Remover = indigo, IP Risk Checker = teal,
 * Script Collection = rose, FAQ = teal, Creator Blog = orange,
 * About = green, Certificate and ID Card = green (the certificates
 * section colour, same as its admin tab). Creator Studio page =
 * brand indigo (the product's own colour). Every link a different
 * colour, all readable on white, all fitting the navy/cyan brand,
 * except Certificate and ID Card which deliberately shares green
 * with About so the certificates section keeps one colour
 * everywhere. (Indigo and teal are reused here for the two newest
 * tools only because Features and FAQ — their original owners —
 * are filtered out of the top bar, so no two other VISIBLE top-bar
 * links ever share a colour.)
 */
export const NAV_LINK_COLOURS: Record<string, SectionColour> = {
  "/": NAVY,
  "/admission": CYAN,
  "/offline-admission": CYAN_DARK,
  "/paid-classes": AMBER,
  "/features": INDIGO,
  "/video-studio": VIOLET,
  "/image-upscaler": SKY,
  "/metadata-generator": EMERALD,
  "/metadata-remover": INDIGO,
  "/ip-risk-checker": TEAL,
  "/vector-scripts": ROSE,
  "/faq": TEAL,
  "/prompt-engineering": LIME,
  "/event-calendar": GREEN,
  "/creator-studio": INDIGO,
  "/blog": ORANGE,
  "/about": GREEN,
  "/certificate": GREEN,
};

/**
 * Admin dashboard tab colours, keyed by the tab id in
 * src/app/admin/page.tsx (ADMIN_TAB_GROUPS). A section keeps the
 * SAME colour it has in the site header wherever one exists —
 * Admission = cyan, Paid Class = amber, Overview = navy — so a
 * section is recognisable by colour everywhere. All 12 tabs are
 * distinct from each other.
 */
export const ADMIN_TAB_COLOURS: Record<string, SectionColour> = {
  admission: CYAN,
  offlineAdmission: CYAN_DARK,
  paidClasses: AMBER,
  certificates: GREEN,
  contributors: INDIGO,
  overview: NAVY,
  plan: EMERALD,
  referrals: VIOLET,
  geminiKey: ROSE,
  codes: ORANGE,
  scripts: SKY,
  promptsNiches: LIME,
  contact: TEAL,
};
