import Link from "next/link";
import BookFreePlan from "@/components/BookFreePlan";
import type { PricingPlan } from "@/lib/site";

/** A validated student discount code (50% off one paid plan, owner 2026-11-30). */
export type StudentDiscount = { code: string; percent: number };

/** Single pricing plan card. */
export default function PricingCard({ plan, discount }: { plan: PricingPlan; discount?: StudentDiscount | null }) {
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
          <li>✓ 10 free upscales, one-time (Windows desktop app)</li>
          <li>✓ 10 videos per month</li>
          <li>✓ Event Calendar — 10 uses per day</li>
          <li>✓ Prompt Engineering — 10 prompt generations per day</li>
          <li>✓ CSV export</li>
          <li>✓ Registration + login required</li>
        </ul>
        <BookFreePlan />
      </article>
    );
  }
  // Paid plan: a valid student code halves the price (50% off one
  // paid-plan purchase, owner 2026-11-30). Halved amounts are rounded
  // to whole taka (399 → 200, 999 → 500, 1799 → 900, 2999 → 1500).
  const discountedPrice =
    discount && discount.percent > 0
      ? Math.round((plan.priceBdt * (100 - discount.percent)) / 100)
      : null;
  const monthsCount = parseInt(plan.months, 10) || 1;
  const discountedPerMonth =
    discountedPrice === null ? null : Math.round(discountedPrice / monthsCount);
  const buyHref =
    discount && discountedPrice !== null
      ? `/pay?plan=${encodeURIComponent(plan.name)}&code=${encodeURIComponent(discount.code)}`
      : `/pay?plan=${encodeURIComponent(plan.name)}`;
  return (
    <article className={`relative flex flex-col rounded-xl border bg-white p-6 shadow-sm ${plan.featured ? "border-navy ring-2 ring-navy" : "border-slate-200"}`}>
      {plan.featured && <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-navy px-3 py-1 text-xs font-semibold text-white">Best Value</span>}
      <h3 className="text-lg font-semibold text-navy">{plan.name}</h3>
      <p className="mt-1 text-sm text-slate-600">{plan.blurb}</p>
      <p className="mt-4 text-3xl font-bold text-slate">
        {discountedPrice === null ? (
          <>BDT {plan.priceBdt.toLocaleString("en-US")}</>
        ) : (
          <>
            <span className="mr-2 text-lg font-semibold text-slate-400 line-through">BDT {plan.priceBdt.toLocaleString("en-US")}</span>
            BDT {discountedPrice.toLocaleString("en-US")}
          </>
        )}
      </p>
      <p className="text-sm text-slate-500">
        {discountedPerMonth === null ? (
          <>{plan.perMonth} · {plan.months}</>
        ) : (
          <>
            BDT {discountedPerMonth.toLocaleString("en-US")} / month · {plan.months} ·{" "}
            <span className="font-semibold text-green-700">{discount?.percent}% off with student code</span>
          </>
        )}
      </p>
      <ul className="mt-4 flex-1 space-y-2 text-sm text-slate-600">
        <li>✓ All eight studio products</li>
        <li>✓ Unlimited videos</li>
        <li>✓ Unlimited image upscales</li>
        <li>✓ Stock metadata for 4 marketplaces</li>
        <li>✓ Adobe Stock IP Risk Checker</li>
        <li>✓ All Stock Tracker</li>
        <li>✓ Script Collection</li>
        <li>✓ Remove Background</li>
        <li>✓ Event Calendar</li>
        <li>✓ Prompt Engineering</li>
        <li>✓ Support included</li>
      </ul>
      <Link href={buyHref} className="mt-5 rounded-lg bg-navy px-4 py-2 text-center text-sm font-semibold text-white hover:bg-navyDark">Buy this plan →</Link>
    </article>
  );
}
