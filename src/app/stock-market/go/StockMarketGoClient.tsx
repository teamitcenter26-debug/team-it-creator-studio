"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useLanguage } from "@/lib/language";
import { getSupabase } from "@/lib/supabase/client";
import {
  STOCK_MARKET_LINKS_DEFAULT,
  getStockMarketLinks,
  type StockMarketLink,
} from "@/lib/stockMarketLinks";
import { StudioAdBanner, StudioAdNative, StudioAdRectangle } from "@/components/StudioAds";

/**
 * All Stock Market interstitial (owner, 2026-12-12): clicking a
 * market in the header "All Stock Market" menu lands here first —
 * our own Creator Studio page, where the Adsterra ads live — and a
 * clear "Continue to <market>" button sends the visitor on to the
 * marketplace. Manual continue only: no countdown, no forced wait,
 * no disguised ad, never a click trap (Adsterra bans inducement).
 *
 * The destination is chosen by market NAME (?to=Adobe%20Stock),
 * never by a URL parameter, and is looked up in the same
 * admin-editable All Stock Market list the header uses
 * (app_config stock_market_links, with the built-in defaults as
 * fallback). An unknown name shows a not-found message — this page
 * can never be used as an open redirect to an arbitrary URL.
 */
export default function StockMarketGoClient() {
  const { t } = useLanguage();
  const searchParams = useSearchParams();
  const wanted = (searchParams.get("to") ?? "").trim();
  const [links, setLinks] = useState<StockMarketLink[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    const supabase = getSupabase();
    if (!supabase) {
      setLinks(STOCK_MARKET_LINKS_DEFAULT);
      return;
    }
    void getStockMarketLinks(supabase).then((v) => {
      if (!cancelled) setLinks(v.links);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const market =
    links?.find((item) => item.name.toLowerCase() === wanted.toLowerCase()) ?? null;

  return (
    <div className="bg-bg text-slate">
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:px-8">
        <StudioAdBanner className="mb-10" />

        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm sm:p-10">
          <p className="text-xs font-semibold uppercase tracking-widest text-cyan">
            {t("stockGo.eyebrow")}
          </p>
          {links === null ? (
            <p className="mt-6 text-sm text-slate-500">{t("stockGo.loading")}</p>
          ) : market ? (
            <>
              <h1 className="mt-3 text-2xl font-bold leading-tight text-navy sm:text-3xl">
                {t("stockGo.title")}
              </h1>
              <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-slate-600 sm:text-base">
                {t("stockGo.desc", { name: market.name })}
              </p>
              <a
                href={market.link}
                rel="noopener noreferrer"
                className="mt-8 inline-block rounded-xl bg-cyan px-8 py-3.5 text-base font-bold text-white shadow-sm transition-colors hover:bg-navy"
              >
                {t("stockGo.continue", { name: market.name })}
              </a>
            </>
          ) : (
            <>
              <h1 className="mt-3 text-2xl font-bold leading-tight text-navy sm:text-3xl">
                {t("stockGo.notFoundTitle")}
              </h1>
              <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-slate-600 sm:text-base">
                {t("stockGo.notFoundDesc")}
              </p>
            </>
          )}
          <p className="mt-8">
            <Link href="/creator-studio" className="text-sm font-semibold text-cyan hover:underline">
              {t("stockGo.back")}
            </Link>
          </p>
        </div>

        {/* 300x250 (2026-12-12): fills in Bangladesh where the 728x90 does not. */}
        <StudioAdRectangle className="mt-10" />
        <StudioAdNative className="mt-10" />
      </div>
    </div>
  );
}
