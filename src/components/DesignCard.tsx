import Image from "next/image";
import Link from "next/link";
import { T } from "@/lib/language";
import { CHECKERBOARD_STYLE } from "@/lib/checkerboard";
import type { Design } from "@/lib/designs";
import { designThumbSrc } from "@/lib/designThumb";

/** The fields the card renders. A full Design satisfies this;
 *  so does a light search-index entry (client-side search,
 *  ISR plan 2026-12-22). */
export type DesignCardData = Pick<
  Design,
  "slug" | "title" | "category" | "preview" | "aspect" | "transparentPng" | "widthPx" | "heightPx"
>;

/** One design in the Free Design Download grids (list, category
 *  and collection pages share this card). */
export default function DesignCard({ design }: { design: DesignCardData }) {
  return (
    <article className="mb-5 flex break-inside-avoid flex-col overflow-hidden rounded-xl border border-slate-200 bg-white">
      <Link
        href={`/free-design-downloads/${design.slug}`}
        className="block bg-slate-100"
        style={design.transparentPng ? CHECKERBOARD_STYLE : undefined}
      >
        {/* The frame auto-matches the design's own format
            (owner, 2026-12-13): landscape designs show
            landscape, portrait ones portrait. Clamped so no
            card gets extreme. object-contain always — never
            cropped (owner, 2026-12-12). */}
        <Image
          src={designThumbSrc(design.preview)}
          alt={`Preview of ${design.title}`}
          width={600}
          height={900}
          className="w-full object-contain"
          style={{
            aspectRatio: String(
              Math.min(2.6, Math.max(0.5, design.aspect ?? (design.transparentPng ? 4 / 3 : 2 / 3))),
            ),
          }}
          unoptimized
        />
      </Link>
      <div className="p-4">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-cyan">{design.category}</p>
        <h3 className="mt-1.5 text-base font-bold leading-snug text-navy">
          <Link href={`/free-design-downloads/${design.slug}`} className="hover:text-cyan">
            {design.title}
          </Link>
        </h3>
        {/* Original size (owner rule 2026-12-20): compact
            pixel dimensions on every card. */}
        {design.widthPx && design.heightPx ? (
          <p className="mt-1 text-xs text-slate-500">
            <T
              k="designs.cardSize"
              vars={{
                w: design.widthPx.toLocaleString("en-US"),
                h: design.heightPx.toLocaleString("en-US"),
              }}
            />
          </p>
        ) : null}
        <div className="mt-3">
          <Link
            href={`/free-design-downloads/${design.slug}`}
            className="rounded-md border border-cyan px-3 py-1.5 text-xs font-semibold text-cyan hover:bg-cyan hover:text-white"
          >
            <T k="designs.viewDesign" />
          </Link>
        </div>
      </div>
    </article>
  );
}
