import type { Metadata } from "next";
import SectionHeading from "@/components/SectionHeading";
import PricingCard from "@/components/PricingCard";
import FaqAccordion from "@/components/FaqAccordion";
import CtaSection from "@/components/CtaSection";
import { PRICING_PLANS } from "@/lib/site";

export const metadata: Metadata = { title: "Pricing", description: "Proposed pricing for Team IT Creator Studio: 1 month BDT 399, 3 months BDT 999, 6 months BDT 1,799, 12 months BDT 2,999. Provisional — payment opens in a later phase.", openGraph: { title: "Pricing | Team IT Creator Studio", description: "Proposed plans in BDT." } };

export default function PricingPage() {
  return (
    <>
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <SectionHeading eyebrow="Pricing" title="Simple, proposed plans" description="Proposed / provisional pricing in Bangladeshi Taka (BDT). These prices may change before launch. Payment and sign-up open in a later phase — no payment is taken here." />
        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {PRICING_PLANS.map((p) => <PricingCard key={p.name} plan={p} />)}
        </div>
        <div className="mx-auto mt-12 max-w-3xl rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="text-xl font-bold text-navy">What every plan includes</h2>
          <ul className="mt-3 list-disc space-y-2 pl-6 text-sm text-slate-600"><li>AI Motion Video Studio</li><li>Windows AI Image Upscaler (desktop app, when released)</li><li>Stock Metadata Generator for Adobe Stock, Shutterstock, Freepik and Dreamstime</li><li>Adobe Illustrator Script Library</li><li>Support via the Support page</li></ul>
          <p className="mt-4 text-sm text-slate-600">Refunds, if any, follow the <a className="font-semibold text-cyan-dark hover:underline" href="/refund-policy">Refund Policy</a>. See also the <a className="font-semibold text-cyan-dark hover:underline" href="/terms">Terms and Conditions</a>.</p>
        </div>
        <div className="mx-auto mt-10 max-w-3xl">
          <h2 className="text-center text-2xl font-bold text-navy">Pricing questions</h2>
          <div className="mt-6"><FaqAccordion items={[{ q: "Are these prices final?", a: "No. All prices on this page are proposed / provisional and may change before payment opens." }, { q: "Can I pay now?", a: "No. Phase 1 is the public website only. Payment, accounts and sign-up will be added in a later phase." }, { q: "Which plan is best value?", a: "The 12 Months plan at BDT 2,999 works out to BDT 250 per month — the lowest monthly cost of the four proposed plans." }]} /></div>
        </div>
      </section>
      <CtaSection />
    </>
  );
}
