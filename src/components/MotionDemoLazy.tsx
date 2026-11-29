"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";

/**
 * Lazy loader for the homepage motion demo: the demo code (and its canvas
 * work) only loads once the box scrolls into view — it sits below the fold.
 * Before that, a still poster frame with the same label is shown.
 */
const MotionDemo = dynamic(() => import("./MotionDemo"), {
  ssr: false,
  loading: () => (
    <div className="relative mt-4 flex aspect-video w-full flex-col items-center justify-center gap-2 overflow-hidden rounded-xl bg-gradient-to-br from-navy via-navy to-indigo text-white shadow-[0_0_60px_rgba(0,173,241,0.25)]">
      <span className="flex h-12 w-12 items-center justify-center rounded-xl border border-cyan/60 bg-navy/60 text-2xl font-bold shadow-[0_0_30px_rgba(0,173,241,0.5)]">T</span>
      <p className="text-xs font-medium text-white/80">Motion demo — made with Video Studio</p>
    </div>
  ),
});

export default function MotionDemoLazy() {
  const ref = useRef<HTMLDivElement | null>(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setInView(true);
          io.disconnect();
        }
      },
      { rootMargin: "200px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={ref}>
      {inView ? (
        <MotionDemo />
      ) : (
        <div className="relative mt-4 flex aspect-video w-full flex-col items-center justify-center gap-2 overflow-hidden rounded-xl bg-gradient-to-br from-navy via-navy to-indigo text-white shadow-[0_0_60px_rgba(0,173,241,0.25)]">
          <span className="flex h-12 w-12 items-center justify-center rounded-xl border border-cyan/60 bg-navy/60 text-2xl font-bold shadow-[0_0_30px_rgba(0,173,241,0.5)]">T</span>
          <p className="text-xs font-medium text-white/80">Motion demo — made with Video Studio</p>
        </div>
      )}
    </div>
  );
}
