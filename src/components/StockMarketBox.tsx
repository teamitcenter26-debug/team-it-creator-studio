"use client";

import { useEffect, useState } from "react";
import { getSupabase } from "@/lib/supabase/client";
import { T } from "@/lib/language";
import {
  STOCK_MARKET_LINKS_DEFAULT,
  getStockMarketLinks,
  type StockMarketLink,
} from "@/lib/stockMarketLinks";

/**
 * All Stock Market — referral links box (owner, voice call
 * 2026-12-09 ~16:19): sits next to the CSB Gen Pro box in the
 * same middle place on the public /about page. Each stock
 * marketplace gets its own small box inside — name shown on the
 * box, click opens the owner's referral link in a new tab, where
 * a contributor can open an account with it. At least ten boxes
 * fit (grid: 2 across on mobile, up to 5 across on desktop,
 * wrapping as links are added). The links live in app_config
 * (owner, 2026-12-09 ~16:19) so he adds them himself from the
 * Admin panel, with no code change — same pattern as the CSB Gen
 * Pro box. Until the row exists, the current list below shows.
 */
export default function StockMarketBox() {
  const [links, setLinks] = useState<StockMarketLink[]>(STOCK_MARKET_LINKS_DEFAULT);
  useEffect(() => {
    let alive = true;
    const supabase = getSupabase();
    if (!supabase) return;
    void getStockMarketLinks(supabase).then((v) => {
      if (alive) setLinks(v.links);
    });
    return () => {
      alive = false;
    };
  }, []);
  return (
    <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
      <h2 className="text-2xl font-bold text-navy"><T k="about.stockMarketTitle" /></h2>
      {links.length === 0 ? (
        <p className="mt-3 text-sm text-slate-500"><T k="about.stockMarketEmpty" /></p>
      ) : (
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {links.map((item) => (
            <a
              key={item.link}
              href={item.link}
              target="_blank"
              rel="noreferrer"
              className="flex min-h-16 items-center justify-center rounded-xl border border-slate-200 bg-bg px-3 py-3 text-center text-sm font-semibold text-navy hover:border-cyan hover:text-cyan-dark"
            >
              {item.name} ↗
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
