"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useLanguage } from "@/lib/language";
import { usePricingEnabled } from "@/lib/pricingToggle";

/**
 * Adsterra ad units (owner order 2026-12-11: Native Banner +
 * Banner only). First live on the Creator Blog; since 2026-12-12
 * the same two units also run inside Creator Studio panels via
 * src/components/StudioAds.tsx (pricing system OFF, tools free,
 * ads carry the revenue). Still NO ads on institute pages
 * (homepage, admissions, paid classes, certificate) or admin.
 *
 * Units from the owner's Adsterra Publisher account (teamitcenter.com,
 * website ID 6271049):
 *   - Native Banner "NativeBanner_1" (ID 32796474)
 *   - Banner 728x90 "728x90_1" (ID 32796475)
 *   - Banner 300x250 "300x250_1" (ID 32811814, added 2026-12-12:
 *     the 728x90 fills abroad but not in Bangladesh — geo fill —
 *     so this smaller unit carries the Bangladesh placements;
 *     Gambling/Betting + Dating filtered by Adsterra support,
 *     Adult off, same as the other units)
 *   - Banner 160x600 "Banner 160x600_1" (ID 32819354, added
 *     2026-12-12 evening for the Free Design Download sidebar;
 *     Adsterra offers no 300x600 size and no second Native
 *     Banner — support Sam confirmed both the same evening)
 *   - Social Bar "SocialBar_1" (ID 32819373) and Popunder
 *     "Popunder_1" (ID 32819386), added 2026-12-12 evening —
 *     support's recommended most profitable chain is Popunder +
 *     Social Bar + Native Banner. These two run ONLY on Free
 *     Design Download pages (owner scope 2026-12-12: expand ads
 *     in the design panel; Creator Studio ads unchanged).
 * Keys/URLs below are verbatim from Adsterra — do not alter.
 * (2026-12-12 evening: the 300x250 key in code did not match
 * the dashboard GET CODE — corrected to the dashboard key
 * 6b30ef8f…; the old key explains the unit's near-zero fill.)
 *
 * Banner code (owner, 2026-12-12): the original IFRAME SYNC code
 * rendered blank after the Gambling/Betting + Dating filters were
 * applied, so Adsterra support (Marcus) enabled the JS ASYNC
 * version of the SAME unit and asked us to insert it instead.
 * The async loader reads a queue (window.atAsyncOptions): every
 * placement pushes one entry naming its container div, so several
 * banner placements can share the page (blog top + in-article).
 * Each placement's container id is Adsterra's id plus a unique
 * suffix so ids never clash. If a placement gets no fill, its
 * block collapses instead of leaving a blank gap (see the fill
 * watcher below).
 *
 * PRICING GATE (owner, voice call 2026-12-12 ~16:16, confirmed
 * "হ্যাঁ ঠিক তাই"): one switch controls both — pricing OFF =
 * tools free + ads show; pricing ON = everything paid + NO ads
 * anywhere. Every unit below therefore renders only while the
 * pricing system is confirmed OFF (usePricingEnabled() ===
 * false); while the first toggle read is in flight, and whenever
 * pricing is ON, the components render nothing at all — no ad
 * script is injected, no container, no gap. This is the single
 * choke point for every placement: Creator Blog (top, in-article,
 * mid-list, after-content), the Studio entry-ad overlay, and
 * the /stock-market/go interstitial all render through these
 * components (directly or via StudioAds.tsx).
 */

const NATIVE_SCRIPT_SRC =
  "https://bauval.org/21/5ebf11d04358d9da60423b21eb5ede30";
const NATIVE_CONTAINER_ID = "container-5ebf11d04358d9da60423b21eb5ede30";

const BANNER_KEY = "975d28ab23fb2c74c2841be0fd018b97";
const BANNER_SCRIPT_SRC = `https://bauval.org/22/${BANNER_KEY}`;
const BANNER_CONTAINER_BASE = `atContainer-${BANNER_KEY}`;
const BANNER_WIDTH = 728;
const BANNER_HEIGHT = 90;

const RECTANGLE_KEY = "6b30ef8f3cc5a9f3a0a6d2b53b8aee0a";
const RECTANGLE_SCRIPT_SRC = `https://bauval.org/22/${RECTANGLE_KEY}`;
const RECTANGLE_CONTAINER_BASE = `atContainer-${RECTANGLE_KEY}`;
const RECTANGLE_WIDTH = 300;
const RECTANGLE_HEIGHT = 250;

const SKYSCRAPER_KEY = "34922a1c20c01910ae373652e21c9f96";
const SKYSCRAPER_SCRIPT_SRC = `https://bauval.org/22/${SKYSCRAPER_KEY}`;
const SKYSCRAPER_CONTAINER_BASE = `atContainer-${SKYSCRAPER_KEY}`;
const SKYSCRAPER_WIDTH = 160;
const SKYSCRAPER_HEIGHT = 600;

const SOCIAL_BAR_SCRIPT_SRC =
  "https://bauval.org/14/acee0fd3ee3b03b6569235bd55b23d23";
const POPUNDER_SCRIPT_SRC =
  "https://abscloud.org/1/2449a38d2a235a01e65deedacfd5d7d3";

/**
 * Inject a script into `host` exactly once. The dataset flag lives on
 * the DOM node itself, so React strict-mode double-mounting (same node
 * reused) and re-renders never add a second copy.
 */
function injectScriptOnce(
  host: HTMLElement,
  src: string,
  attrs: Record<string, string> = {},
): boolean {
  if (host.dataset.adsterraLoaded === src) return false;
  if (host.querySelector(`script[src="${src}"]`)) {
    host.dataset.adsterraLoaded = src;
    return false;
  }
  host.dataset.adsterraLoaded = src;
  const script = document.createElement("script");
  script.src = src;
  for (const [name, value] of Object.entries(attrs)) {
    script.setAttribute(name, value);
  }
  host.appendChild(script);
  return true;
}

/**
 * Native Banner — the script fills the container div (exact Adsterra
 * id) that is rendered alongside it. Full width of the blog column.
 * The native container id is a singleton, so this unit still appears
 * at most ONCE per page.
 */
export function AdsterraNativeBanner({ className = "" }: { className?: string }) {
  const pricingEnabled = usePricingEnabled();
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    // Container div is already in the DOM (rendered below) before the
    // script loads, as Adsterra's code expects.
    injectScriptOnce(host, NATIVE_SCRIPT_SRC, {
      async: "",
      fetchpriority: "high",
      "data-cfasync": "false",
    });
  }, []);

  // Pricing gate: ads exist only in the free model (pricing OFF).
  if (pricingEnabled !== false) return null;

  return (
    <div
      ref={hostRef}
      aria-label="Advertisement"
      className={`mx-auto w-full max-w-full overflow-hidden ${className}`}
    >
      <div id={NATIVE_CONTAINER_ID} />
    </div>
  );
}

type AtAsyncOption = {
  key: string;
  format: string;
  async: boolean;
  container: string;
  params: Record<string, never>;
};

/**
 * Banner 728x90, JS ASYNC code from Adsterra support (2026-12-12),
 * adapted for React: the container div renders where the banner
 * sits; on mount we push this placement onto window.atAsyncOptions
 * and append the loader script to <head> exactly as Adsterra's
 * snippet does. Each mount appends its own loader copy — the
 * loader processes the queue on load, so placements added by
 * client-side navigation still fill — while the dataset flag on
 * the container node stops strict-mode double effects from
 * queueing the same placement twice.
 *
 * Container ids: Adsterra's snippet uses one fixed id
 * (atContainer-<key>), which clashes when a page carries several
 * banner placements (blog top + in-article). Each placement here
 * gets that id plus a React useId suffix — unique per placement,
 * identical on server and client (no hydration mismatch), and the
 * queue entry names it exactly, which is all the loader needs.
 *
 * On screens narrower than 728px the fixed 728x90 stage is scaled
 * down proportionally (wrapper height shrinks with it), so the
 * banner never causes horizontal scrolling. If no ad fills the
 * container within a few seconds the whole block (label included)
 * collapses; if an ad arrives later it reappears.
 */
function AdsterraAsyncBanner({
  adKey,
  scriptSrc,
  containerBase,
  width,
  height,
  className = "",
  showLabel = true,
}: {
  adKey: string;
  scriptSrc: string;
  containerBase: string;
  width: number;
  height: number;
  className?: string;
  showLabel?: boolean;
}) {
  const { t } = useLanguage();
  const pricingEnabled = usePricingEnabled();
  const wrapRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [filled, setFilled] = useState(true);
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const containerId = `${containerBase}-${uid}`;

  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const update = () => {
      const wrapWidth = wrap.clientWidth;
      if (wrapWidth > 0) setScale(Math.min(1, wrapWidth / width));
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(wrap);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    if (container.dataset.adsterraQueued === containerId) return;
    container.dataset.adsterraQueued = containerId;

    const w = window as unknown as { atAsyncOptions?: AtAsyncOption[] };
    if (typeof w.atAsyncOptions !== "object" || !Array.isArray(w.atAsyncOptions)) {
      w.atAsyncOptions = [];
    }
    w.atAsyncOptions.push({
      key: adKey,
      format: "js",
      async: true,
      container: containerId,
      params: {},
    });
    const script = document.createElement("script");
    script.type = "text/javascript";
    script.async = true;
    script.src = scriptSrc;
    script.fetchPriority = "high";
    script.setAttribute("data-cfasync", "false");
    document.getElementsByTagName("head")[0].appendChild(script);
  }, [containerId, adKey, scriptSrc]);

  // Collapse the block if the placement gets no fill, so a blank
  // slot never leaves an empty gap (or an orphan "Advertisement"
  // label) in the page. Reappears if an ad arrives late.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const check = () => {
      const hasAd = container.childElementCount > 0;
      setFilled(hasAd);
      return hasAd;
    };
    const observer = new MutationObserver(() => {
      if (check() && timer) clearTimeout(timer);
    });
    observer.observe(container, { childList: true, subtree: true });
    timer = setTimeout(check, 6000);
    const stop = setTimeout(() => observer.disconnect(), 60000);
    return () => {
      observer.disconnect();
      clearTimeout(timer);
      clearTimeout(stop);
    };
  }, []);

  // Pricing gate: ads exist only in the free model (pricing OFF).
  // While gated off nothing renders, so the effects above see no
  // container and never queue or load an ad.
  if (pricingEnabled !== false) return null;

  return (
    <div
      aria-label="Advertisement"
      className={`mx-auto w-full ${className}`}
      style={filled ? { maxWidth: width } : { display: "none", maxWidth: width }}
    >
      {showLabel ? (
        <p className="mb-1 text-center text-[11px] font-medium uppercase tracking-wider text-slate-400">
          {t("ads.label")}
        </p>
      ) : null}
      <div
        ref={wrapRef}
        className="relative w-full overflow-hidden"
        style={{ height: height * scale }}
      >
        <div
          className="absolute left-1/2 top-0"
          style={{
            width,
            height,
            transform: `translateX(-50%) scale(${scale})`,
            transformOrigin: "top center",
          }}
        >
          <div id={containerId} ref={containerRef} />
        </div>
      </div>
    </div>
  );
}

/** Banner 728x90 (JS ASYNC) — the wide leaderboard placement. */
export function AdsterraBanner728({
  className = "",
  showLabel = true,
}: {
  className?: string;
  showLabel?: boolean;
}) {
  return (
    <AdsterraAsyncBanner
      adKey={BANNER_KEY}
      scriptSrc={BANNER_SCRIPT_SRC}
      containerBase={BANNER_CONTAINER_BASE}
      width={BANNER_WIDTH}
      height={BANNER_HEIGHT}
      className={className}
      showLabel={showLabel}
    />
  );
}

/**
 * Banner 300x250 (JS ASYNC, unit 300x250_1 ID 32811814) — added
 * 2026-12-12 because the 728x90 gets no fill in Bangladesh (it
 * fills from abroad; Adsterra support Sam confirmed with a
 * screenshot from his location). Same JS async queue, same
 * unique-container + collapse-if-unfilled behaviour, centred at
 * max 300px wide. At most ONE placement per page for now
 * (multi-instance fill unproven for this unit).
 */
export function AdsterraBanner300({
  className = "",
  showLabel = true,
}: {
  className?: string;
  showLabel?: boolean;
}) {
  return (
    <AdsterraAsyncBanner
      adKey={RECTANGLE_KEY}
      scriptSrc={RECTANGLE_SCRIPT_SRC}
      containerBase={RECTANGLE_CONTAINER_BASE}
      width={RECTANGLE_WIDTH}
      height={RECTANGLE_HEIGHT}
      className={className}
      showLabel={showLabel}
    />
  );
}

/**
 * Banner 160x600 (unit Banner 160x600_1, ID 32819354) — the tall
 * sidebar placement for Free Design Download detail pages
 * (Adsterra offers no 300x600; support Sam, 2026-12-12). Same
 * async queue + unique container + collapse-if-unfilled as the
 * other banners. One placement per page.
 */
export function AdsterraBanner160x600({
  className = "",
  showLabel = true,
}: {
  className?: string;
  showLabel?: boolean;
}) {
  return (
    <AdsterraAsyncBanner
      adKey={SKYSCRAPER_KEY}
      scriptSrc={SKYSCRAPER_SCRIPT_SRC}
      containerBase={SKYSCRAPER_CONTAINER_BASE}
      width={SKYSCRAPER_WIDTH}
      height={SKYSCRAPER_HEIGHT}
      className={className}
      showLabel={showLabel}
    />
  );
}

/**
 * Social Bar + Popunder scripts for Free Design Download pages
 * ONLY (owner scope, voice call 2026-12-12 ~20:25–20:26: more
 * ads inside the Free Design Download panel; Creator Studio ads
 * stay exactly as they are, institute pages stay ad-free).
 * Support's recommended most profitable chain is Popunder +
 * Social Bar + Native Banner. Both scripts load once per page
 * view, only while pricing is OFF (same pricing gate as every
 * other unit). Betting/Gambling + Dating are disabled for these
 * units at Adsterra account level; Adult ads are OFF.
 */
export function AdsterraDesignPageScripts() {
  const pricingEnabled = usePricingEnabled();

  useEffect(() => {
    if (pricingEnabled !== false) return;
    const body = document.body;
    for (const src of [SOCIAL_BAR_SCRIPT_SRC, POPUNDER_SCRIPT_SRC]) {
      if (body.querySelector(`script[src="${src}"]`)) continue;
      const script = document.createElement("script");
      script.src = src;
      script.setAttribute("data-cfasync", "false");
      body.appendChild(script);
    }
  }, [pricingEnabled]);

  return null;
}
