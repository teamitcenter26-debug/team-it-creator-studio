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
 * #0A1F6B bar, rainbow-gradient rule, store logo chip, white
 * pill button.
 *
 * Static server component: no state, no scripts, no layout
 * hooks into the Adsterra slots or the download gate. Product
 * data lives in STORE_PRODUCTS so more store designs can be
 * added later; the shown product rotates daily by date.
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

/** Daily rotation: pick by day-of-year so the card changes
 *  product once per day when more products are added. */
function todaysProduct(): StoreProduct {
  const now = new Date();
  const start = new Date(now.getFullYear(), 0, 0);
  const dayOfYear = Math.floor((now.getTime() - start.getTime()) / 86_400_000);
  return STORE_PRODUCTS[dayOfYear % STORE_PRODUCTS.length];
}

export default function StorePromoCard({
  className = "",
  widthClass = "max-w-[320px]",
  compactImage = false,
}: {
  className?: string;
  /** Width cap for the card; parents set responsive widths
   *  (e.g. compact on mobile, full rail width on desktop). */
  widthClass?: string;
  /** Crop the mockup to a fixed height (hero placement,
   *  owner screenshot order 2026-12-20) so the card roughly
   *  matches the hero row instead of towering over it. */
  compactImage?: boolean;
}) {
  const product = todaysProduct();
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
          className="block"
        >
          {compactImage ? (
            <div className="h-[210px] w-full overflow-hidden">
              <Image
                src={product.image}
                alt={product.imageAlt}
                width={product.imageWidth}
                height={product.imageHeight}
                className="h-full w-full object-cover"
                sizes="(max-width: 640px) 100vw, 300px"
              />
            </div>
          ) : (
            <Image
              src={product.image}
              alt={product.imageAlt}
              width={product.imageWidth}
              height={product.imageHeight}
              className="h-auto w-full object-cover"
              sizes="(max-width: 640px) 100vw, 320px"
            />
          )}
        </a>
        <div className="bg-[#0A1F6B]">
          <div
            aria-hidden="true"
            className="h-[3px] w-full"
            style={{
              backgroundImage:
                "linear-gradient(90deg, #D400AA, #FF2E9A, #FF7A00, #FFD400, #00C853, #00B0E6, #0066D6, #7B1FA2)",
            }}
          />
          <div className="px-4 py-3">
            <div className="flex items-center gap-2.5">
              <span className="shrink-0 overflow-hidden rounded-lg bg-white">
                <Image
                  src="/store/wildwayprints-logo.png"
                  alt="Wild Way Prints logo"
                  width={100}
                  height={100}
                  className="h-10 w-10 object-contain"
                />
              </span>
              <p className="text-sm font-bold text-white">Wild Way Prints</p>
            </div>
            <div className="mt-2.5 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-white">{product.name}</p>
                <p className="text-sm font-semibold text-[#00B0E6]">{product.price}</p>
              </div>
              <a
                href={product.url}
                target="_blank"
                rel="sponsored noopener"
                className="shrink-0 rounded-full bg-white px-4 py-2 text-xs font-bold tracking-wide text-[#0A1F6B] hover:bg-white/85"
              >
                BUY NOW
              </a>
            </div>
            <p className="mt-1.5 text-right text-[11px] text-white/80">wildwayprints.com</p>
          </div>
        </div>
      </div>
    </aside>
  );
}
