import type { Metadata } from "next";
import SectionHeading from "@/components/SectionHeading";

export const metadata: Metadata = { title: "AI Disclaimer", description: "AI Disclaimer for Team IT Creator Studio: AI titles, keywords, prompts and risk warnings are suggestions only — they never guarantee IP clearance or stock acceptance, and you are responsible for the rights to your work.", alternates: { canonical: "/ai-disclaimer" }, openGraph: { url: "/ai-disclaimer", type: "website", siteName: "Team IT Creator Studio", title: "AI Disclaimer | Team IT Creator Studio", description: "AI suggestions are suggestions only — they never guarantee IP clearance or stock acceptance.", images: [{ url: "/team-it-centre-logo.jpg", width: 4096, height: 4096, alt: "Team IT Creator Studio" }] }, twitter: { card: "summary_large_image", title: "AI Disclaimer | Team IT Creator Studio", description: "AI suggestions are suggestions only — they never guarantee IP clearance or stock acceptance.", images: ["/team-it-centre-logo.jpg"] } };

export default function AiDisclaimerPage() {
  return (
    <section className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
      <SectionHeading align="left" eyebrow="Legal" title="AI Disclaimer" description="Last updated: 2 December 2026. Please read this before using any AI feature." />
      <div className="mt-8 space-y-6 text-slate-600 leading-relaxed">
        <section><h2 className="text-xl font-bold text-navy">1. AI output is a suggestion, not a decision</h2><p className="mt-2">AI-generated titles, descriptions, keywords, prompts, video ideas and risk warnings are suggestions to help you work faster. They can be wrong, incomplete or out of date.</p></section>
        <section><h2 className="text-xl font-bold text-navy">2. No IP clearance is ever implied</h2><p className="mt-2">Nothing on this site — including a GREEN result from the IP Risk Checker — means a file is free of intellectual property issues, or that it is safe to submit or sell. A GREEN result means only that no obvious IP indicators were detected in the text or file name that was checked.</p></section>
        <section><h2 className="text-xl font-bold text-navy">3. No stock acceptance is guaranteed</h2><p className="mt-2">Adobe Stock, Shutterstock, Freepik, Dreamstime and every other marketplace make their own acceptance decisions. Using this Studio does not guarantee acceptance, downloads or earnings.</p></section>
        <section><h2 className="text-xl font-bold text-navy">4. You are responsible</h2><p className="mt-2">You are responsible for the rights to your work. Check trademarks, logos, brands, people, characters and protected designs yourself before submitting anything, and follow each marketplace&apos;s own rules. If you are unsure, get independent advice.</p></section>
        <section><h2 className="text-xl font-bold text-navy">5. Demos and real AI features</h2><p className="mt-2">Previews on the public pages — for example the motion demo, the upscaler before/after images and the IP-risk examples — are demonstrations and do not run a live analysis. Inside the tools, the AI features do real work, but only with your own API key: the Metadata Generator uses your own Gemini or Mistral key, and Remove Background uses your own Gemini key. In the trackers, search runs on the shared Adobe API key and Shutterstock API token set by the owner in the Admin panel, while Generate Prompt uses your own Gemini key. Your own key stays in your browser and is never sent to our server. The IP Risk Checker itself is a local text scan — a warning aid, never a guarantee.</p></section>
      </div>
    </section>
  );
}
