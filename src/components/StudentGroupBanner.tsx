"use client";

import { useEffect, useRef, useState } from "react";
import { useLanguage } from "@/lib/language";

/** Homepage group-photo banner SLIDESHOW (owner, voice call
 *  2026-12-09 ~19:30 single photo, animation ~19:31, slideshow
 *  ~19:38): the wide photos of the offline students, shown above
 *  the "আমাদের অফলাইন ছাত্রসমূহ" heading — one after another.
 *  Each photo is fully visible for about 5 seconds, then the next
 *  one fades in over ~1 second (crossfade, opacity only). The
 *  photos are stacked in one grid cell, so the whole photo always
 *  shows at its own aspect ratio — NO crop, NO zoom/scale, no Ken
 *  Burns, nobody cut out. For the smoothest slideshow, upload
 *  photos of the same wide size; mixed aspect ratios still work,
 *  the box just takes the tallest photo's height.
 *
 *  Entry: the same gentle fade + slide-up as the hero logo
 *  slide-in when the banner scrolls into view. Hover pauses the
 *  slideshow; prefers-reduced-motion shows the first photo still,
 *  with no motion at all. With a single photo there is nothing to
 *  crossfade — it just shows, exactly like the old single banner.
 *  The list always has at least one photo: the homepage passes
 *  the uploaded slideshow photos, or the old single override, or
 *  the default file public/team-it-students-group.jpg.
 *
 *  Download protection (owner, voice call 2026-12-09 ~21:21):
 *  these photos must not be easy to download from the website —
 *  right-click save, drag-out and mobile long-press save are
 *  blocked on the banner images and their containers, and the
 *  images cannot be selected or dragged. This is a DETERRENT
 *  only: a browser must download an image to display it, so
 *  view-source / devtools can still copy it — downloads cannot
 *  be made impossible. Admin panel untouched (owner still
 *  manages photos there); no watermark, no look change. */
export default function StudentGroupBanner({ photos }: { photos: string[] }) {
  const { t } = useLanguage();
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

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

  // Crossfade timer: advance every 5 seconds (1 second of that is
  // the opacity fade). Runs only once the banner has scrolled into
  // view, only with more than one photo, and never while hovered
  // or when the user prefers reduced motion.
  useEffect(() => {
    if (!visible || paused || reducedMotion || photos.length <= 1) return;
    const id = window.setInterval(() => {
      setIndex((i) => (i + 1) % photos.length);
    }, 5000);
    return () => window.clearInterval(id);
  }, [visible, paused, reducedMotion, photos.length]);

  return (
    <div
      ref={ref}
      className={visible ? "scroll-fade-up" : "opacity-0"}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onContextMenu={(e) => e.preventDefault()}
      style={{ userSelect: "none", WebkitTouchCallout: "none" }}
    >
      <div
        className="grid [&>*]:[grid-area:1/1]"
        onContextMenu={(e) => e.preventDefault()}
        style={{ userSelect: "none", WebkitTouchCallout: "none" }}
      >
        {photos.map((src, i) => (
          <img
            key={i}
            src={src}
            alt={
              photos.length === 1
                ? t("home.studentsGroupPhoto")
                : t("home.studentsBannerPhoto", { n: i + 1 })
            }
            width={1672}
            height={941}
            aria-hidden={i === index ? undefined : true}
            draggable={false}
            onDragStart={(e) => e.preventDefault()}
            onContextMenu={(e) => e.preventDefault()}
            className="h-auto w-full rounded-2xl shadow-md transition-opacity duration-1000"
            style={{
              opacity: i === index ? 1 : 0,
              userSelect: "none",
              WebkitTouchCallout: "none",
              // WebkitUserDrag is a real WebKit property but is not in
              // csstype's Properties, hence the cast.
              WebkitUserDrag: "none",
              pointerEvents: "none",
            } as React.CSSProperties}
          />
        ))}
      </div>
    </div>
  );
}
