import Link from "next/link";

type Props = { title: string; subtitle: string; primaryHref?: string; primaryLabel?: string; secondaryHref?: string; secondaryLabel?: string };

/** Homepage hero — brand gradient, no heavy images or animation. */
export default function Hero({ title, subtitle, primaryHref = "/pricing", primaryLabel = "See Pricing", secondaryHref = "/features", secondaryLabel = "Explore Features" }: Props) {
  return (
    <section className="bg-gradient-to-br from-navy via-navy to-indigo text-white" aria-labelledby="hero-title">
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
        <p className="inline-block rounded-full bg-white/10 px-3 py-1 text-sm font-medium text-white">A product of Team IT Center</p>
        <h1 id="hero-title" className="mt-5 max-w-3xl text-4xl font-bold leading-tight sm:text-5xl">{title}</h1>
        <p className="mt-4 max-w-2xl text-lg text-white/85">{subtitle}</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href={primaryHref} className="rounded-lg bg-cyan px-6 py-3 text-sm font-semibold text-white hover:bg-cyan-dark">{primaryLabel}</Link>
          <Link href={secondaryHref} className="rounded-lg border border-white/40 px-6 py-3 text-sm font-semibold text-white hover:bg-white/10">{secondaryLabel}</Link>
        </div>
        <p className="mt-6 text-sm text-white/70">Video Studio · Windows Image Upscaler · Stock Metadata Generator · Illustrator Script Library</p>
      </div>
    </section>
  );
}
