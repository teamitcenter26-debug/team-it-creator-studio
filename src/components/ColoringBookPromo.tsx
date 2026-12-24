import Image from "next/image";
import { T } from "@/lib/language";

/**
 * The Coloring Book Edit promo panel (owner orders
 * 2026-12-20): fills the empty void in the Free Design
 * hero's right column under the 300x250 ad (Ad slot 1),
 * beside the Wild Way Prints store card. Same style
 * language as the approved store card and the
 * FindFreelancer panel — visual area, white brand strip
 * with the site's REAL logo (open book + flower wreath,
 * untouched, from the-coloring-book-edit.vercel.app
 * /icon.svg) + wordmark and domain, brand-coloured
 * section (deep sage #2F3D30 / gold #C9A86A from the
 * logo) with headline, the site's main points, category
 * chips and a pill CTA.
 *
 * Main points researched live 2026-12-20: 24 handpicked
 * books (Editor's Picks with verified Amazon links), 5
 * collections (Floral 14, Kids capybara 5, Mandala 2,
 * Animal 2, Best Adult 1), free printable coloring
 * pages in PDF guides, and the free Color Twin online
 * coloring game for kids. The site is the owner's
 * Amazon-affiliate coloring book site, so every
 * outbound link is rel="sponsored noopener".
 *
 * Per-page rotation (owner order 2026-12-20 19:47
 * +06): a different design on every page, picked by
 * page seed + day like the store card. The rotating
 * visuals are the site's OWN design images (its free
 * printable line-art pages), used with original pixels
 * untouched — never cropped, recoloured, redrawn or
 * regenerated (owner rule 2026-12-20 19:48 +06); they
 * fit the visual area by contain-scaling on white
 * only. Brand strip, logo, main points, chips and CTA
 * stay constant; visual + headline + link rotate.
 *
 * The whole panel is clickable to the variant's page
 * (stretched link, like the store card); the chips sit
 * above it and link to their verified category pages
 * and the Color Twin game.
 */

type CbVariant = {
  image: string;
  alt: string;
  headlineKey: string;
  href: string;
  /** Site design images fit by contain only (never crop). */
  contain: boolean;
};

// All destination URLs verified live (HTTP 200) 2026-12-20.
const CB_VARIANTS: CbVariant[] = [
  {
    image: "/blog/coloringbook-promo-visual.webp",
    alt: "An open coloring book with a floral mandala page half colored, beside pencils and tea",
    headlineKey: "designs.cbHeadline",
    href: "https://the-coloring-book-edit.vercel.app/",
    contain: false,
  },
  {
    image: "/blog/cb-flower.webp",
    alt: "Tulip coloring page line art from The Coloring Book Edit",
    headlineKey: "designs.cbVFlower",
    href: "https://the-coloring-book-edit.vercel.app/articles/flower-coloring-pages-for-adults",
    contain: true,
  },
  {
    image: "/blog/cb-capybara.webp",
    alt: "Capybara coloring page line art from The Coloring Book Edit",
    headlineKey: "designs.cbVCapybara",
    href: "https://the-coloring-book-edit.vercel.app/articles/capybara-coloring-pages",
    contain: true,
  },
  {
    image: "/blog/cb-mandala.webp",
    alt: "Free printable mandala coloring pages from The Coloring Book Edit",
    headlineKey: "designs.cbVMandala",
    href: "https://the-coloring-book-edit.vercel.app/articles/mandala-coloring-pages",
    contain: true,
  },
  {
    image: "/blog/cb-animal.webp",
    alt: "Owl animal coloring page line art from The Coloring Book Edit",
    headlineKey: "designs.cbVAnimal",
    href: "https://the-coloring-book-edit.vercel.app/articles/animal-coloring-pages",
    contain: true,
  },
  {
    image: "/blog/cb-christmas.webp",
    alt: "Christmas tree coloring page line art from The Coloring Book Edit",
    headlineKey: "designs.cbVChristmas",
    href: "https://the-coloring-book-edit.vercel.app/articles/christmas-coloring-pages-for-kids",
    contain: true,
  },
  {
    image: "/blog/cb-valentine.webp",
    alt: "Free printable Valentine coloring pages from The Coloring Book Edit",
    headlineKey: "designs.cbVValentine",
    href: "https://the-coloring-book-edit.vercel.app/articles/valentine-coloring-pages",
    contain: true,
  },
  {
    image: "/blog/cb-kids35.webp",
    alt: "Big easy letter A coloring page for ages 3 to 5 from The Coloring Book Edit",
    headlineKey: "designs.cbVKids",
    href: "https://the-coloring-book-edit.vercel.app/articles/coloring-pages-for-ages-3-5",
    contain: true,
  },
  {
    image: "/blog/cb-printables.webp",
    alt: "Free printable coloring pages sheet from The Coloring Book Edit",
    headlineKey: "designs.cbVPrintables",
    href: "https://the-coloring-book-edit.vercel.app/articles/free-printable-coloring-pages",
    contain: true,
  },
];

// All four URLs verified live (HTTP 200) 2026-12-20.
const CB_CHIPS: { label: string; href: string }[] = [
  { label: "Floral", href: "https://the-coloring-book-edit.vercel.app/category/floral-coloring-books" },
  { label: "Kids", href: "https://the-coloring-book-edit.vercel.app/category/kids-coloring-books" },
  { label: "Mandala", href: "https://the-coloring-book-edit.vercel.app/category/mandala-coloring-books" },
  { label: "Color Twin", href: "https://the-coloring-book-edit.vercel.app/play/color-twin" },
];

/** Page-by-page rotation: deterministic hash (djb2) of the
 *  page seed + current day, modulo the variant count —
 *  same pattern as StorePromoCard. Different pages land
 *  on different designs, and the assignment rotates daily. */
function rotatedVariant(seed: string): CbVariant {
  const now = new Date();
  const dayKey = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
  const key = `${seed}|${dayKey}`;
  let hash = 5381;
  for (let i = 0; i < key.length; i++) {
    hash = ((hash << 5) + hash + key.charCodeAt(i)) >>> 0;
  }
  return CB_VARIANTS[hash % CB_VARIANTS.length];
}

export default function ColoringBookPromo({
  seed = "coloringbook",
  className = "",
}: {
  /** Page seed for the design rotation — pass the design
   *  slug / category / listing page, like StorePromoCard. */
  seed?: string;
  className?: string;
}) {
  const variant = rotatedVariant(seed);
  return (
    <aside
      aria-label="The Coloring Book Edit"
      className={`group relative flex w-[300px] max-w-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm xl:h-full ${className}`}
    >
      {/* Stretched link: the whole panel goes to the variant's page */}
      <a
        href={variant.href}
        target="_blank"
        rel="sponsored noopener"
        aria-label="The Coloring Book Edit — relax with beautiful coloring books"
        className="absolute inset-0 z-0"
      />
      <div className="pointer-events-none relative flex min-h-0 flex-1 flex-col">
        {/* Visual area flexes so the panel fills exactly the
            void under the ad, its bottom level with the
            store card beside it (owner screenshot order
            2026-12-20 19:52 +06). Designs fit by contain
            only — never cropped or changed. The 112px floor
            keeps the landscape design images clearly
            visible (fix 2026-12-20: at the old 40px floor
            the panel's min-content outgrew the void beside
            square-image store products, pushing the panel
            57px below the card and shrinking the design to
            a sliver; the store card now stretches to the
            shared row height so the bottoms always align,
            and the sage block is tightened to fund the
            taller visual). */}
        <div className="relative h-[104px] shrink-0 overflow-hidden bg-white xl:h-auto xl:min-h-[112px] xl:flex-1">
          <Image
            src={variant.image}
            alt={variant.alt}
            fill
            sizes="300px"
            className={variant.contain ? "object-contain" : "object-cover object-[50%_45%]"}
          />
        </div>
        <div className="flex items-center gap-2.5 px-3.5 py-1">
          <Image
            src="/store/coloringbook-logo.webp"
            alt="The Coloring Book Edit logo"
            width={30}
            height={30}
            className="shrink-0 rounded-md"
          />
          <div className="min-w-0">
            <p className="text-[15px] font-extrabold leading-tight tracking-tight">
              <span className="text-[#2F3D30]">The Coloring</span>{" "}
              <span className="text-[#AA8D55]">Book Edit</span>
            </p>
            <p className="break-all text-[9.5px] font-semibold leading-tight text-slate-500">
              the-coloring-book-edit.vercel.app
            </p>
          </div>
        </div>
        <div className="h-[3px] bg-[#C9A86A]" aria-hidden="true" />
        <div className="bg-[#2F3D30] px-3.5 pb-2 pt-1.5">
          <h2 className="text-[13px] font-bold leading-[17px] text-white">
            <T k={variant.headlineKey} />
          </h2>
          <ul className="pointer-events-auto relative z-10 mt-1 flex flex-wrap gap-1">
            {CB_CHIPS.map((c) => (
              <li key={c.href}>
                <a
                  href={c.href}
                  target="_blank"
                  rel="sponsored noopener"
                  className="inline-block rounded-full border border-[#C9A86A] px-2 py-[3px] text-[10px] font-semibold leading-tight text-[#F0E6CD] transition-colors hover:bg-[#C9A86A] hover:text-[#2B2412]"
                >
                  {c.label}
                </a>
              </li>
            ))}
          </ul>
          <ul className="mt-1 space-y-px text-[11px] font-medium leading-[13px] text-white">
            <li className="flex gap-1.5">
              <span className="font-bold text-[#C9A86A]" aria-hidden="true">✓</span>
              <span><T k="designs.cbPoint1" /></span>
            </li>
            <li className="flex gap-1.5">
              <span className="font-bold text-[#C9A86A]" aria-hidden="true">✓</span>
              <span><T k="designs.cbPoint2" /></span>
            </li>
            <li className="flex gap-1.5">
              <span className="font-bold text-[#C9A86A]" aria-hidden="true">✓</span>
              <span><T k="designs.cbPoint3" /></span>
            </li>
          </ul>
          <div className="mt-1.5 flex items-center justify-between gap-3">
            <span className="inline-block rounded-full bg-[#C9A86A] px-4 py-1 text-[11.5px] font-bold uppercase leading-tight tracking-wide text-[#2B2412] transition-colors group-hover:bg-[#d8bc82]">
              <T k="designs.cbCta" />
            </span>
            <p className="text-[10px] leading-tight text-[#D6DECE]">
              <T k="designs.cbNote" />
            </p>
          </div>
        </div>
      </div>
    </aside>
  );
}
