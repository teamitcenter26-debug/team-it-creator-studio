import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import SectionHeading from "@/components/SectionHeading";
import PaidClassList from "@/components/PaidClassList";
import { T } from "@/lib/language";
import { getSupabase } from "@/lib/supabase/client";

// Homepage restructure (owner, voice call 2026-12-08 ~19:29): the
// homepage (/) is now the Team IT Center page — ONLY Centre things:
// a simple Centre hero, the Our Students band, admission info
// (Online Admission, Offline Admission) and the Paid Classes
// section. The old Studio homepage (hero, Video Studio, pricing,
// tool overviews, Benefits, How it works, FAQ, CTA) moved to
// /creator-studio. The owner will arrange/decorate this Centre page
// himself later — it stays clean and simple for now. Every fact
// here (course names, contacts) already exists in the repo —
// nothing new is claimed on this page.

/** Student counts are read LIVE on every visit (owner, 2026-12-08
 *  ~18:42-18:43): as soon as the owner approves a student in the admin
 *  panel, the homepage must show the new number. A static prerender
 *  would freeze the counts at build time, so this page is dynamic. */
export const dynamic = "force-dynamic";

type StudentCounts = { online: number; offline: number; total: number };

/** Approved students only — public.get_student_counts() returns just
 *  the three numbers (no names, no personal data). Returns null when
 *  Supabase is not configured, the SQL has not run yet, or the call
 *  fails — the section is then hidden and the page never errors. */
async function getStudentCounts(): Promise<StudentCounts | null> {
  try {
    const supabase = getSupabase();
    if (!supabase) return null;
    const { data, error } = await supabase.rpc("get_student_counts");
    if (error || !data) return null;
    const online = Number((data as { online?: unknown }).online);
    const offline = Number((data as { offline?: unknown }).offline);
    if (!Number.isFinite(online) || !Number.isFinite(offline) || online < 0 || offline < 0) return null;
    return { online, offline, total: online + offline };
  } catch {
    return null;
  }
}

export const metadata: Metadata = {
  title: "Team IT Center — Admissions & Paid Classes",
  description: "Team IT Center admissions — online Microstock Contributor Training and in-person Computer Basics with Graphics Design + AI Course, plus paid video classes. Online, offline and total student counts.",
  alternates: { canonical: "/" },
  openGraph: { url: "/", type: "website", siteName: "Team IT Center", title: "Team IT Center", description: "Team IT Center admissions — online and offline courses, paid video classes, and student counts." },
};

export default async function HomePage() {
  const counts = await getStudentCounts();
  return (
    <>
      {/* Centre hero — logo, name and motto only (same hero pattern
          as the admission pages). No Studio content here. */}
      <section className="bg-gradient-to-br from-navy via-navy to-indigo text-white">
        <div className="mx-auto flex max-w-[1600px] flex-col items-center gap-8 px-4 py-16 text-center sm:px-6 lg:px-8 lg:py-20">
          <div className="rounded-2xl bg-white p-2 shadow-xl">
            <Image
              src="/team-it-centre-logo.jpg"
              alt="Team IT Center"
              width={96}
              height={96}
              className="h-20 w-20 rounded-xl sm:h-24 sm:w-24"
              priority
            />
          </div>
          <div>
            <h1 className="text-4xl font-bold leading-tight sm:text-5xl">Team IT Center</h1>
            <p className="mt-4 text-xl font-semibold text-cyan">
              <T k="offlineAdmission.motto" />
            </p>
            <p className="mx-auto mt-4 max-w-2xl text-lg text-white/85">
              <T k="offlineAdmission.heroDesc" />
            </p>
            <p className="mx-auto mt-4 max-w-2xl text-base text-white/75">
              <T k="offlineAdmission.addressLabel" />: <T k="offlineAdmission.address" />
              {" · "}
              <T k="offlineAdmission.phoneLabel" />: 01618-422240
              {" · "}
              <T k="offlineAdmission.emailLabel" />: teamitcenter26@gmail.com
            </p>
          </div>
        </div>
      </section>

      {/* Student counts (owner, 2026-12-08 ~18:42-18:43) — JUST the
          numbers, approved students only: online, offline and total.
          Hidden until supabase-student-counts.sql runs (getStudentCounts
          returns null), so the page never errors before then. */}
      {counts && (
        <section className="bg-navy" aria-labelledby="students-title">
          <div className="mx-auto max-w-[1600px] px-4 py-12 sm:px-6 lg:px-8">
            <h2 id="students-title" className="text-center text-2xl font-bold text-white sm:text-3xl"><T k="home.studentsTitle" /></h2>
            <p className="mt-2 text-center text-sm text-white/80"><T k="home.studentsDesc" /></p>
            <div className="mx-auto mt-8 grid max-w-3xl gap-4 sm:grid-cols-3">
              <div className="rounded-xl bg-white/10 px-6 py-6 text-center">
                <p className="text-4xl font-extrabold text-white sm:text-5xl">{counts.online}</p>
                <p className="mt-2 text-sm font-medium text-cyan"><T k="home.studentsOnline" /></p>
              </div>
              <div className="rounded-xl bg-white/10 px-6 py-6 text-center">
                <p className="text-4xl font-extrabold text-white sm:text-5xl">{counts.offline}</p>
                <p className="mt-2 text-sm font-medium text-cyan"><T k="home.studentsOffline" /></p>
              </div>
              <div className="rounded-xl bg-cyan px-6 py-6 text-center">
                <p className="text-4xl font-extrabold text-white sm:text-5xl">{counts.total}</p>
                <p className="mt-2 text-sm font-semibold text-white"><T k="home.studentsTotal" /></p>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Admissions — Online Admission and Offline Admission cards.
          Each card reuses its own admission page's copy; the buttons
          go to the apply/info pages. */}
      <section className="mx-auto max-w-[1600px] px-4 py-14 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-semibold uppercase tracking-wide text-cyan-dark"><T k="centre.admissionsEyebrow" /></p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-navy sm:text-4xl"><T k="centre.admissionsTitle" /></h2>
          <p className="mt-3 text-base text-slate-600"><T k="centre.admissionsDesc" /></p>
        </div>
        <div className="mx-auto mt-10 grid max-w-4xl gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <h3 className="text-xl font-bold text-navy"><T k="nav.admission" /></h3>
            <p className="mt-2 text-slate-600"><T k="admission.heroDesc" /></p>
            <Link href="/admission/apply" className="mt-6 inline-block rounded-lg bg-cyan px-5 py-3 text-sm font-semibold text-white hover:bg-cyan-dark"><T k="admission.applyButton" /></Link>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <h3 className="text-xl font-bold text-navy"><T k="nav.offlineAdmission" /></h3>
            <p className="mt-2 text-slate-600"><T k="offlineAdmission.heroDesc" /></p>
            <Link href="/offline-admission" className="mt-6 inline-block rounded-lg bg-cyan px-5 py-3 text-sm font-semibold text-white hover:bg-cyan-dark"><T k="admission.applyButton" /></Link>
          </div>
        </div>
      </section>

      {/* Paid Classes (owner, 2026-12-06) — video classes from
          Team IT Center. Every class stays locked until the owner
          approves that student's bKash payment. */}
      <section aria-labelledby="paid-classes-title">
        <div className="mx-auto max-w-[1600px] px-4 py-16 sm:px-6 lg:px-8">
          <SectionHeading eyebrow={<T k="home.classesEyebrow" />} title={<T k="home.classesTitle" />} description={<T k="home.classesDesc" />} />
          <div className="mt-10">
            <PaidClassList />
          </div>
          <p className="mt-6 text-center text-sm"><Link href="/paid-classes" className="font-semibold text-cyan-dark hover:underline"><T k="home.classesSeeAll" /></Link></p>
        </div>
      </section>
    </>
  );
}
