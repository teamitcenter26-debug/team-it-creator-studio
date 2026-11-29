"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { getSupabase } from "@/lib/supabase/client";

/**
 * Site chrome — public header + footer on every page EXCEPT admin.
 * The owner (2026-11-29) wants the admin panel to show ONLY the
 * admin dashboard: no public navigation, no footer, and no link
 * that takes him outside the admin area. On admin routes the only
 * chrome is a minimal bar with just the brand — and the brand
 * links to /admin, never to the public homepage.
 */
export default function SiteChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const isAdmin = pathname === "/admin" || pathname.startsWith("/admin/");

  // Owner (2026-11-29): a Sign out option inside the admin panel.
  // Signs out via Supabase, then goes to /login (never the public homepage).
  const signOut = async () => {
    const supabase = getSupabase();
    if (supabase) await supabase.auth.signOut();
    router.push("/login");
  };

  if (isAdmin) {
    return (
      <>
        <header className="border-b border-slate-200 bg-white">
          <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
            <Link href="/admin" className="flex items-center gap-2" aria-label="Team IT Creator Studio — admin dashboard">
              <span aria-hidden="true" className="flex h-9 w-9 items-center justify-center rounded-lg bg-navy text-lg font-bold text-white">T</span>
              <span className="leading-tight">
                <span className="block text-base font-bold text-navy">Team IT Creator Studio</span>
                <span className="block text-xs text-slate-500">Admin</span>
              </span>
            </Link>
            <button type="button" onClick={signOut} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-navy hover:bg-bg">
              Sign out
            </button>
          </div>
        </header>
        <main className="flex-1">{children}</main>
      </>
    );
  }

  return (
    <>
      <Header />
      <main className="flex-1">{children}</main>
      <Footer />
    </>
  );
}
