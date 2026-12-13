import Image from "next/image";
import Link from "next/link";
import { T } from "@/lib/language";
import { CHECKERBOARD_STYLE } from "@/lib/checkerboard";
import type { Design } from "@/lib/designs";

/** One design in the Free Design Download grids (list, category
 *  and collection pages share this card). */
export default function DesignCard({ design }: { design: Design }) {
  return (
    <article className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white">
      <Link
        href={`/free-design-downloads/${design.slug}`}
        className="block bg-slate-100"
        style={design.transparentPng ? CHECKERBOARD_STYLE : undefined}
      >
        {/* Portrait designs keep the uniform 2:3 frame;
            transparent PNG designs are landscape elements, so
            they get a landscape 4:3 frame and fill the card
            (owner, 2026-12-13). object-contain always —
            never cropped (owner, 2026-12-12). */}
        <Image
          src={design.preview}
          alt={`Preview of ${design.title}`}
          width={600}
          height={900}
          className={`${design.transparentPng ? "aspect-[4/3]" : "aspect-[2/3]"} w-full object-contain`}
          unoptimized={design.preview.startsWith("http")}
        />
      </Link>
      <div className="flex flex-1 flex-col p-4">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-cyan">{design.category}</p>
        <h3 className="mt-1.5 text-base font-bold leading-snug text-navy">
          <Link href={`/free-design-downloads/${design.slug}`} className="hover:text-cyan">
            {design.title}
          </Link>
        </h3>
        <div className="mt-auto pt-4">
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
