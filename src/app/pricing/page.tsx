import type { Metadata } from "next";
import SectionHeading from "@/components/SectionHeading";
import PricingCard from "@/components/PricingCard";
import FaqAccordion from "@/components/FaqAccordion";
import CtaSection from "@/components/CtaSection";
import { BKASH_PERSONAL_NUMBER, PRICING_PLANS } from "@/lib/site";

export const metadata: Metadata = { title: "Pricing", description: "Proposed pricing for Team IT Creator Studio: 1 month BDT 399, 3 months BDT 999, 6 months BDT 1,799, 12 months BDT 2,999. Payment is open — pay with bKash Send Money.", openGraph: { title: "Pricing | Team IT Creator Studio", description: "Proposed plans in BDT." } };

export default function PricingPage() {
  return (
    <>
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <SectionHeading eyebrow="Pricing" title="Simple, proposed plans" description="Proposed / provisional pricing in Bangladeshi Taka (BDT). These prices may change before launch. Payment is open: pay with bKash Send Money, then submit your transaction ID — we activate your account after approval." />
        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {PRICING_PLANS.map((p) => <PricingCard key={p.name} plan={p} />)}
        </div>
        <div className="mx-auto mt-12 max-w-3xl rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="text-xl font-bold text-navy">How to pay</h2>
          <ol className="mt-3 list-decimal space-y-2 pl-6 text-sm text-slate-600">
            <li>Choose a plan above and click <strong className="text-navy">Buy this plan</strong>.</li>
            <li>Send the plan amount via bKash <strong className="text-navy">Send Money</strong> to our personal bKash number <strong className="text-navy">{BKASH_PERSONAL_NUMBER}</strong>.</li>
            <li>On the payment page, enter your own bKash number (the one you sent from) and your bKash Transaction ID (TrxID).</li>
            <li>We check the payment and activate your account after approval — then you can log in and use the studio.</li>
          </ol>
        </div>
        <div className="mx-auto mt-12 max-w-3xl rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="text-xl font-bold text-navy">What every plan includes</h2>
          <ul className="mt-3 list-disc space-y-2 pl-6 text-sm text-slate-600"><li>AI Motion Video Studio</li><li>Windows AI Image Upscaler (desktop app, when released)</li><li>Stock Metadata Generator for Adobe Stock, Shutterstock, Freepik and Dreamstime</li><li>Adobe Illustrator Script Library</li><li>Support via the Support page</li></ul>
          <p className="mt-4 text-sm text-slate-600">Refunds, if any, follow the <a className="font-semibold text-cyan-dark hover:underline" href="/refund-policy">Refund Policy</a>. See also the <a className="font-semibold text-cyan-dark hover:underline" href="/terms">Terms and Conditions</a>.</p>
        </div>
        <div className="mx-auto mt-10 max-w-3xl">
          <h2 className="text-center text-2xl font-bold text-navy">Pricing questions</h2>
          <div className="mt-6"><FaqAccordion items={[{ q: "Are these prices final?", a: "No. All prices on this page are proposed / provisional and may change before payment opens." }, { q: "Can I pay now?", a: "Yes. Choose a plan and click Buy this plan, send the plan amount via bKash Send Money to our personal bKash number 01778742446, then enter your own bKash number and the Transaction ID. We check the payment and activate your account after approval." }, { q: "Which plan is best value?", a: "The 12 Months plan at BDT 2,999 works out to BDT 250 per month — the lowest monthly cost of the four proposed plans." }]} /></div>
        </div>
      </section>
      <CtaSection />
    </>
  );
}
