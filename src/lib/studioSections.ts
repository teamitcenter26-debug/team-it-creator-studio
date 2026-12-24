/**
 * Creator Studio section registry (owner, voice call 2026-12-12
 * ~13:04): every Studio section/tool that has its own Admin
 * show/hide switch, on top of the master switch. Kept in this
 * hook-free module so server components (e.g. /support) can map
 * hrefs to sections; the toggle state/hooks live in
 * src/lib/studioToggle.ts, which re-exports this registry.
 */

/** One hideable Creator Studio section. */
export type StudioSection = {
  /** Stable slug; the app_config key is studio_section_<slug>_enabled
   *  with hyphens turned into underscores. */
  slug: string;
  /** i18n key for the section's display name (Admin list). */
  labelKey: string;
  /** The section's own route, when it has one (external-link
   *  sections — CSVGen Pro, Payoneer Sign Up — have none). */
  href?: string;
};

/**
 * Every Studio section with its own Admin switch, in the order the
 * Admin list shows them (the owner's named tools first, then the
 * rest, then the header link sections). He named Video Studio,
 * Script, Image, Metadata and Metadata Remover explicitly; all
 * tools are covered uniformly.
 */
export const STUDIO_SECTIONS: StudioSection[] = [
  { slug: "vector-scripts", labelKey: "nav.scripts", href: "/vector-scripts" },
  { slug: "metadata-remover", labelKey: "nav.metadataRemover", href: "/metadata-remover" },
];

/** app_config key for one section's switch. */
export function studioSectionConfigKey(slug: string): string {
  return `studio_section_${slug.replace(/-/g, "_")}_enabled`;
}

/** Section slug for a route href ("/video-studio" → "video-studio"),
 *  or undefined when the href is not a hideable section. */
export function studioSectionSlugForHref(href: string): string | undefined {
  return STUDIO_SECTIONS.find((s) => s.href === href)?.slug;
}
