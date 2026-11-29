import Link from "next/link";

/** Closing call-to-action band. */
export default function CtaSection({ title = "Start creating with Team IT Creator Studio", subtitle = "Explore the four studio products and the proposed plans. No account or payment is needed to browse Phase 1." }: { title?: string; subtitle?: string }) {
  return (
    <section className="bg-navy text-white" aria-labelledby="cta-title">
      <div className="mx-auto max-w-7xl px-4 py-14 text-center sm:px-6 lg:px-8">
        <h2 id="cta-title" className="text-3xl font-bold">{title}</h2>
        <p className="mx-auto mt-3 max-w-2xl text-white/85">{subtitle}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link href="/pricing" className="rounded-lg bg-cyan px-6 py-3 text-sm font-semibold text-white hover:bg-cyan-dark">See Pricing</Link>
          <Link href="/contact" className="rounded-lg border border-white/40 px-6 py-3 text-sm font-semibold text-white hover:bg-white/10">Contact Us</Link>
        </div>
      </div>
    </section>
  );
}
