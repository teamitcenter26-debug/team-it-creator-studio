"use client";

import { useEffect, useId, useReducer, useRef, useState } from "react";
import Link from "next/link";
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
 * 6b30ef8f…; the old key explains the unit's near-zero fill.
 * 2026-12-13: dashboard GET CODE for 300x250_1 (ID 32811814)
 * shows key 52ced549… — code updated to match; Native, 728x90
 * and 160x600 keys re-verified against the dashboard same day.)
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
/** Singleton container id of the Native unit. Exported so the
 *  download gate can resolve the live container element for
 *  its step-1 paint detection (the container stays in its
 *  page slot; see the gate arbitration note below). */
export const NATIVE_CONTAINER_ID = "container-5ebf11d04358d9da60423b21eb5ede30";

const BANNER_KEY = "975d28ab23fb2c74c2841be0fd018b97";
const BANNER_SCRIPT_SRC = `https://bauval.org/22/${BANNER_KEY}`;
const BANNER_CONTAINER_BASE = `atContainer-${BANNER_KEY}`;
const BANNER_WIDTH = 728;
const BANNER_HEIGHT = 90;

const RECTANGLE_KEY = "52ced549de66a6216cac588ca2b9fe93";
const RECTANGLE_SCRIPT_SRC = `https://bauval.org/22/${RECTANGLE_KEY}`;
const RECTANGLE_CONTAINER_BASE = `atContainer-${RECTANGLE_KEY}`;
const RECTANGLE_WIDTH = 300;
const RECTANGLE_HEIGHT = 250;

const SKYSCRAPER_KEY = "34922a1c20c01910ae373652e21c9f96";
const SKYSCRAPER_SCRIPT_SRC = `https://bauval.org/22/${SKYSCRAPER_KEY}`;
const SKYSCRAPER_CONTAINER_BASE = `atContainer-${SKYSCRAPER_KEY}`;
const SKYSCRAPER_WIDTH = 160;
const SKYSCRAPER_HEIGHT = 600;

  "https://bauval.org/14/acee0fd3ee3b03b6569235bd55b23d23";
  "https://abscloud.org/1/2449a38d2a235a01e65deedacfd5d7d3";

/**
 * House promo shown in an ad slot when the network sends no ad
 * (owner, 2026-12-13: every empty ad space must be filled — the
 * blog space was freed for ads). It promotes our own free design
 * library, so the space always carries something useful; the
 * moment a real ad fills, the ad replaces it. Not labeled as an
 * advertisement: it is our own content, presented as a promo card.
 */
function HousePromo({
  tall = false,
  variant = "library",
}: {
  tall?: boolean;
  variant?: "library" | "newest";
}) {
  const { t } = useLanguage();
  const newest = variant === "newest";
  return (
    <Link
      href="/free-design-downloads"
      className={`block w-full overflow-hidden rounded-xl text-white shadow-sm transition hover:brightness-110 ${
        newest
          ? "bg-gradient-to-br from-[#1e1b4b] via-[#4338ca] to-[#0891b2]"
          : "bg-gradient-to-br from-[#0a1f44] via-[#0b3d91] to-[#00a8e8]"
      } ${tall ? "px-4 py-6 text-center" : "px-5 py-4"}`}
    >
      <span className="block text-[11px] font-bold uppercase tracking-[0.18em] text-cyan-200">
        Team IT Center
      </span>
      <span className="mt-1 block text-lg font-extrabold leading-snug">
        {newest ? t("blog.newestDesignsTitle") : t("blog.freeDownloadsTitle")}
      </span>
      <span className="mt-1 block text-sm leading-relaxed text-blue-100">
        {newest ? t("blog.newestDesignsDesc") : t("blog.freeDownloadsDesc")}
      </span>
      <span className="mt-3 inline-block rounded-full bg-white px-4 py-1.5 text-sm font-bold text-[#0b3d91]">
        {t("blog.viewAllDesigns")} →
      </span>
    </Link>
  );
}

/**
 * Slot visibility (owner, 2026-12-13: real ads were not showing).
 * The ad stage is NEVER hidden with display:none, visibility or
 * height:0 — a hidden slot can stop the network from serving
 * into it at all. Instead the house promo sits in the slot from
 * the first paint (so the space is never blank) and the ad stage
 * renders over it at full size with opacity 0; the moment a real
 * creative is detected the promo unmounts and the ad becomes
 * visible. Watchers run 90s, so late fills still swap in.
 */

/**
 * Does this ad container hold a REAL creative? Adsterra's loader
 * inserts reserved shells (empty iframes/divs with height) even
 * when nothing fills, so mere element presence or height is not
 * proof of an ad (blank boxes seen live 2026-12-13). A real fill
 * shows a loaded image, a video with data, or an iframe pointing
 * at an actual ad document.
 */
export function hasRealCreative(root: HTMLElement, sinceMs = 0): boolean {
  // v5 (2026-12-14): evidence bar raised after v3/v4 still read
  // blank slots as filled live. Only three things count now, all
  // requiring media that actually loaded from the ad network:
  //  (1) a banner-sized rendered <img> whose src is cross-origin,
  //  (2) a <video> with data rendered at banner size,
  //  (3) a sizable cross-origin image/video resource load.
  // Shell artefacts — srcdoc markup, bare links, tracking pixels,
  // the iframe's own document, the site's own images — never count.
  const siteOrigin = window.location.origin;
  const isCrossOrigin = (url: string): boolean => {
    try {
      return new URL(url, window.location.href).origin !== siteOrigin;
    } catch {
      return false;
    }
  };
  // Round-2 sticky-bar fix (2026-12-15): judge size by the
  // RENDERED box (getBoundingClientRect), never offsetWidth/
  // offsetHeight. offset* ignore CSS transforms, and every
  // banner stage here is transform-scaled to its wrapper — a
  // stage squeezed by a mis-measured wrapper still reported
  // 728x90 via offset*, so the sticky bar declared itself
  // filled and showed its chrome around a ~15px-wide white
  // strip with no readable creative (signed-out click-test
  // 2026-12-15 21:52–21:57). The rect is what the visitor
  // actually sees.
  const renderedSize = (el: HTMLElement): { width: number; height: number } => {
    const rect = el.getBoundingClientRect();
    return { width: rect.width, height: rect.height };
  };
  const imgCounts = (img: HTMLImageElement): boolean => {
    const size = renderedSize(img);
    return (
      img.complete &&
      img.naturalWidth >= 100 &&
      img.naturalHeight >= 30 &&
      size.width >= 100 &&
      size.height >= 30 &&
      isCrossOrigin(img.currentSrc || img.src)
    );
  };
  const videoCounts = (video: HTMLVideoElement): boolean => {
    const size = renderedSize(video);
    return video.readyState > 0 && size.width >= 100 && size.height >= 30;
  };

  for (const img of Array.from(root.querySelectorAll("img"))) {
    if (imgCounts(img)) return true;
  }
  for (const video of Array.from(root.querySelectorAll("video"))) {
    if (videoCounts(video)) return true;
  }
  // v7 (2026-12-14): Native tiles can fill with text and small
  // thumbs that miss the banner-media bar (seen live: tile titles
  // in the markup, slot stayed collapsed/invisible). A rendered
  // tile — a sizable visible box carrying real text and a link —
  // counts. Loader shells are zero-height or textless, so they
  // still fail this bar.
  for (const el of Array.from(root.querySelectorAll("a, div"))) {
    const box = el as HTMLElement;
    const size = renderedSize(box);
    if (size.width < 120 || size.height < 40) continue;
    const text = (box.textContent || "").trim();
    if (text.length < 15) continue;
    if (box.tagName === "A" || box.querySelector("a")) return true;
  }
  const iframes = root.querySelectorAll("iframe");
  const frameSrcs: string[] = [];
  // Scoped resource evidence, gathered once: a resource entry
  // for one of THIS container's own iframe documents, of real
  // size, loaded since mount. Other slots' creatives, scripts
  // and tracking pixels never count.
  const frameHasSizedResource = (src: string): boolean => {
    try {
      const resources = performance.getEntriesByType(
        "resource",
      ) as PerformanceResourceTiming[];
      return resources.some(
        (entry) =>
          entry.startTime >= sinceMs &&
          entry.decodedBodySize >= 1000 &&
          (entry.name === src || entry.name.startsWith(src.split("?")[0])),
      );
    } catch {
      return false;
    }
  };
  for (const frame of Array.from(iframes)) {
    // Rendered size bar (round-2): the frame must be visibly
    // banner-sized on screen — a transform-squeezed or
    // collapsed frame never counts, however big offset* says
    // its layout box is.
    const size = renderedSize(frame);
    if (size.height < 40 || size.width < 120) continue;
    if (frame.src) frameSrcs.push(frame.src);
    // Scoped iframe evidence (2026-12-15 click-test fix,
    // tightened round-2): a cross-origin ad iframe inside THIS
    // container that has actually loaded its document AND
    // whose document arrived with real bytes. A bare load
    // event also fires for blank/no-fill documents, which is
    // how the sticky bar could open around an empty white
    // frame; load alone is no longer enough.
    if (
      frame.src &&
      frame.dataset.adsterraFrameLoaded === frame.src &&
      isCrossOrigin(frame.src) &&
      frameHasSizedResource(frame.src)
    )
      return true;
    // Readable frame (same-origin/srcdoc): apply the same media
    // bar inside its document.
    try {
      const doc = frame.contentDocument;
      if (doc && doc.body) {
        for (const img of Array.from(doc.querySelectorAll("img"))) {
          if (imgCounts(img)) return true;
        }
        for (const video of Array.from(doc.querySelectorAll("video"))) {
          if (videoCounts(video)) return true;
        }
      }
    } catch {
      // Cross-origin frame — judged by scoped evidence below.
    }
  }
  if (frameSrcs.length === 0) return false;
  // Fallback scoped resource evidence (frame loaded before its
  // watcher was armed): a sized resource entry for one of this
  // container's own visibly banner-sized frames still counts.
  return frameSrcs.some((src) => frameHasSizedResource(src));
}

/**
 * Is a real creative not just present but actually PAINTED on
 * screen? (2026-12-15 round-2 fix.) Every ad stage here keeps
 * its creative at opacity 0 until its own fill watcher flips
 * it visible, and that watcher can lag the resource-load
 * evidence hasRealCreative sees — so a consumer polling
 * hasRealCreative alone (the download gate) declared "filled"
 * while the stage was still invisible, leaving a blank white
 * box with no loading placeholder for a few seconds (seen
 * live on gate step 3). Painted = hasRealCreative AND a
 * banner-sized creative element whose whole ancestor chain
 * up to `root` is visibly rendered (no opacity 0, no
 * display:none, no visibility:hidden). Callers should still
 * wait one painted frame (double requestAnimationFrame)
 * after this first turns true before treating the step as
 * shown.
 */
export function hasPaintedCreative(root: HTMLElement, sinceMs = 0): boolean {
  if (!hasRealCreative(root, sinceMs)) return false;
  const chainVisible = (el: HTMLElement): boolean => {
    let node: HTMLElement | null = el;
    while (node && node !== root.parentElement) {
      const style = window.getComputedStyle(node);
      if (style.opacity === "0" || style.display === "none" || style.visibility === "hidden") {
        return false;
      }
      if (node === root) break;
      node = node.parentElement;
    }
    return true;
  };
  const candidates: HTMLElement[] = [
    ...Array.from(root.querySelectorAll("img")),
    ...Array.from(root.querySelectorAll("video")),
    ...Array.from(root.querySelectorAll("iframe")),
    ...Array.from(root.querySelectorAll("a")),
  ] as HTMLElement[];
  for (const el of candidates) {
    // Rendered (post-transform) size, matching hasRealCreative:
    // a transform-squeezed stage is not painted at banner size
    // even when its layout box is 728x90.
    const rect = el.getBoundingClientRect();
    if (rect.width < 100 || rect.height < 30) continue;
    if (el.tagName === "IMG") {
      const img = el as HTMLImageElement;
      if (!img.complete || img.naturalWidth < 100) continue;
    }
    if (el.tagName === "VIDEO") {
      if ((el as HTMLVideoElement).readyState === 0) continue;
    }
    if (chainVisible(el)) return true;
  }
  return false;
}

/**
 * Attach one-time load listeners to ad iframes inside `root` so
 * hasRealCreative can tell a loaded cross-origin ad document
 * from an unloaded shell. Safe to call on every mutation: each
 * frame is armed once, and the load handler stamps the frame's
 * current src before re-running the fill check.
 */
function armIframeLoadWatchers(root: HTMLElement, onLoad: () => void) {
  for (const frame of Array.from(root.querySelectorAll("iframe"))) {
    if (frame.dataset.adsterraFrameArmed === "1") continue;
    frame.dataset.adsterraFrameArmed = "1";
    frame.addEventListener("load", () => {
      frame.dataset.adsterraFrameLoaded = frame.src;
      onLoad();
    });
  }
}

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
 * Download-gate Native arbitration (2026-12-15 click-test fix;
 * gate step-1 mechanism replaced 2026-12-19, fix v2): the
 * Native container id is a singleton, and Adsterra's invoke
 * script processes the container it finds at first execution —
 * a second container mounted later (the gate's own step-1
 * Native) never received tiles, so the gate does not mount its
 * own Native while a page slot exists. The 2026-12-15 fix
 * portaled the PAGE slot's container node into the gate stage.
 * That preserved node identity but still failed live: moving
 * an iframe in the DOM destroys its script-written document,
 * Adsterra's one-shot invoke script never refills it, and the
 * moved container stayed invisible (opacity 0, no creative in
 * the DOM at all) for the whole 12s step. The container node
 * therefore NEVER moves now. While the gate shows step 1, the
 * page slot repositions its container's wrapper over the gate
 * stage with position:fixed, measured from the stage element
 * the gate registers via setNativeGateTarget; closing the gate
 * or advancing past step 1 clears the styles and the creative
 * is back in its page slot untouched. Fixed positioning is
 * safe on the design detail page: no ancestor of the Native
 * slot creates a containing block (no transform/filter/
 * perspective/will-change/contain — verified 2026-12-19), so
 * the wrapper resolves against the viewport and escapes the
 * host's overflow clipping. Pages with no page-level Native
 * fall back to a gate-owned instance (inGate), which is then
 * the first and only Native mount.
 */
let designGateOpen = false;
let nativeGateTarget: HTMLElement | null = null;
let nativePageInstances = 0;
/** Last measured height (px) of the Native container's
 *  creative, emitted by the slot so the gate can size its
 *  step-1 stage to the creative it is showing. */
let nativeGateHeight = 0;
const GATE_EVENT = "design-download-gate";
function emitGateState() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(GATE_EVENT));
  }
}
export function setDesignGateOpen(open: boolean) {
  designGateOpen = open;
  if (!open) nativeGateTarget = null;
  emitGateState();
}
/** The gate registers its step-1 stage element here while
 *  step 1 is showing; the page Native measures the stage
 *  rect from it and repositions its container over the
 *  stage. Null returns the container to its page slot. */
export function setNativeGateTarget(el: HTMLElement | null) {
  nativeGateTarget = el;
  emitGateState();
}
function useNativeGateState(): {
  gateOpen: boolean;
  target: HTMLElement | null;
  pageInstances: number;
} {
  const [, force] = useReducer((x: number) => x + 1, 0);
  useEffect(() => {
    const on = () => force();
    window.addEventListener(GATE_EVENT, on);
    return () => window.removeEventListener(GATE_EVENT, on);
  }, []);
  return {
    gateOpen: designGateOpen,
    target: nativeGateTarget,
    pageInstances: nativePageInstances,
  };
}
/** True while a page-level Native slot is mounted, so the
 *  gate can show its container instead of mounting its own. */
export function useNativePageInstance(): boolean {
  return useNativeGateState().pageInstances > 0;
}
/** Measured height (px) of the Native creative, for sizing
 *  the gate's step-1 stage. 0 until a creative is measured. */
export function useNativeGateHeight(): number {
  const [, force] = useReducer((x: number) => x + 1, 0);
  useEffect(() => {
    const on = () => force();
    window.addEventListener(GATE_EVENT, on);
    return () => window.removeEventListener(GATE_EVENT, on);
  }, []);
  return nativeGateHeight;
}

/**
 * Native Banner — the script fills the container div (exact Adsterra
 * id) that is rendered alongside it. Full width of the blog column.
 * The native container id is a singleton, so this unit still appears
 * at most ONCE per page.
 */
export function AdsterraNativeBanner({
  className = "",
  promo = true,
  inGate = false,
}: {
  className?: string;
  promo?: boolean;
  inGate?: boolean;
}) {
  const pricingEnabled = usePricingEnabled();
  const { gateOpen, target } = useNativeGateState();
  const hostRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const mountedAtRef = useRef(0);
  const [filled, setFilled] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [stageRect, setStageRect] = useState<{
    left: number;
    top: number;
    width: number;
  } | null>(null);
  // While the download gate shows step 1, this page slot's
  // container wrapper is repositioned over the gate stage
  // with position:fixed (see arbitration note above); the
  // node itself never moves, and the host stays behind the
  // modal, collapsed.
  const repositioned = !inGate && gateOpen && target !== null;

  // Register as the page-level Native instance the gate can
  // show (only once pricing is confirmed OFF and the slot
  // actually renders its container).
  useEffect(() => {
    if (inGate || pricingEnabled !== false) return;
    nativePageInstances += 1;
    emitGateState();
    return () => {
      nativePageInstances -= 1;
      emitGateState();
    };
  }, [inGate, pricingEnabled]);

  // Gate step-1 repositioning (fix v2, 2026-12-19): while
  // repositioned, measure the gate stage's viewport rect and
  // pin the wrapper over it with position:fixed. Re-measure
  // on gate-state change (this effect), window resize, any
  // scroll (capture phase catches the dialog's own
  // overflow scroll), stage resizes (the stage grows to the
  // measured creative height, which can shift its top in
  // the centred dialog), plus one rAF after open for the
  // dialog's first layout. Clearing repositioned drops the
  // rect and the wrapper returns to normal flow — a style
  // change only, so the creative survives the return.
  useEffect(() => {
    if (!repositioned || !target) {
      setStageRect(null);
      return;
    }
    const measure = () => {
      const rect = target.getBoundingClientRect();
      setStageRect((prev) =>
        prev &&
        prev.left === rect.left &&
        prev.top === rect.top &&
        prev.width === rect.width
          ? prev
          : { left: rect.left, top: rect.top, width: rect.width },
      );
    };
    measure();
    const raf = requestAnimationFrame(measure);
    const observer = new ResizeObserver(measure);
    observer.observe(target);
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [repositioned, target]);

  // Emit the creative's measured height through the gate
  // channel so the gate can size its step-1 stage to the
  // creative (the wrapper's height is auto, so the stage
  // must reserve the same space or the dialog card would
  // underlap the creative). Re-emit on fill, on gate
  // open/reposition (the wider stage can reflow the tiles
  // to a new height), and on container resizes.
  useEffect(() => {
    if (pricingEnabled !== false) return;
    const container = containerRef.current;
    if (!container) return;
    const emit = () => {
      const height = Math.round(container.getBoundingClientRect().height);
      if (height !== nativeGateHeight) {
        nativeGateHeight = height;
        emitGateState();
      }
    };
    emit();
    const observer = new ResizeObserver(emit);
    observer.observe(container);
    return () => observer.disconnect();
  }, [pricingEnabled, filled, gateOpen, repositioned]);

  // v6 (2026-12-14): effects must wait for the pricing read.
  // usePricingEnabled() starts null and the component renders
  // null until it resolves, so mount-only effects saw a null ref
  // and never re-ran — the collapse watcher never armed and
  // blank slots kept their height live. Depend on pricingEnabled
  // so the effects run once the slot actually renders.
  useEffect(() => {
    if (pricingEnabled !== false) return;
    const host = hostRef.current;
    if (!host) return;
    // Container div is already in the DOM (rendered below) before the
    // script loads, as Adsterra's code expects. The script stays
    // in the host; it finds the container by id inside the
    // wrapper, which never leaves this host.
    injectScriptOnce(host, NATIVE_SCRIPT_SRC, {
      async: "",
      fetchpriority: "high",
      "data-cfasync": "false",
    });
  }, [pricingEnabled]);

  // Stay collapsed until a real creative arrives (owner,
  // 2026-12-13: no blank gaps). A real native fill carries an
  // image/iframe or visible ad text; the loader's empty shell
  // has neither. The watcher observes the CONTAINER node
  // itself — it never moves (gate step 1 only repositions
  // its wrapper with CSS), so fill detection keeps working
  // in the page slot and over the gate stage alike.
  useEffect(() => {
    if (pricingEnabled !== false) return;
    const container = containerRef.current;
    if (!container) return;
    if (!mountedAtRef.current) mountedAtRef.current = performance.now();
    const mountedAt = mountedAtRef.current;
    const check = () => {
      // v4 (2026-12-14): text alone no longer counts — the
      // no-fill native shell can carry placeholder text, which
      // kept the blank native slot open live. A real native fill
      // carries a banner-sized image, which hasRealCreative sees.
      const hasAd = hasRealCreative(container, mountedAt);
      setFilled(hasAd);
      return hasAd;
    };
    check();
    armIframeLoadWatchers(container, check);
    const observer = new MutationObserver(() => {
      armIframeLoadWatchers(container, check);
      check();
    });
    observer.observe(container, { childList: true, subtree: true, attributes: true });
    const timers = [2000, 5000, 10000, 20000].map((ms) => setTimeout(check, ms));
    // 2026-12-15 click-test fix: design pages (promo=false) showed
    // a large blank area while waiting out the old 12s collapse.
    // Collapse unfilled no-promo slots at 6s and reserve less
    // height meanwhile; a late fill still expands the slot.
    // Never collapse while the container is serving the gate
    // (repositioned or gate-owned): the gate step reserves its own
    // stage height and runs its own 12s countdown, and a
    // mid-step collapse would shrink the creative's rendered
    // box below the fill-detection bar.
    const collapseTimer =
      inGate || repositioned
        ? undefined
        : setTimeout(() => {
            if (!check()) setCollapsed(true);
          }, promo ? 25000 : 6000);
    const stop = setTimeout(() => observer.disconnect(), 90000);
    return () => {
      observer.disconnect();
      timers.forEach(clearTimeout);
      if (collapseTimer) clearTimeout(collapseTimer);
      clearTimeout(stop);
    };
  }, [pricingEnabled, promo, inGate, repositioned]);

  // Pricing gate: ads exist only in the free model (pricing OFF).
  if (pricingEnabled !== false) return null;

  const container = (
    <div
      ref={containerRef}
      id={NATIVE_CONTAINER_ID}
      style={
        filled
          ? undefined
          : { position: "absolute", inset: 0, opacity: 0, pointerEvents: "none" }
      }
    />
  );

  return (
    <div
      ref={hostRef}
      aria-label="Advertisement"
      className={`relative mx-auto w-full max-w-full overflow-hidden ${className}`}
      style={
        repositioned
          ? { minHeight: 0, height: 0, marginTop: 0, marginBottom: 0 }
          : filled
            ? undefined
            : { minHeight: collapsed && !promo ? 0 : promo ? 120 : 60, height: collapsed && !promo ? 0 : undefined, marginTop: collapsed && !promo ? 0 : undefined, marginBottom: collapsed && !promo ? 0 : undefined }
      }
    >
      {!filled && promo && !repositioned ? <HousePromo /> : null}
      {/* The wrapper NEVER moves in the DOM (fix v2,
          2026-12-19): while the gate shows step 1 it is
          pinned over the gate stage with position:fixed
          measured from the stage rect, z-index just above
          the dialog (z-[100]). The old portal moved the
          container node, which destroyed the creative's
          script-written iframe documents. Height stays auto
          so the wrapper hugs the creative; the gate sizes
          its stage from the emitted measured height. The
          unfilled container keeps its opacity-0 style, so
          the gate's loading overlay shows through until a
          real creative paints. */}
      <div
        style={
          repositioned && stageRect
            ? {
                position: "fixed",
                left: stageRect.left,
                top: stageRect.top,
                width: stageRect.width,
                zIndex: 101,
              }
            : undefined
        }
      >
        {container}
      </div>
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
  promo = true,
  onFilledChange,
}: {
  adKey: string;
  scriptSrc: string;
  containerBase: string;
  width: number;
  height: number;
  className?: string;
  showLabel?: boolean;
  promo?: boolean;
  onFilledChange?: (filled: boolean) => void;
}) {
  const { t } = useLanguage();
  const pricingEnabled = usePricingEnabled();
  const wrapRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [filled, setFilled] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");

  // Report fill state to a parent that gates its own chrome on
  // a real creative (the bottom anchor bar). Ref-held so the
  // watcher effects below never re-arm on parent re-renders.
  const onFilledRef = useRef(onFilledChange);
  onFilledRef.current = onFilledChange;
  useEffect(() => {
    onFilledRef.current?.(filled);
  }, [filled]);

  const containerId = `${containerBase}-${uid}`;

  useEffect(() => {
    if (pricingEnabled !== false) return;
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
  }, [pricingEnabled, width]);

  useEffect(() => {
    // v6: wait for the pricing read (see Native note) — on first
    // render the component returns null and refs are empty.
    if (pricingEnabled !== false) return;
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
  }, [containerId, adKey, scriptSrc, pricingEnabled]);

  // Stay collapsed until a real creative arrives, so a blank slot
  // never leaves an empty gap (or an orphan "Advertisement"
  // label) in the page. Expands when an ad actually fills.
  useEffect(() => {
    if (pricingEnabled !== false) return;
    const container = containerRef.current;
    if (!container) return;
    const mountedAt = performance.now();
    const check = () => {
      const hasAd = hasRealCreative(container, mountedAt);
      setFilled(hasAd);
      return hasAd;
    };
    armIframeLoadWatchers(container, check);
    const observer = new MutationObserver(() => {
      armIframeLoadWatchers(container, check);
      check();
    });
    observer.observe(container, { childList: true, subtree: true, attributes: true });
    const timers = [2000, 5000, 10000, 20000].map((ms) => setTimeout(check, ms));
    // 2026-12-15 click-test fix: no-promo design slots collapse
    // at 6s instead of 12s so the listing/detail pages do not
    // hold a large blank area while an unfilled slot waits.
    const collapseTimer = setTimeout(() => {
      if (!check()) setCollapsed(true);
    }, promo ? 25000 : 6000);
    const stop = setTimeout(() => observer.disconnect(), 90000);
    return () => {
      observer.disconnect();
      timers.forEach(clearTimeout);
      clearTimeout(collapseTimer);
      clearTimeout(stop);
    };
  }, [pricingEnabled, promo]);

  // Pricing gate: ads exist only in the free model (pricing OFF).
  // While gated off nothing renders, so the effects above see no
  // container and never queue or load an ad.
  if (pricingEnabled !== false) return null;

  return (
    <div
      aria-label="Advertisement"
      className={`mx-auto w-full ${className}`}
      style={{ maxWidth: width, marginTop: collapsed && !promo ? 0 : undefined, marginBottom: collapsed && !promo ? 0 : undefined }}
    >
      {showLabel ? (
        <p
          className={`mb-1 text-center text-[11px] font-medium uppercase tracking-wider text-slate-400 ${filled ? "" : "invisible"}`}
          aria-hidden={!filled}
        >
          {t("ads.label")}
        </p>
      ) : null}
      <div
        ref={wrapRef}
        className="relative w-full overflow-hidden"
        style={{
          height: filled ? height * scale : collapsed && !promo ? 0 : undefined,
          // Reserve the slot's full height while it waits for
          // fill (2026-12-18 speed/CLS fix): the ad stage keeps
          // its full size for serving, and reserving the whole
          // height means a painting ad no longer pushes the
          // page down. Unfilled no-promo slots still collapse
          // at 6s (see the collapse timer above).
          minHeight: filled ? undefined : collapsed && !promo ? 0 : height * scale,
        }}
      >
        {!filled && promo ? <HousePromo variant={width <= 300 ? "newest" : "library"} /> : null}
        <div
          className="absolute left-1/2 top-0"
          style={{
            width,
            height,
            transform: `translateX(-50%) scale(${scale})`,
            transformOrigin: "top center",
            opacity: filled ? 1 : 0,
            pointerEvents: filled ? "auto" : "none",
          }}
        >
          <div
            id={containerId}
            ref={containerRef}
            className="[&_iframe]:mx-auto [&_iframe]:block"
          />
        </div>
      </div>
    </div>
  );
}

/** Banner 728x90 (JS ASYNC) — the wide leaderboard placement. */
export function AdsterraBanner728({
  className = "",
  showLabel = true,
  promo = true,
  onFilledChange,
}: {
  className?: string;
  showLabel?: boolean;
  promo?: boolean;
  onFilledChange?: (filled: boolean) => void;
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
      promo={promo}
      onFilledChange={onFilledChange}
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
  promo = true,
}: {
  className?: string;
  showLabel?: boolean;
  promo?: boolean;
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
      promo={promo}
    />
  );
}

/**
 * Banner 160x600 (unit Banner 160x600_1, ID 32819354) — the tall
 * sidebar placement for Free Design Download detail pages
 * (Adsterra offers no 300x600; support Sam, 2026-12-12).
 *
 * Unlike the 728/300 units, this unit's dashboard GET CODE offers
 * ONLY the iframe code (checked 2026-12-13): a global `atOptions`
 * ({key, format:'iframe', height, width, params}) followed by the
 * /22/<key> script, which renders the iframe at the script's
 * position. Queueing it through atAsyncOptions (the earlier
 * implementation) never produced an impression, so this component
 * follows the dashboard snippet: set atOptions, inject the script
 * into the placement host. One placement per page (atOptions is a
 * single global). Collapses if no iframe arrives.
 */
export function AdsterraBanner160x600({
  className = "",
  showLabel = true,
  promo = true,
}: {
  className?: string;
  showLabel?: boolean;
  promo?: boolean;
}) {
  const { t } = useLanguage();
  const pricingEnabled = usePricingEnabled();
  const hostRef = useRef<HTMLDivElement>(null);
  const [filled, setFilled] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    if (pricingEnabled !== false) return;
    const host = hostRef.current;
    if (!host) return;
    if (host.dataset.adsterraLoaded === SKYSCRAPER_SCRIPT_SRC) return;
    host.dataset.adsterraLoaded = SKYSCRAPER_SCRIPT_SRC;
    const w = window as unknown as {
      atOptions?: {
        key: string;
        format: string;
        height: number;
        width: number;
        params: Record<string, never>;
      };
    };
    w.atOptions = {
      key: SKYSCRAPER_KEY,
      format: "iframe",
      height: SKYSCRAPER_HEIGHT,
      width: SKYSCRAPER_WIDTH,
      params: {},
    };
    const script = document.createElement("script");
    script.type = "text/javascript";
    script.src = SKYSCRAPER_SCRIPT_SRC;
    script.setAttribute("data-cfasync", "false");
    host.appendChild(script);
  }, [pricingEnabled]);

  useEffect(() => {
    if (pricingEnabled !== false) return;
    const host = hostRef.current;
    if (!host) return;
    const mountedAt = performance.now();
    const check = () => {
      const hasAd = hasRealCreative(host, mountedAt);
      setFilled(hasAd);
      return hasAd;
    };
    armIframeLoadWatchers(host, check);
    const observer = new MutationObserver(() => {
      armIframeLoadWatchers(host, check);
      check();
    });
    observer.observe(host, { childList: true, subtree: true, attributes: true });
    const timers = [2000, 5000, 10000, 20000].map((ms) => setTimeout(check, ms));
    const collapseTimer = setTimeout(() => {
      if (!check()) setCollapsed(true);
    }, promo ? 25000 : 6000);
    const stop = setTimeout(() => observer.disconnect(), 90000);
    return () => {
      observer.disconnect();
      timers.forEach(clearTimeout);
      clearTimeout(collapseTimer);
      clearTimeout(stop);
    };
  }, [pricingEnabled, promo]);

  // Pricing gate: ads exist only in the free model (pricing OFF).
  if (pricingEnabled !== false) return null;

  return (
    <div
      aria-label="Advertisement"
      className={`mx-auto w-full ${className}`}
      style={{ maxWidth: SKYSCRAPER_WIDTH, marginTop: collapsed && !promo ? 0 : undefined, marginBottom: collapsed && !promo ? 0 : undefined }}
    >
      {showLabel ? (
        <p
          className={`mb-1 text-center text-[11px] font-medium uppercase tracking-wider text-slate-400 ${filled ? "" : "invisible"}`}
          aria-hidden={!filled}
        >
          {t("ads.label")}
        </p>
      ) : null}
      <div className="relative mx-auto overflow-hidden" style={{ width: SKYSCRAPER_WIDTH, height: filled ? SKYSCRAPER_HEIGHT : collapsed && !promo ? 0 : undefined, minHeight: filled ? undefined : collapsed && !promo ? 0 : SKYSCRAPER_HEIGHT }}>
        {!filled && promo ? (
          <div className="absolute inset-0">
            <HousePromo tall />
          </div>
        ) : null}
        <div
          id={SKYSCRAPER_CONTAINER_BASE}
          ref={hostRef}
          className="relative mx-auto overflow-hidden"
          style={{
            width: SKYSCRAPER_WIDTH,
            height: SKYSCRAPER_HEIGHT,
            opacity: filled ? 1 : 0,
            pointerEvents: filled ? "auto" : "none",
          }}
        />
      </div>
    </div>
  );
}

/**
 * Bottom sticky anchor ad (owner, 2026-12-13: ads in every
 * place, mirroring the reference site's bottom leaderboard).
 * A 728x90 unit fixed to the viewport bottom on Free Design
 * Download pages. The bar stays invisible until a real creative
 * fills (no empty bar, no house promo), and the visitor can
 * close it for the session. Pricing gate applies through the
 * banner component.
 */
/**
 * Social Bar (owner re-approved 2026-12-16 for CPM; unit
 * "SocialBar_1" ID 32819373, code verbatim from Adsterra
 * GET CODE 2026-12-16). Runs on Free Design Download and
 * blog pages only (international ad surfaces). The script
 * renders its own closable bar; inject once per page.
 */
const SOCIAL_BAR_SRC =
  "https://bauval.org/14/acee0fd3ee3b03b6569235bd55b23d23";

export function AdsterraSocialBar() {
  const pricingEnabled = usePricingEnabled();
  const hostRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (pricingEnabled !== false) return;
    const host = hostRef.current;
    if (!host) return;
    injectScriptOnce(host, SOCIAL_BAR_SRC, { "data-cfasync": "false" });
  }, [pricingEnabled]);

  // The Social Bar is a fixed overlay at the viewport bottom;
  // without reserved space it covers the last lines of the
  // page (audit 2026-12-18: it hid design details/license
  // text). While it runs, pad the body bottom so every part
  // of the page can be scrolled clear of the bar.
  useEffect(() => {
    if (pricingEnabled !== false) return;
    const prev = document.body.style.paddingBottom;
    document.body.style.paddingBottom = "104px";
    return () => {
      document.body.style.paddingBottom = prev;
    };
  }, [pricingEnabled]);

  if (pricingEnabled !== false) return null;
  return <div ref={hostRef} aria-hidden="true" className="hidden" />;
}

export function AdsterraBottomAnchor() {
  const pricingEnabled = usePricingEnabled();
  const [filled, setFilled] = useState(false);
  const [shown, setShown] = useState(false);
  const [closed, setClosed] = useState(false);

  // Round-2 (2026-12-15): the chrome appears only after the
  // banner's fill report has held continuously for 700ms.
  // hasRealCreative now demands a visibly banner-sized
  // rendered frame with real bytes behind it, and this sustain
  // window keeps a transient mid-load state from flashing the
  // bar open around a not-yet-painted frame. Losing fill hides
  // the bar immediately.
  useEffect(() => {
    if (!filled) {
      setShown(false);
      return;
    }
    const timer = setTimeout(() => setShown(true), 700);
    return () => clearTimeout(timer);
  }, [filled]);

  if (pricingEnabled !== false || closed) return null;

  return (
    <>
      {/* In-flow spacer (2026-12-15 click-test fix): the fixed
          bar used to cover page content at the bottom of design
          pages (it overlapped the DESIGN DETAILS section). While
          the bar is shown, this spacer reserves the same height
          in the document flow so every part of the page can be
          scrolled clear of the bar. */}
      {shown ? <div aria-hidden="true" className="h-[118px] w-full" /> : null}
      <div
        className="fixed inset-x-0 bottom-0 z-40 flex justify-center"
        style={{
          opacity: shown ? 1 : 0,
          pointerEvents: shown ? "auto" : "none",
          paddingBottom: shown ? "env(safe-area-inset-bottom)" : undefined,
        }}
        aria-hidden={!shown}
      >
        {/* Bar chrome (white background, padding, shadow, close
            button) exists ONLY while a real creative is painted
            at banner size (2026-12-15 click-test fixes, rounds
            1–2). Round 2 root cause: this bar shrink-wrapped to
            its content, and the banner inside measures its
            wrapper to compute the stage scale — inside a
            shrink-to-fit bar the wrapper measured a few pixels,
            so the 728x90 stage was scaled to a ~15px-wide strip
            while offset-based fill checks still reported
            728x90. The bar now carries an explicit width
            (viewport-capped 744px = 728 + padding) at all times,
            so the banner always measures a true banner width;
            fill evidence is rendered-size based (see
            hasRealCreative), and the chrome waits for a
            sustained fill (above). No painted creative means no
            strip, no button, no spacer. */}
        <div
          className={
            shown
              ? "relative w-[min(100vw,744px)] bg-white/95 px-2 pb-1 pt-2 shadow-[0_-4px_18px_rgba(0,0,0,0.12)]"
              : "relative w-[min(100vw,744px)] px-2"
          }
        >
          {shown ? (
            <button
              type="button"
              onClick={() => setClosed(true)}
              aria-label="Close advertisement"
              className="absolute -top-3 right-1 z-10 flex h-6 w-6 items-center justify-center rounded-full bg-navy text-xs font-bold text-white shadow"
            >
              ✕
            </button>
          ) : null}
          <AdsterraBanner728 showLabel={false} promo={false} onFilledChange={setFilled} />
        </div>
      </div>
    </>
  );
}
