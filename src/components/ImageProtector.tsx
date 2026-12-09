"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

/** Pages where images are NOT protected: the admin panel (the owner
 *  must still right-click / save / manage photos there), the
 *  sign-in / sign-up pages, and API routes. Same skip list as
 *  VisitRecorder. Everything else is a public page. */
const SKIP_PREFIXES = ["/admin", "/login", "/signup", "/api"];

/**
 * ImageProtector — mounted once in the root layout, so it guards
 * EVERY photo on the public website (owner, voice call 2026-12-09
 * ~21:21, extended ~21:26 to every uploaded photo: "যতগুলা ছবি
 * আমরা আপলোড দিবো কোনো ছবি"). It does NOT block right-click on
 * the page itself — only on <img> elements: context-menu and
 * drag-start are blocked on images, and images get user-select /
 * touch-callout disabled so the mobile long-press save menu does
 * not appear. A MutationObserver keeps the guard on images added
 * later (sliders, banners, lazy-loaded content). The slider and
 * banner already carry their own guards; this adds the same
 * protection to every other photo on the site.
 *
 * This is a DETERRENT only, and it must be described as one: a
 * browser must download an image to display it, so view-source /
 * devtools / network inspection can still copy a displayed photo.
 * And no website can block screenshots — OS / phone buttons,
 * screen recording, or another phone's camera always work.
 * It renders nothing and can never break a page: all work is
 * inside try/catch, and a failure is simply skipped.
 */
export default function ImageProtector() {
  const pathname = usePathname();

  useEffect(() => {
    try {
      if (!pathname) return;
      if (SKIP_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return;
      if (typeof document === "undefined" || !document.body) return;

      const protectImg = (img: HTMLImageElement) => {
        img.draggable = false;
        img.style.userSelect = "none";
        img.style.setProperty("-webkit-touch-callout", "none");
        img.style.setProperty("-webkit-user-drag", "none");
      };
      const isOnImage = (e: Event) =>
        (e.target as HTMLElement | null)?.closest?.("img") != null;
      const onContextMenu = (e: MouseEvent) => {
        if (isOnImage(e)) e.preventDefault();
      };
      const onDragStart = (e: DragEvent) => {
        if (isOnImage(e)) e.preventDefault();
      };

      document.querySelectorAll("img").forEach((img) => protectImg(img));
      const observer = new MutationObserver((mutations) => {
        for (const m of mutations) {
          m.addedNodes.forEach((node) => {
            if (node instanceof HTMLImageElement) protectImg(node);
            else if (node instanceof HTMLElement) {
              node.querySelectorAll("img").forEach((img) => protectImg(img));
            }
          });
        }
      });
      observer.observe(document.body, { childList: true, subtree: true });
      document.addEventListener("contextmenu", onContextMenu);
      document.addEventListener("dragstart", onDragStart);
      return () => {
        observer.disconnect();
        document.removeEventListener("contextmenu", onContextMenu);
        document.removeEventListener("dragstart", onDragStart);
      };
    } catch {
      // Image protection must never break the page.
    }
  }, [pathname]);

  return null;
}
