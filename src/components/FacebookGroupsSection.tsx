import { FACEBOOK_GROUPS } from "@/lib/facebookGroups";
import { T } from "@/lib/language";

/**
 * "Join our Facebook groups" section (owner instruction, voice
 * call 2026-12-17: the Facebook groups must be present on the
 * website). Each card links to the group on Facebook (new tab).
 */
export default function FacebookGroupsSection({ className = "" }: { className?: string }) {
  return (
    <section className={`rounded-xl border border-cyan/30 bg-white p-6 ${className}`} aria-labelledby="fb-groups-title">
      <h2 id="fb-groups-title" className="text-xl font-bold text-navy">
        <T k="groups.title" />
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-slate-600">
        <T k="groups.desc" />
      </p>
      <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {FACEBOOK_GROUPS.map((g) => (
          <li key={g.url} className="rounded-lg border border-slate-200 bg-slate-50 p-4">
            <p className="font-semibold text-navy">{g.name}</p>
            <p className="mt-1 text-sm text-slate-600">{g.topic}</p>
            <a
              href={g.url}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 inline-block rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-navyDark"
            >
              <T k="groups.join" />
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
