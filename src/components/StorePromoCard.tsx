import Image from "next/image";

/**
 * Wild Way Prints store promo card (owner order, voice call
 * 2026-12-20): market the owner's Wild Way Prints t-shirts on
 * teamitcenter.com like an ad — a mockup product card in the
 * Free Design Download panel. The mockup image itself is
 * clickable to the specific product page, and below it a
 * "BUY NOW" button links to the same product page, with
 * wildwayprints.com written beside it. Sample approved by the
 * owner 2026-12-20 (corgi-ad-card-sample.jpg); restyled the
 * same day to the store's own brand (owner order): logo navy
 * #0A1F6B bar, rainbow-gradient rule, white strip with the
 * original store logo, white pill button. The mockup always
 * renders in
 * full — no crop
 * (owner order 2026-12-20 19:12 +06: cropping cut the shirt
 * design and its text).
 *
 * Static server component: no state, no scripts, no layout
 * hooks into the Adsterra slots or the download gate. Product
 * data lives in STORE_PRODUCTS — the single place to add
 * store designs (with their mockups) as they are made. The
 * shown product rotates page by page (owner order 2026-12-20
 * 19:15 +06: different pages show different t-shirts): a
 * deterministic hash of the page seed (design slug /
 * category / listing page) combined with the current day
 * picks the product, so browsing cycles through the array
 * and the mix also shifts day to day. Works for 1..n
 * products.
 */

export type StoreProduct = {
  name: string;
  price: string;
  image: string;
  imageAlt: string;
  imageWidth: number;
  imageHeight: number;
  url: string;
};

export const STORE_PRODUCTS: StoreProduct[] = [
  {
    name: "Proud Corgi Dad Shirt",
    price: "$49.99",
    image: "/blog/proud-corgi-dad-mockup.jpg",
    imageAlt: "Man wearing the Proud Corgi Dad shirt while holding a corgi on a red leash",
    imageWidth: 1408,
    imageHeight: 1760,
    url: "https://wildwayprints.com/campaign/proudcorgidadshirt?rt=storefront&rn=Wild+Way+Prints&s=canvas-3719&c=Black&p=FRONT",
  },
];

/** Page-by-page rotation: deterministic hash (djb2) of the
 *  page seed + current day, modulo the product count.
 *  Different design pages / categories / listing pages land
 *  on different products, and the assignment rotates daily.
 *  With one product it always returns that product. */
function rotatedProduct(seed: string): StoreProduct {
  const now = new Date();
  const dayKey = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
  const key = `${seed}|${dayKey}`;
  let hash = 5381;
  for (let i = 0; i < key.length; i++) {
    hash = ((hash << 5) + hash + key.charCodeAt(i)) >>> 0;
  }
  return STORE_PRODUCTS[hash % STORE_PRODUCTS.length];
}

export default function StorePromoCard({
  className = "",
  widthClass = "max-w-[320px]",
  seed = "store",
}: {
  className?: string;
  /** Width cap for the card; parents set responsive widths
   *  (e.g. compact on mobile, full rail width on desktop). */
  widthClass?: string;
  /** Page seed for the product rotation — pass the design
   *  slug, category slug, or listing page key so different
   *  pages show different t-shirts. */
  seed?: string;
}) {
  const product = rotatedProduct(seed);
  return (
    <aside aria-label="From our store, Wild Way Prints" className={className}>
      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
        From our store
      </p>
      <div
        className={`mt-2 w-full overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm ${widthClass}`}
      >
        <a
          href={product.url}
          target="_blank"
          rel="sponsored noopener"
          aria-label={`${product.name} — buy on wildwayprints.com`}
          className="block overflow-hidden"
        >
          {/* Full mockup, never cropped (owner order 2026-12-20
              19:12 +06: the compact crop cut the shirt design
              and its text). Natural aspect ratio preserved so
              the complete artwork incl. "PROUD CORGI DAD" text
              stays visible at any card width. Gentle "alive"
              zoom (owner order 2026-12-20 19:19 +06): the
              store-mockup-zoom class in globals.css scales
              1 → 1.05 over 14s alternating; the anchor's
              overflow-hidden clips it so layout never moves,
              and the small scale keeps the artwork in frame. */}
          <Image
            src={product.image}
            alt={product.imageAlt}
            width={product.imageWidth}
            height={product.imageHeight}
            className="store-mockup-zoom h-auto w-full"
            sizes="(max-width: 640px) 100vw, 320px"
          />
        </a>
        {/* Final owner-approved layout (sample v5, 2026-12-20):
            white strip with the original store logo (sphere +
            wordmark together, untouched) left and the domain
            right; rainbow rule; navy section with the product
            name on its own full-width line (wraps, never
            truncated or overlapped), then price left + BUY
            NOW pill right. No separate "Wild Way Prints" text
            — the logo already carries the wordmark. */}
        <div className="flex items-center justify-between gap-3 bg-white px-4 py-2">
          <Image
            src="/store/wildwayprints-logo.png"
            alt="Wild Way Prints logo"
            width={100}
            height={100}
            className="h-11 w-auto shrink-0 object-contain"
          />
          <p className="text-sm font-bold text-[#0A1F6B]">wildwayprints.com</p>
        </div>
        <div className="bg-[#0A1F6B]">
          <div
            aria-hidden="true"
            className="h-[3px] w-full"
            style={{
              backgroundImage:
                "linear-gradient(90deg, #D400AA, #FF2E9A, #FF7A00, #FFD400, #00C853, #00B0E6, #0066D6, #7B1FA2)",
            }}
          />
          <div className="px-4 pb-4 pt-3">
            <p className="text-base font-bold leading-snug text-white [overflow-wrap:anywhere]">
              {product.name}
            </p>
            <div className="mt-2 flex items-center justify-between gap-3">
              <p className="text-base font-bold text-[#00B0E6]">{product.price}</p>
              <a
                href={product.url}
                target="_blank"
                rel="sponsored noopener"
                className="shrink-0 rounded-full bg-white px-5 py-2 text-sm font-bold tracking-wide text-[#0A1F6B] hover:bg-white/85"
              >
                BUY NOW
              </a>
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}
