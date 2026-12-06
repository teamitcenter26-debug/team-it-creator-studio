import type { Metadata } from "next";
import SectionHeading from "@/components/SectionHeading";
import PricingWithStudentCode from "@/components/PricingWithStudentCode";
import FaqAccordion from "@/components/FaqAccordion";
import CtaSection from "@/components/CtaSection";
import { BKASH_PERSONAL_NUMBER } from "@/lib/site";

export const metadata: Metadata = { title: "Pricing", description: "Team IT Creator Studio pricing: Free Plan ৳0 (50 metadata per day, 50 image upscales per day, 50 image prompts per day, 50 prompt generations per day, Event Calendar access), 1 Month BDT 199 and 6 Months BDT 999. Paid plans: pay with bKash Send Money.", alternates: { canonical: "/pricing" }, openGraph: { url: "/pricing", type: "website", siteName: "Team IT Creator Studio", title: "Pricing | Team IT Creator Studio", description: "Free Plan ৳0, 1 Month BDT 199 and 6 Months BDT 999 — pay with bKash Send Money.", images: [{ url: "/team-it-centre-logo.jpg", width: 4096, height: 4096, alt: "Team IT Creator Studio" }] }, twitter: { card: "summary_large_image", title: "Pricing | Team IT Creator Studio", description: "Free Plan ৳0, 1 Month BDT 199 and 6 Months BDT 999 — pay with bKash Send Money.", images: ["/team-it-centre-logo.jpg"] } };

export default function PricingPage({ searchParams }: { searchParams?: { noplan?: string } }) {
  return (
    <>
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        {searchParams?.noplan === "1" && (
          <p className="mx-auto mb-8 max-w-3xl rounded-md bg-yellow-50 px-4 py-3 text-sm font-medium text-yellow-800">
            You do not have an active plan yet — book the Contributor Free Plan (৳0) below with one click, or buy a paid plan, then continue.
          </p>
        )}
        <SectionHeading eyebrow="Pricing" title="Simple plans" description="Pricing in Bangladeshi Taka (BDT). Prices may change at any time. Payment is open: pay with bKash Send Money, then submit your transaction ID — we activate your account after approval." />
        <PricingWithStudentCode />
        <div className="mx-auto mt-12 max-w-3xl rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="text-xl font-bold text-navy">How to pay (paid plans)</h2>
          <ol className="mt-3 list-decimal space-y-2 pl-6 text-sm text-slate-600">
            <li>Choose a paid plan above and click <strong className="text-navy">Buy this plan</strong>. The Contributor Free Plan needs no payment — just sign up.</li>
            <li>Send the plan amount via bKash <strong className="text-navy">Send Money</strong> to our personal bKash number <strong className="text-navy">{BKASH_PERSONAL_NUMBER}</strong>.</li>
            <li>On the payment page, enter your own bKash number (the one you sent from) and your bKash Transaction ID (TrxID).</li>
            <li>We check the payment and activate your account after approval — then you can log in and use the studio.</li>
          </ol>
        </div>
        <div className="mx-auto mt-12 max-w-3xl rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="text-xl font-bold text-navy">What the Studio includes</h2>
          <ul className="mt-3 list-disc space-y-2 pl-6 text-sm text-slate-600"><li>Video Studio (paid plans only)</li><li>Image Upscaler (desktop app, v1.0.9)</li><li>Metadata Generator for Adobe Stock, Shutterstock, Freepik and Dreamstime</li><li>Script Collection (paid plans only)</li><li>Metadata Remover (paid plans only)</li><li>Event Calendar (Free access)</li><li>Prompt Engineering (Free: 50 per day)</li><li>Support via the Support page</li></ul>
          <p className="mt-4 text-sm text-slate-600">The Contributor Free Plan includes 50 successful metadata generations per day, 50 free image upscales per day, 50 image prompts per day, 50 prompt generations per day and Event Calendar access, with CSV export. The Adobe Stock IP Risk Checker, Script Collection, Video Studio and Metadata Remover are on paid plans only.</p>
          <p className="mt-4 text-sm text-slate-600">Refunds, if any, follow the <a className="font-semibold text-cyan-dark hover:underline" href="/refund-policy">Refund Policy</a>. See also the <a className="font-semibold text-cyan-dark hover:underline" href="/terms">Terms and Conditions</a>.</p>
        </div>
        <div className="mx-auto mt-10 max-w-3xl">
          <h2 className="text-center text-2xl font-bold text-navy">Pricing questions</h2>
          <div className="mt-6"><FaqAccordion items={[{ q: "Are these prices final?", a: "Prices may change at any time." }, { q: "I took the Team IT Center Admission & Scholarship Exam — do I get a discount?", a: "Yes. Admission-exam students get 50% off one paid plan with their own student code — the same single-use student code as other Team IT Center students. Enter your code in the student-code box above and the paid-plan prices halve; the discount is applied when you pay. One code works for one paid-plan purchase only. If you do not have a code yet, ask Team IT Center for yours." }, { q: "Can I pay now?", a: "Yes. Choose a plan and click Buy this plan, send the plan amount via bKash Send Money to our personal bKash number 01778742446, then enter your own bKash number and the Transaction ID. We check the payment and activate your account after approval." }, { q: "Is there a free plan?", a: "Yes. The Contributor Free Plan is free forever (৳0): 50 successful metadata generations per day, 50 free image upscales per day, 50 image prompts per day, 50 prompt generations per day and Event Calendar access, CSV export. Registration and login are required. Sign up and the Free Plan is active on your account right away — no payment needed. For unlimited use, upgrade to a paid plan." }, { q: "Which plan is best value?", a: "The 6 Months plan at BDT 999 works out to BDT 167 per month — the lowest monthly cost of the paid plans." }]} /></div>
        </div>
      </section>
      <CtaSection />
    </>
  );
}
