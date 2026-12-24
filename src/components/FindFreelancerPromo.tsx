import Image from "next/image";
import { T } from "@/lib/language";

/**
 * FindFreelancer promo panel (owner orders 2026-12-20):
 * fills the empty space under the search in the Free Design
 * hero's left column, in the same style language as the
 * approved Wild Way Prints store card — visual area, white
 * brand strip with the site's REAL logo (compass mark,
 * untouched, from findfreelancer.vercel.app) + wordmark and
 * domain, brand-coloured section (navy #22244F / teal
 * #35D6B0 from the logo) with headline, star trust line,
 * real stats, category chips and a pill CTA.
 *
 * Per-page rotation (owner rule 2026-12-20 19:47 +06:
 * "প্রতিটা পাতাতেই হবে... আলাদা আলাদা বিষয়বস্তু", "প্রতিটা
 * পাতায় আলাদা আলাদা ডিজাইন হবে"): the panel appears on
 * every Free Design page but each page shows a different
 * variant — one per FindFreelancer service category (all
 * 12 verified live 2026-12-20). A deterministic hash of
 * the page seed (listing / category / design slug) plus
 * the current day picks the variant, the same rotation
 * pattern as the store card.
 *
 * Variant visuals are FindFreelancer's own listing designs
 * (owner permits taking designs from his sites). Design
 * integrity rule (owner 2026-12-20 19:48 +06:
 * "ডিজাইনগুলো যাতে কোনো অবস্থাতেই পরিবর্তন না হয়"):
 * original pixels untouched — no cropping, recolouring,
 * redrawing or AI regeneration; the image is fitted by
 * contain-scaling only (object-contain on the brand navy
 * the artwork itself uses), so the complete design and
 * its text always stay visible. Same for the logo.
 *
 * Copy uses only verified facts from the site (checked
 * 2026-12-20 on /explore: 39 services; per-category counts,
 * starting prices and top ratings below are the real
 * listing values). FindFreelancer is the owner's Fiverr
 * affiliate discovery site, so every outbound link is
 * rel="sponsored noopener".
 *
 * The whole panel is clickable to the variant's category
 * page (stretched link, like the store card); the category
 * chips sit above it, the variant's own category first and
 * highlighted, linking to their verified category pages.
 */

const FF_HOME = "https://findfreelancer.vercel.app/";

type FfVariant = {
  slug: string;
  /** Chip label (category names stay English, as before). */
  label: string;
  /** Verified category page on FindFreelancer. */
  href: string;
  /** The site's own listing design, untouched (1200×750). */
  image: string;
  imageAlt: string;
};

// All 12 category URLs + counts/prices/ratings verified
// live 2026-12-20 (sitemap + /explore, 39 services).
const FF_VARIANTS: FfVariant[] = [
  {
    slug: "logo-branding",
    label: "Logo & Branding",
    href: `${FF_HOME}category/logo-branding`,
    image: "/blog/ff-promo-logo-branding.webp",
    imageAlt: "Professional logo design samples on FindFreelancer",
  },
  {
    slug: "video-editing",
    label: "Video Editing",
    href: `${FF_HOME}category/video-editing`,
    image: "/blog/ff-promo-video-editing.webp",
    imageAlt: "YouTube video editing service on FindFreelancer",
  },
  {
    slug: "seo",
    label: "SEO",
    href: `${FF_HOME}category/seo`,
    image: "/blog/ff-promo-seo.webp",
    imageAlt: "SEO audit and action plan service on FindFreelancer",
  },
  {
    slug: "graphic-design",
    label: "Graphic Design",
    href: `${FF_HOME}category/graphic-design`,
    image: "/blog/ff-promo-graphic-design.webp",
    imageAlt: "Eye-catching flyer design service on FindFreelancer",
  },
  {
    slug: "digital-marketing",
    label: "Digital Marketing",
    href: `${FF_HOME}category/digital-marketing`,
    image: "/blog/ff-promo-digital-marketing.webp",
    imageAlt: "Facebook and Instagram ads service on FindFreelancer",
  },
  {
    slug: "web-development",
    label: "Web Development",
    href: `${FF_HOME}category/web-development`,
    image: "/blog/ff-promo-web-development.webp",
    imageAlt: "Websites for small business service on FindFreelancer",
  },
  {
    slug: "wordpress",
    label: "WordPress",
    href: `${FF_HOME}category/wordpress`,
    image: "/blog/ff-promo-wordpress.webp",
    imageAlt: "WordPress speed optimization service on FindFreelancer",
  },
  {
    slug: "animation",
    label: "Animation",
    href: `${FF_HOME}category/animation`,
    image: "/blog/ff-promo-animation.webp",
    imageAlt: "Whiteboard animation explainer service on FindFreelancer",
  },
  {
    slug: "social-media",
    label: "Social Media",
    href: `${FF_HOME}category/social-media`,
    image: "/blog/ff-promo-social-media.webp",
    imageAlt: "Instagram content and growth service on FindFreelancer",
  },
  {
    slug: "ai-services",
    label: "AI Services",
    href: `${FF_HOME}category/ai-services`,
    image: "/blog/ff-promo-ai-services.webp",
    imageAlt: "AI automation workflows service on FindFreelancer",
  },
  {
    slug: "content-writing",
    label: "Content Writing",
    href: `${FF_HOME}category/content-writing`,
    image: "/blog/ff-promo-content-writing.webp",
    imageAlt: "SEO blog writing service on FindFreelancer",
  },
  {
    slug: "business",
    label: "Business",
    href: `${FF_HOME}category/business`,
    image: "/blog/ff-promo-business.webp",
    imageAlt: "Virtual assistant support service on FindFreelancer",
  },
];

/** Per-page rotation: deterministic hash (djb2) of the
 *  page seed + current day, modulo the variant count —
 *  the store card's pattern, so different pages land on
 *  different variants and the mix shifts daily. */
function rotatedVariant(seed: string): FfVariant {
  const now = new Date();
  const dayKey = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
  const key = `ff:${seed}|${dayKey}`;
  let hash = 5381;
  for (let i = 0; i < key.length; i++) {
    hash = ((hash << 5) + hash + key.charCodeAt(i)) >>> 0;
  }
  return FF_VARIANTS[hash % FF_VARIANTS.length];
}

function Stars() {
  return (
    <span className="inline-flex shrink-0 gap-0.5" aria-hidden="true">
      {Array.from({ length: 5 }).map((_, i) => (
        <svg key={i} viewBox="0 0 24 24" className="h-4 w-4 fill-[#F7B500]">
          <path d="M12 2l2.9 6.26 6.6.57-5 4.36 1.5 6.45L12 16.9 5.99 19.64l1.5-6.45-5-4.36 6.6-.57L12 2z" />
        </svg>
      ))}
    </span>
  );
}

export default function FindFreelancerPromo({
  className = "",
  seed = "listing",
  layout = "wide",
}: {
  className?: string;
  /** Page seed for the variant rotation — pass the listing
   *  key, category slug, or design slug so different pages
   *  show different variants. */
  seed?: string;
  /** "wide" = hero panel (visual left, content right);
   *  "rail" = stacked card for the 320px detail rail. */
  layout?: "wide" | "rail";
}) {
  const variant = rotatedVariant(seed);
  // Variant's own category first (highlighted), then the
  // other main categories, five chips in total.
  const chips = [variant, ...FF_VARIANTS.filter((v) => v.slug !== variant.slug)].slice(0, 5);
  const rail = layout === "rail";

  return (
    <aside
      aria-label="FindFreelancer"
      className={`group relative overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm ${className}`}
    >
      {/* Stretched link: the whole panel goes to the
          variant's FindFreelancer category page */}
      <a
        href={variant.href}
        target="_blank"
        rel="sponsored noopener"
        aria-label={`FindFreelancer ${variant.label} — top-rated freelancers on Fiverr`}
        className="absolute inset-0 z-0"
      />
      <div className={`pointer-events-none relative flex flex-col ${rail ? "" : "sm:flex-row"}`}>
        <div
          className={`relative shrink-0 overflow-hidden bg-[#22244F] ${
            rail ? "aspect-[8/5] w-full" : "aspect-[8/5] w-full sm:aspect-auto sm:w-[36%]"
          }`}
        >
          {/* The site's own design, fitted by contain-scaling
              only — never cropped or altered (owner design-
              integrity rule 2026-12-20). The navy behind it
              matches the artwork's own background. */}
          <Image
            src={variant.image}
            alt={variant.imageAlt}
            fill
            sizes={rail ? "320px" : "(max-width: 640px) 100vw, 320px"}
            className="object-contain"
          />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-5 pt-3.5">
            <p className="flex items-center gap-2.5 text-xl font-extrabold tracking-tight">
              <Image
                src="/store/findfreelancer-logo.webp"
                alt="FindFreelancer logo"
                width={36}
                height={36}
                className="rounded-lg"
              />
              <span>
                <span className="text-[#0E8A6E]">Find</span>
                <span className="text-[#22244F]">Freelancer</span>
              </span>
            </p>
            <p className="text-xs font-semibold text-slate-500">findfreelancer.vercel.app</p>
          </div>
          <div className="mt-3 h-[3px] bg-[#35D6B0]" aria-hidden="true" />
          <div className="bg-[#22244F] px-5 pb-5 pt-4">
            <h2 className={`font-bold leading-snug text-white ${rail ? "text-lg" : "text-xl sm:text-[22px]"}`}>
              <T k={`designs.ffHeadline-${variant.slug}`} />
            </h2>
            <p className="mt-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm font-semibold text-white">
              <Stars />
              <span>
                <T k={`designs.ffTrust-${variant.slug}`} />
              </span>
            </p>
            <p className="mt-2 text-sm leading-relaxed text-[#CDD4F0]">
              <T k={`designs.ffSubline-${variant.slug}`} />
            </p>
            <ul className="pointer-events-auto relative z-10 mt-3 flex flex-wrap gap-1.5">
              {chips.map((c) => (
                <li key={c.href}>
                  <a
                    href={c.href}
                    target="_blank"
                    rel="sponsored noopener"
                    aria-current={c.slug === variant.slug ? "true" : undefined}
                    className={`inline-block rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                      c.slug === variant.slug
                        ? "border-[#35D6B0] bg-[#35D6B0] text-[#0A2823]"
                        : "border-[#35D6B0] text-[#BEF5E1] hover:bg-[#35D6B0] hover:text-[#0A2823]"
                    }`}
                  >
                    {c.label}
                  </a>
                </li>
              ))}
            </ul>
            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
              <span className="inline-block rounded-full bg-[#35D6B0] px-6 py-2.5 text-sm font-bold uppercase tracking-wide text-[#0A2823] transition-colors group-hover:bg-[#5fe3c3]">
                <T k={`designs.ffCta-${variant.slug}`} />
              </span>
              <span className="text-xs text-[#B4BEE1]">
                <T k="designs.ffNote" />
              </span>
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}
