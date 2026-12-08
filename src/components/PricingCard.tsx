import Link from "next/link";
import BookFreePlan from "@/components/BookFreePlan";
import { T } from "@/lib/language";
import type { PricingPlan } from "@/lib/site";

/** A validated student discount code (50% off one paid plan, owner 2026-11-30). */
export type StudentDiscount = { code: string; percent: number };

/**
 * Plan copy lives in src/lib/site.ts (English only, outside this
 * build's scope), so the card translates it through lookups keyed by
 * the stable plan name / feature text. An unknown value falls back
 * to the original English string, never to a blank.
 */
const BLURB_KEY: Record<string, string> = {
  "Contributor Free Plan": "pricing.freeBlurb",
  "1 Month": "pricing.monthBlurb",
  "6 Months": "pricing.sixBlurb",
};
const MONTHS_KEY: Record<string, string> = {
  "Contributor Free Plan": "pricing.freeMonths",
  "1 Month": "pricing.month1Months",
  "6 Months": "pricing.month6Months",
};
const PER_MONTH_KEY: Record<string, string> = {
  "Contributor Free Plan": "pricing.freePerMonth",
  "1 Month": "pricing.month1PerMonth",
  "6 Months": "pricing.month6PerMonth",
};
const BADGE_KEY: Record<string, string> = {
  STARTER: "pricing.badgeStarter",
  "MOST POPULAR": "pricing.badgePopular",
  "BEST VALUE": "pricing.badgeValue",
};
const FEATURE_KEY: Record<string, string> = {
  "50 metadata per day": "pricing.featMeta50",
  "50 image upscale per day": "pricing.featUpscale50",
  "50 image-to-prompt per day": "pricing.featPrompt50",
  "50 prompt generations per day": "pricing.featGen50",
  "Event Calendar access": "pricing.featCalendar",
  "Unlimited metadata": "pricing.featMetaUnl",
  "Unlimited AI/EPS files": "pricing.featAiEps",
  "Unlimited image upscale": "pricing.featUpscaleUnl",
  "Unlimited Prompt Engine": "pricing.featPromptUnl",
  "More SEO-friendly output": "pricing.featSeo",
  "Faster workflow": "pricing.featFaster",
};

/** Single pricing plan card. */
export default function PricingCard({ plan, discount }: { plan: PricingPlan; discount?: StudentDiscount | null }) {
  if (plan.isFree) {
    return (
      <article className="relative flex flex-col rounded-xl border border-cyan bg-white p-6 shadow-sm ring-2 ring-cyan">
        <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-cyan px-3 py-1 text-xs font-semibold text-white">{plan.badge && BADGE_KEY[plan.badge] ? <T k={BADGE_KEY[plan.badge]} /> : (plan.badge ?? <T k="pricing.badgeFree" />)}</span>
        <h3 className="text-lg font-semibold text-navy">{plan.displayName ?? plan.name}</h3>
        <p className="mt-1 text-sm text-slate-600">{BLURB_KEY[plan.name] ? <T k={BLURB_KEY[plan.name]} /> : plan.blurb}</p>
        <p className="mt-4 text-3xl font-bold text-slate">৳0</p>
        <p className="text-sm text-slate-500">{PER_MONTH_KEY[plan.name] ? <T k={PER_MONTH_KEY[plan.name]} /> : plan.perMonth} · {MONTHS_KEY[plan.name] ? <T k={MONTHS_KEY[plan.name]} /> : plan.months}</p>
        <ul className="mt-4 flex-1 space-y-2 text-sm text-slate-600">
          {(plan.features ?? []).map((f) => (
            <li key={f}>✓ {FEATURE_KEY[f] ? <T k={FEATURE_KEY[f]} /> : f}</li>
          ))}
        </ul>
        <BookFreePlan />
      </article>
    );
  }
  // Paid plan: a valid student code halves the price (50% off one
  // paid-plan purchase, owner 2026-11-30). Halved amounts are rounded
  // to whole taka (199 → 100, 999 → 500).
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
      {plan.badge && <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-navy px-3 py-1 text-xs font-semibold text-white">{BADGE_KEY[plan.badge] ? <T k={BADGE_KEY[plan.badge]} /> : plan.badge}</span>}
      <h3 className="text-lg font-semibold text-navy">{plan.displayName ?? plan.name}</h3>
      <p className="mt-1 text-sm text-slate-600">{BLURB_KEY[plan.name] ? <T k={BLURB_KEY[plan.name]} /> : plan.blurb}</p>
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
          <>{PER_MONTH_KEY[plan.name] ? <T k={PER_MONTH_KEY[plan.name]} /> : plan.perMonth} · {MONTHS_KEY[plan.name] ? <T k={MONTHS_KEY[plan.name]} /> : plan.months}</>
        ) : (
          <>
            BDT {discountedPerMonth.toLocaleString("en-US")} / <T k="pricing.perMonthWord" /> · {MONTHS_KEY[plan.name] ? <T k={MONTHS_KEY[plan.name]} /> : plan.months} ·{" "}
            <span className="font-semibold text-green-700"><T k="pricing.offWithCode" vars={{ percent: discount?.percent ?? 0 }} /></span>
          </>
        )}
      </p>
      <ul className="mt-4 flex-1 space-y-2 text-sm text-slate-600">
        {(plan.features ?? []).map((f) => (
          <li key={f}>✓ {FEATURE_KEY[f] ? <T k={FEATURE_KEY[f]} /> : f}</li>
        ))}
      </ul>
      {/* Button keeps the real payment flow (Buy → bKash → /pay →
          admin approval). The screenshot's paid-card label "Login with
          Google" is NOT used here: this button does not sign anyone in
          with Google — it starts the purchase. Flagged for the owner. */}
      <Link href={buyHref} className="mt-5 rounded-lg bg-navy px-4 py-2 text-center text-sm font-semibold text-white hover:bg-navyDark"><T k="pricing.buyPlan" /></Link>
    </article>
  );
}
