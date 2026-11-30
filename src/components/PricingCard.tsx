import Link from "next/link";
import type { PricingPlan } from "@/lib/site";

/** Single pricing plan card. Prices are provisional — see note on the page. */
export default function PricingCard({ plan }: { plan: PricingPlan }) {
  if (plan.isFree) {
    return (
      <article className="relative flex flex-col rounded-xl border border-cyan bg-white p-6 shadow-sm ring-2 ring-cyan">
        <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-cyan px-3 py-1 text-xs font-semibold text-white">Free</span>
        <h3 className="text-lg font-semibold text-navy">{plan.name}</h3>
        <p className="mt-1 text-sm text-slate-600">{plan.blurb}</p>
        <p className="mt-4 text-3xl font-bold text-slate">৳0</p>
        <p className="text-sm text-slate-500">{plan.perMonth} · {plan.months}</p>
        <ul className="mt-4 flex-1 space-y-2 text-sm text-slate-600">
          <li>✓ Daily Metadata Limit: {plan.dailyMetadataLimit}</li>
          <li>✓ Export Format: {plan.exportFormat}</li>
          <li>✓ Plan Type: {plan.planType}</li>
          <li>✓ 10 successful metadata generations per day</li>
          <li>✓ CSV export</li>
          <li>✓ Registration + login required</li>
        </ul>
        <Link href="/signup" className="mt-5 rounded-lg bg-cyan px-4 py-2 text-center text-sm font-semibold text-white hover:bg-cyan-dark">Sign up free →</Link>
      </article>
    );
  }
  return (
    <article className={`relative flex flex-col rounded-xl border bg-white p-6 shadow-sm ${plan.featured ? "border-navy ring-2 ring-navy" : "border-slate-200"}`}>
      {plan.featured && <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-navy px-3 py-1 text-xs font-semibold text-white">Best Value</span>}
      <h3 className="text-lg font-semibold text-navy">{plan.name}</h3>
      <p className="mt-1 text-sm text-slate-600">{plan.blurb}</p>
      <p className="mt-4 text-3xl font-bold text-slate">BDT {plan.priceBdt.toLocaleString("en-US")}</p>
      <p className="text-sm text-slate-500">{plan.perMonth} · {plan.months}</p>
      <ul className="mt-4 flex-1 space-y-2 text-sm text-slate-600">
        <li>✓ All four studio products</li>
        <li>✓ Stock metadata for 4 marketplaces</li>
        <li>✓ Illustrator script library</li>
        <li>✓ Support included</li>
      </ul>
      <Link href={`/pay?plan=${encodeURIComponent(plan.name)}`} className="mt-5 rounded-lg bg-navy px-4 py-2 text-center text-sm font-semibold text-white hover:bg-navyDark">Buy this plan →</Link>
    </article>
  );
}
