import type { Metadata } from "next";
import SectionHeading from "@/components/SectionHeading";

export const metadata: Metadata = { title: "Cookie Policy", description: "Cookie Policy for Team IT Creator Studio: the site uses only strictly necessary cookies and local storage to work — no advertising cookies, and no cookie data is sold.", alternates: { canonical: "/cookie-policy" }, openGraph: { url: "/cookie-policy", type: "website", siteName: "Team IT Creator Studio", title: "Cookie Policy | Team IT Creator Studio", description: "Only strictly necessary cookies and local storage — no advertising cookies, and no cookie data is sold.", images: [{ url: "/team-it-centre-logo.jpg", width: 4096, height: 4096, alt: "Team IT Creator Studio" }] }, twitter: { card: "summary_large_image", title: "Cookie Policy | Team IT Creator Studio", description: "Only strictly necessary cookies and local storage — no advertising cookies, and no cookie data is sold.", images: ["/team-it-centre-logo.jpg"] } };

export default function CookiePolicyPage() {
  return (
    <section className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
      <SectionHeading align="left" eyebrow="Legal" title="Cookie Policy" description="Last updated: 2 December 2026." />
      <div className="mt-8 space-y-6 text-slate-600 leading-relaxed">
        <section><h2 className="text-xl font-bold text-navy">1. What cookies are</h2><p className="mt-2">Cookies are small files stored on your device that help a website remember preferences and work correctly.</p></section>
        <section><h2 className="text-xl font-bold text-navy">2. Cookies on this site</h2><p className="mt-2">This site uses only strictly necessary, lightweight cookies or local storage needed for the site to function (for example, remembering that a mobile menu was opened). We do not use advertising cookies, and we do not sell cookie data.</p></section>
        <section><h2 className="text-xl font-bold text-navy">3. Accounts and sign-in</h2><p className="mt-2">Accounts and login already exist on this site. Signing in stores a session in your browser so you stay signed in, and your own API keys and tool preferences are stored in your browser only. These are strictly necessary for the site to work. We do not use advertising cookies. If analytics are ever added, this policy will be updated first, and we will explain the new cookies and your choices.</p></section>
        <section><h2 className="text-xl font-bold text-navy">4. Your choices</h2><p className="mt-2">You can block or delete cookies in your browser settings. Blocking strictly necessary cookies may make parts of the site work less well. See the <a className="font-semibold text-cyan-dark hover:underline" href="/privacy-policy">Privacy Policy</a> for more.</p></section>
      </div>
    </section>
  );
}
