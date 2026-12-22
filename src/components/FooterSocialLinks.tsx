"use client";

import { useEffect, useState } from "react";
import { loadSupabase } from "@/lib/supabase/lazy";
import { getSocialLinks, type SocialLink } from "@/lib/socialLinks";
import { useLanguage } from "@/lib/language";
import SocialIcon from "@/components/SocialIcon";

/**
 * Footer social links (owner, voice call 2026-12-10 ~13:02): the
 * social profiles the owner set in the Admin panel ("সোশ্যাল
 * মিডিয়া" tab). A visitor clicking one goes straight to that
 * profile (new tab). Platforms with no link saved are hidden, so
 * the row renders nothing until the owner adds his first link.
 *
 * Client component because the footer is rendered inside the
 * client-side SiteChrome — the links are read from public
 * app_config with the anon key, same as the other public settings.
 */
export default function FooterSocialLinks() {
  const { t } = useLanguage();
  const [links, setLinks] = useState<SocialLink[]>([]);

  useEffect(() => {
    const load = async () => {
      const supabase = await loadSupabase();
      if (!supabase) return;
      const social = await getSocialLinks(supabase);
      setLinks(social.set);
    };
    load();
  }, []);

  if (links.length === 0) return null;

  return (
    <div className="mt-5">
      <p className="text-sm font-semibold uppercase tracking-wide text-white/70">{t("footer.followUs")}</p>
      <ul className="mt-3 flex flex-wrap gap-2">
        {links.map((s) => (
          <li key={s.id}>
            <a
              href={s.url}
              target="_blank"
              rel="noopener noreferrer"
              title={s.label}
              aria-label={s.label}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-cyan"
            >
              <SocialIcon platform={s.id} className="h-5 w-5" />
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
