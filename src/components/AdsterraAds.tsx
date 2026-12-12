"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useLanguage } from "@/lib/language";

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
 * Keys/URLs below are verbatim from Adsterra — do not alter.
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
 */

const NATIVE_SCRIPT_SRC =
  "https://bauval.org/21/5ebf11d04358d9da60423b21eb5ede30";
const NATIVE_CONTAINER_ID = "container-5ebf11d04358d9da60423b21eb5ede30";

const BANNER_KEY = "975d28ab23fb2c74c2841be0fd018b97";
const BANNER_SCRIPT_SRC = `https://bauval.org/22/${BANNER_KEY}`;
const BANNER_CONTAINER_BASE = `atContainer-${BANNER_KEY}`;
const BANNER_WIDTH = 728;
const BANNER_HEIGHT = 90;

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
export function AdsterraBanner728({
  className = "",
  showLabel = true,
}: {
  className?: string;
  showLabel?: boolean;
}) {
  const { t } = useLanguage();
  const wrapRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [filled, setFilled] = useState(true);
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const containerId = `${BANNER_CONTAINER_BASE}-${uid}`;

  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const update = () => {
      const width = wrap.clientWidth;
      if (width > 0) setScale(Math.min(1, width / BANNER_WIDTH));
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
      key: BANNER_KEY,
      format: "js",
      async: true,
      container: containerId,
      params: {},
    });
    const script = document.createElement("script");
    script.type = "text/javascript";
    script.async = true;
    script.src = BANNER_SCRIPT_SRC;
    script.fetchPriority = "high";
    script.setAttribute("data-cfasync", "false");
    document.getElementsByTagName("head")[0].appendChild(script);
  }, [containerId]);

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

  return (
    <div
      aria-label="Advertisement"
      className={`mx-auto w-full max-w-[728px] ${className}`}
      style={filled ? undefined : { display: "none" }}
    >
      {showLabel ? (
        <p className="mb-1 text-center text-[11px] font-medium uppercase tracking-wider text-slate-400">
          {t("ads.label")}
        </p>
      ) : null}
      <div
        ref={wrapRef}
        className="relative w-full overflow-hidden"
        style={{ height: BANNER_HEIGHT * scale }}
      >
        <div
          className="absolute left-1/2 top-0"
          style={{
            width: BANNER_WIDTH,
            height: BANNER_HEIGHT,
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
