import Link from "next/link";
import type { ReactNode } from "react";
import { T } from "@/lib/language";
import { PricingOnly } from "@/components/PricingGate";

/** Closing call-to-action band. */
export default function CtaSection({ title, subtitle }: { title?: ReactNode; subtitle?: ReactNode }) {
  return (
    <section className="bg-navy text-white" aria-labelledby="cta-title">
      <div className="mx-auto max-w-[1600px] px-4 py-14 text-center sm:px-6 lg:px-8">
        <h2 id="cta-title" className="text-3xl font-bold">{title ?? <T k="home.ctaTitle" />}</h2>
        <p className="mx-auto mt-3 max-w-2xl text-white/85">{subtitle ?? <T k="home.ctaSubtitle" />}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <PricingOnly>
            <Link href="/pricing" className="rounded-lg bg-cyan px-6 py-3 text-sm font-semibold text-white hover:bg-cyan-dark"><T k="home.ctaPricing" /></Link>
          </PricingOnly>
          <Link href="/contact" className="rounded-lg border border-white/40 px-6 py-3 text-sm font-semibold text-white hover:bg-white/10"><T k="home.ctaContact" /></Link>
        </div>
      </div>
    </section>
  );
}
