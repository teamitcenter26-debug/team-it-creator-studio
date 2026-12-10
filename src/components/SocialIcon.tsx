import type { SocialPlatformId } from "@/lib/socialLinks";

/**
 * Social platform icons — one inline SVG per platform, drawn in the
 * same stroke style as the admin sidebar icons (stroke currentColor,
 * no emoji). Facebook uses its solid "f" mark; the rest are simple
 * line marks (play button, camera, note, bubble, plane, "in", X).
 * Used by the site footer and by the Admin social-links editor.
 */
export default function SocialIcon({
  platform,
  className = "h-5 w-5",
}: {
  platform: SocialPlatformId;
  className?: string;
}) {
  const common = {
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    className,
    "aria-hidden": true,
  };
  switch (platform) {
    case "facebook":
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
        </svg>
      );
    case "youtube":
      return (
        <svg {...common}>
          <rect x="2.5" y="5" width="19" height="14" rx="4" />
          <path d="M10 9.75l5 2.25-5 2.25z" fill="currentColor" stroke="none" />
        </svg>
      );
    case "instagram":
      return (
        <svg {...common}>
          <rect x="3" y="3" width="18" height="18" rx="5" />
          <circle cx="12" cy="12" r="4" />
          <circle cx="17.2" cy="6.8" r="0.6" fill="currentColor" stroke="none" />
        </svg>
      );
    case "tiktok":
      return (
        <svg {...common}>
          <path d="M15 4v10.5" />
          <path d="M15 14.5a3.5 3.5 0 1 1-3.5-3.5" />
          <path d="M15 4c.8 2.8 2.6 4.2 5 4.5" />
        </svg>
      );
    case "whatsapp":
      return (
        <svg {...common}>
          <path d="M12 3a9 9 0 0 0-7.8 13.5L3 21l4.6-1.2A9 9 0 1 0 12 3z" />
          <path d="M9 8.5c.5 2.5 4 6 6.5 6.5l1-1.5-2-1.5-1 .5c-1-.5-2-1.5-2.5-2.5l.5-1-1.5-2z" />
        </svg>
      );
    case "telegram":
      return (
        <svg {...common}>
          <path d="M21 3.5L3.5 10.5l6 2.5 2.5 6L21 3.5z" />
          <path d="M21 3.5L9.5 13" />
        </svg>
      );
    case "linkedin":
      return (
        <svg {...common}>
          <path d="M6.5 10v8" />
          <circle cx="6.5" cy="6" r="1" fill="currentColor" stroke="none" />
          <path d="M11 18v-4.5a3 3 0 0 1 6 0V18" />
        </svg>
      );
    case "x":
      return (
        <svg {...common}>
          <path d="M5 5l14 14M19 5L5 19" />
        </svg>
      );
  }
}
