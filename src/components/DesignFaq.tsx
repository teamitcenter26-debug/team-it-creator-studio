import { T } from "@/lib/language";
import { safeJsonLd } from "@/lib/jsonLd";
import { faqJsonLd, type FaqItem } from "@/lib/designSeo";
import BiText from "./BiText";

/**
 * Visible FAQ block + FAQPage structured data for Free Design
 * Download pages (category, collection and design detail pages).
 * The JSON-LD carries the English Q&A; the visible text follows
 * the visitor's language.
 */
export default function DesignFaq({ faq }: { faq: FaqItem[] }) {
  return (
    <section className="mt-12">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(faqJsonLd(faq)) }}
      />
      <h2 className="text-2xl font-bold text-navy">
        <T k="designs.faqTitle" />
      </h2>
      <div className="mt-5 space-y-4">
        {faq.map((item, i) => (
          <article key={i} className="rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="text-base font-bold text-navy">
              <BiText text={item.q} />
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              <BiText text={item.a} />
            </p>
          </article>
        ))}
      </div>
    </section>
  );
}
