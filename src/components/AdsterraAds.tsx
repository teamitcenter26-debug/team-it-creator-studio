"use client";

import { useEffect, useRef, useState } from "react";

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
 */

const NATIVE_SCRIPT_SRC =
  "https://bauval.org/21/5ebf11d04358d9da60423b21eb5ede30";
const NATIVE_CONTAINER_ID = "container-5ebf11d04358d9da60423b21eb5ede30";

const BANNER_SCRIPT_SRC =
  "https://bauval.org/22/975d28ab23fb2c74c2841be0fd018b97";
const BANNER_OPTIONS = {
  key: "975d28ab23fb2c74c2841be0fd018b97",
  format: "iframe",
  height: 90,
  width: 728,
  params: {},
} as const;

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

/**
 * Banner 728x90 — `atOptions` must be set on window before the banner
 * script loads; the script then renders its iframe next to itself
 * inside the fixed 728x90 stage. On screens narrower than 728px the
 * stage is scaled down proportionally (and the wrapper height shrinks
 * with it), so the banner never causes horizontal scrolling.
 */
export function AdsterraBanner728({ className = "" }: { className?: string }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);

  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const update = () => {
      const width = wrap.clientWidth;
      if (width > 0) setScale(Math.min(1, width / BANNER_OPTIONS.width));
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(wrap);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    // Order matters: atOptions first, banner script second.
    (window as unknown as { atOptions: typeof BANNER_OPTIONS }).atOptions =
      BANNER_OPTIONS;
    injectScriptOnce(stage, BANNER_SCRIPT_SRC, { "data-cfasync": "false" });
  }, []);

  return (
    <div
      ref={wrapRef}
      aria-label="Advertisement"
      className={`relative mx-auto w-full max-w-[728px] overflow-hidden ${className}`}
      style={{ height: BANNER_OPTIONS.height * scale }}
    >
      <div
        ref={stageRef}
        className="absolute left-1/2 top-0"
        style={{
          width: BANNER_OPTIONS.width,
          height: BANNER_OPTIONS.height,
          transform: `translateX(-50%) scale(${scale})`,
          transformOrigin: "top center",
        }}
      />
    </div>
  );
}
