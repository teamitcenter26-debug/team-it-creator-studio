"use client";

import { useEffect, useRef, useState } from "react";
import { useLanguage } from "@/lib/language";

/** Homepage banner — LOGO ANIMATION VIDEO (owner, voice call
 *  2026-12-10 ~10:33): the group-photo slideshow is REPLACED by
 *  the edited Team IT Center logo animation video
 *  (public/team-it-center-logo-animation.mp4 — the 1080p web
 *  version of the 4K-enhanced edit: brighter, more saturated,
 *  denoised, sharpened). The video plays NON-STOP in a loop and
 *  has NO play button and NO controls at all — autoplay, loop,
 *  muted, playsInline, pointer-events none so nobody can pause
 *  it by clicking. It has no audio track, so muted is only a
 *  formality for autoplay. The `photos` prop is kept (page.tsx
 *  still passes the banner photos) but intentionally unused —
 *  voided below — so the photo banner can be restored from this
 *  one file if the owner ever asks.
 *
 *  Entry: the same gentle fade + slide-up as the hero logo
 *  slide-in when the banner scrolls into view.
 *  prefers-reduced-motion: the video does not autoplay — it
 *  stays on its first frame, with no motion at all.
 *
 *  Download protection: right-click save, drag-out and mobile
 *  long-press save are blocked on the video and its container,
 *  and it cannot be selected or dragged. This is a DETERRENT
 *  only: a browser must download a video to display it, so
 *  view-source / devtools can still copy it — downloads cannot
 *  be made impossible.
 *
 *  Admin control (owner, voice call 2026-12-11 ~15:46): the
 *  owner can remove this video and upload a new one from the
 *  Admin panel ("Homepage Video" section). page.tsx reads the
 *  custom video from app_config (src/lib/homepageVideo.ts) and
 *  passes its URL as `videoSrc`; with no custom video set the
 *  bundled default below plays exactly as before. Presentation
 *  is identical either way. */
export default function StudentGroupBanner({
  photos,
  videoSrc = "/team-it-center-logo-animation-720p.mp4",
}: {
  photos: string[];
  videoSrc?: string;
}) {
  const { t } = useLanguage();
  const ref = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [visible, setVisible] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  // The banner is the video now, not the photos (owner order
  // 2026-12-10). The prop stays so page.tsx needs no change.
  void photos;

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          io.disconnect();
        }
      },
      { threshold: 0.15 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Start the loop once the banner has scrolled into view (and
  // only then — no point playing it off-screen). With reduced
  // motion the video stays still on its first frame.
  useEffect(() => {
    if (!visible || reducedMotion) return;
    const v = videoRef.current;
    if (!v) return;
    const p = v.play();
    if (p) p.catch(() => undefined);
  }, [visible, reducedMotion]);

  return (
    <div
      ref={ref}
      className={visible ? "scroll-fade-up" : "opacity-0"}
      onContextMenu={(e) => e.preventDefault()}
      style={{ userSelect: "none", WebkitTouchCallout: "none" }}
    >
      <video
        key={videoSrc}
        ref={videoRef}
        src={videoSrc}
        // Speed fix (2026-12-12): no autoplay download. The
        // poster shows instantly; the (re-encoded 720p, ~0.5 MB)
        // video downloads and plays only when the banner scrolls
        // into view (effect above). Reduced motion: poster only.
        poster={
          videoSrc === "/team-it-center-logo-animation-720p.mp4"
            ? "/team-it-center-logo-animation-poster.webp"
            : undefined
        }
        loop
        muted
        playsInline
        preload="none"
        controls={false}
        disablePictureInPicture
        aria-label={t("home.studentsGroupPhoto")}
        draggable={false}
        onDragStart={(e) => e.preventDefault()}
        onContextMenu={(e) => e.preventDefault()}
        className="h-auto w-full rounded-2xl shadow-md"
        style={{
          userSelect: "none",
          WebkitTouchCallout: "none",
          // No pointer interaction at all: no play button can
          // appear and nobody can pause it by clicking.
          pointerEvents: "none",
        }}
      />
    </div>
  );
}
