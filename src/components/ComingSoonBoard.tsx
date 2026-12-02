"use client";

import { useEffect, useState } from "react";
import { getSupabase } from "@/lib/supabase/client";
import { getComingSoonShown } from "@/lib/comingSoon";

/**
 * "Coming Soon" notice board for the Remove Background page
 * (owner, 2026-12-02). Shown by default — the setting in app_config
 * can only hide it once the owner turns it off from the admin panel.
 * The tool itself stays untouched underneath this board.
 */
export default function ComingSoonBoard() {
  const [shown, setShown] = useState(true);

  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) return;
    let cancelled = false;
    getComingSoonShown(supabase).then((value) => {
      if (!cancelled) setShown(value);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!shown) return null;

  return (
    <div className="mt-8 rounded-2xl border border-[#00ADF1]/50 bg-[#08276A] px-6 py-6 text-white shadow-lg sm:px-8">
      <p className="text-2xl font-bold tracking-wide sm:text-3xl">Coming Soon</p>
      <p className="mt-1 text-sm text-white/80">This tool is coming soon.</p>
    </div>
  );
}
