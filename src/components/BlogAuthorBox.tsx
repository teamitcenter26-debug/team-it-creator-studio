import Link from "next/link";
import { T } from "@/lib/language";

/**
 * Creator Blog author box (AdSense low-value fix, 2026-12-23):
 * who publishes these guides, in plain verifiable facts — Team IT
 * Center, the freelancing training center at Saudia Mansion,
 * Aushkandi Bazar, Nabiganj, Habiganj, and the courses it teaches.
 * No invented biography. The logo is the site's own logo file,
 * shown unchanged (contain-fit only). Text is en/bn via i18n keys.
 */
export default function BlogAuthorBox() {
  return (
    <section
      aria-label="About the author"
      className="mt-12 rounded-xl border border-slate-200 bg-white p-5 sm:p-6"
    >
      <div className="flex items-start gap-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/team-it-centre-logo.webp"
          alt="Team IT Center"
          width={56}
          height={56}
          className="h-14 w-14 shrink-0 rounded-lg border border-slate-200 object-contain"
        />
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-cyan">
            <T k="blog.authorTitle" />
          </p>
          <h2 className="mt-1 text-lg font-bold text-navy">Team IT Center</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            <T k="blog.authorBio" />
          </p>
          <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm font-medium">
            <Link href="/about" className="text-cyan hover:underline">
              <T k="blog.authorAboutLink" />
            </Link>
            <Link href="/contact" className="text-cyan hover:underline">
              <T k="blog.authorContactLink" />
            </Link>
            <Link href="/blog" className="text-cyan hover:underline">
              <T k="blog.back" />
            </Link>
          </p>
        </div>
      </div>
    </section>
  );
}
