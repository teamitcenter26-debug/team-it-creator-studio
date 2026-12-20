"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useLanguage } from "@/lib/language";
import { usePricingEnabled } from "@/lib/pricingToggle";
import { useStudioSectionsAccess } from "@/lib/studioToggle";

type Props = { title: ReactNode; subtitle: ReactNode; primaryHref?: string; primaryLabel?: ReactNode; secondaryHref?: string; secondaryLabel?: ReactNode };

type SlideButton = { label: ReactNode; href: string; primary: boolean };
type Slide = { eyebrow: string; title: ReactNode; subtitle: ReactNode; buttons: SlideButton[]; footnote?: string; label: string; section?: string };

/**
 * Homepage hero slider — Motion Hero style, in OUR brand colours only (navy /
 * cyan / indigo / white). The lightweight canvas (slow glowing orbiting rings
 * + drifting particles) stays as the shared background behind every slide.
 * Slide 1 is exactly the previous hero. Slides 2–7 are six of the eight
 * products, with short lines taken from the site's own product
 * descriptions — no invented claims, no fake stats, no third-party
 * words or badges.
 * Auto-rotates every 6 seconds; pauses on hover and on focus; dots +
 * previous/next arrows; keyboard and touch swipe; with
 * prefers-reduced-motion there is no auto-rotation and the canvas draws one
 * static frame. No new dependencies.
 * Per-section switches (owner, 2026-12-12): slides for hidden
 * Studio sections (and their names in slide 1's footnote) do
 * not show; the signed-in owner still sees them all.
 */
export default function Hero({ title, subtitle, primaryHref = "/pricing", primaryLabel = "See Pricing", secondaryHref = "/features", secondaryLabel = "Explore Features" }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const touchStartX = useRef<number | null>(null);
  const { t } = useLanguage();
  // Pricing OFF (owner, 2026-12-12; access model 2026-12-20):
  // the primary CTA must not send visitors to a hidden pricing
  // page — tools are free with an email sign-in.
  const pricingEnabled = usePricingEnabled();
  // Per-section switches (owner, 2026-12-12 ~13:04; carousel fix
  // 2026-12-12): a hidden section's slide — and its name in the
  // first slide's footnote — must not show here either (live
  // check found "Video Studio" still rotating while hidden).
  // Owner bypass comes from the hook, same as everywhere else.
  // While the read is in flight (null) only the first slide
  // shows, so a hidden section never flashes.
  const sectionAccess = useStudioSectionsAccess();
  const sectionVisible = (slug: string) => sectionAccess !== null && sectionAccess[slug] === true;
  const effectivePrimaryHref =
    primaryHref === "/pricing" && pricingEnabled === false
      ? sectionAccess?.["metadata-generator"] === true
        ? "/metadata-generator"
        : "/creator-studio"
      : primaryHref;
  const effectivePrimaryLabel =
    primaryHref === "/pricing" && pricingEnabled === false ? t("pricingOff.openStudio") : primaryLabel;

  // First-slide footnote tool names, in display order — filtered
  // to the sections actually visible (Metadata Remover has no
  // slide of its own but is named here).
  const footnoteTools: { name: string; section: string }[] = [
    { name: "Video Studio", section: "video-studio" },
    { name: "Image Upscaler", section: "image-upscaler" },
    { name: "Metadata Generator", section: "metadata-generator" },
    { name: "Script Collection", section: "vector-scripts" },
    { name: "Metadata Remover", section: "metadata-remover" },
    { name: "Event Calendar", section: "event-calendar" },
    { name: "Prompt Engineering", section: "prompt-engineering" },
  ];
  const footnote =
    sectionAccess === null
      ? undefined
      : footnoteTools.filter((tool) => sectionVisible(tool.section)).map((tool) => tool.name).join(" · ") || undefined;

  const allSlides: Slide[] = [
    {
      eyebrow: t("nav.productOf"),
      title,
      subtitle,
      buttons: [
        { label: effectivePrimaryLabel, href: effectivePrimaryHref, primary: true },
        { label: secondaryLabel, href: secondaryHref, primary: false },
      ],
      footnote,
      label: t("home.heroTitle"),
    },
    {
      eyebrow: t("home.slideVideoEyebrow"),
      title: "Video Studio",
      subtitle: t("home.slideVideoSub"),
      buttons: [{ label: t("home.slideVideoBtn"), href: "/video-studio", primary: true }],
      label: "Video Studio",
      section: "video-studio",
    },
    {
      eyebrow: t("home.slideImageEyebrow"),
      title: "Image Upscaler",
      subtitle: t("home.slideImageSub"),
      buttons: [{ label: t("home.slideImageBtn"), href: "/image-upscaler", primary: true }],
      label: "Image Upscaler",
      section: "image-upscaler",
    },
    {
      eyebrow: t("home.slideMetaEyebrow"),
      title: "Metadata Generator",
      subtitle: t("home.slideMetaSub"),
      buttons: [{ label: t("home.slideMetaBtn"), href: "/metadata-generator", primary: true }],
      label: "Metadata Generator",
      section: "metadata-generator",
    },
    {
      eyebrow: t("home.slideScriptsEyebrow"),
      title: "Script Collection",
      subtitle: t("home.slideScriptsSub"),
      buttons: [{ label: t("home.slideScriptsBtn"), href: "/vector-scripts", primary: true }],
      label: "Script Collection",
      section: "vector-scripts",
    },
    {
      eyebrow: t("home.slideCalendarEyebrow"),
      title: "Event Calendar",
      subtitle: t("home.slideCalendarSub"),
      buttons: [{ label: t("home.slideCalendarBtn"), href: "/event-calendar", primary: true }],
      label: "Event Calendar",
      section: "event-calendar",
    },
    {
      eyebrow: t("home.slidePromptsEyebrow"),
      title: "Prompt Engineering",
      subtitle: t("home.slidePromptsSub"),
      buttons: [{ label: t("home.slidePromptsBtn"), href: "/prompt-engineering", primary: true }],
      label: "Prompt Engineering",
      section: "prompt-engineering",
    },
  ];
  const slides = allSlides.filter((slide) => !slide.section || sectionVisible(slide.section));

  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reduced, setReduced] = useState(false);
  const count = slides.length;

  // The visible set can shrink when the section read lands (or
  // the owner flips a switch) — never point past the last slide.
  useEffect(() => {
    if (index >= count) setIndex(0);
  }, [index, count]);

  const goTo = (i: number) => setIndex(((i % count) + count) % count);
  const next = () => goTo(index + 1);
  const prev = () => goTo(index - 1);

  useEffect(() => {
    setReduced(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);

  useEffect(() => {
    if (reduced || paused) return;
    const id = window.setInterval(() => setIndex((i) => (i + 1) % count), 6000);
    return () => window.clearInterval(id);
  }, [reduced, paused, count]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    let raf = 0;
    let w = 0;
    let h = 0;

    type Particle = { x: number; y: number; r: number; vx: number; vy: number; a: number };
    let particles: Particle[] = [];

    // Rings: rx/ry in fractions of the smaller hero dimension, tilt in radians,
    // speed in radians per millisecond, colour as "r, g, b".
    const rings = [
      { rx: 0.44, ry: 0.31, tilt: -0.35, speed: 0.00011, color: "0, 173, 241", dots: 2 },
      { rx: 0.58, ry: 0.4, tilt: 0.25, speed: -0.00007, color: "255, 255, 255", dots: 2 },
      { rx: 0.31, ry: 0.21, tilt: 0.5, speed: 0.00017, color: "79, 70, 229", dots: 1 },
    ];

    const draw = (t: number) => {
      ctx.clearRect(0, 0, w, h);
      // Ring centre: right-hand empty space on desktop, hero centre on mobile.
      const cx = w >= 1024 ? w * 0.74 : w * 0.5;
      const cy = h * 0.52;
      const base = Math.min(w, h);

      // Soft cyan glow at the ring centre.
      const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, base * 0.48);
      glow.addColorStop(0, "rgba(0, 173, 241, 0.22)");
      glow.addColorStop(1, "rgba(0, 173, 241, 0)");
      ctx.fillStyle = glow;
      ctx.fillRect(cx - base * 0.48, cy - base * 0.48, base * 0.96, base * 0.96);

      for (const ring of rings) {
        const rx = ring.rx * base;
        const ry = ring.ry * base;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(ring.tilt);
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(${ring.color}, 0.32)`;
        ctx.lineWidth = 1;
        ctx.stroke();
        for (let i = 0; i < ring.dots; i++) {
          const a = t * ring.speed + (i * Math.PI * 2) / ring.dots;
          ctx.beginPath();
          ctx.arc(Math.cos(a) * rx, Math.sin(a) * ry, 3.2, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${ring.color}, 0.95)`;
          ctx.shadowColor = `rgba(${ring.color}, 1)`;
          ctx.shadowBlur = 14;
          ctx.fill();
          ctx.shadowBlur = 0;
        }
        ctx.restore();
      }

      for (const p of particles) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 255, 255, ${p.a})`;
        ctx.fill();
      }
    };

    const tick = (t: number) => {
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < -4) p.x = w + 4;
        if (p.x > w + 4) p.x = -4;
        if (p.y < -4) p.y = h + 4;
        if (p.y > h + 4) p.y = -4;
      }
      draw(t);
      raf = requestAnimationFrame(tick);
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      w = rect.width;
      h = rect.height;
      canvas.width = Math.max(1, Math.floor(w * dpr));
      canvas.height = Math.max(1, Math.floor(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.min(70, Math.floor((w * h) / 22000));
      particles = Array.from({ length: count }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        r: 0.6 + Math.random() * 1.6,
        vx: (Math.random() - 0.5) * 0.12,
        vy: (Math.random() - 0.5) * 0.12,
        a: 0.25 + Math.random() * 0.55,
      }));
      if (reducedMotion) draw(0);
    };

    resize();
    window.addEventListener("resize", resize);
    if (!reducedMotion) raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, []);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      prev();
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      next();
    }
  };

  const onTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };

  const onTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    touchStartX.current = null;
    if (dx > 50) prev();
    else if (dx < -50) next();
  };

  return (
    <section
      className="relative overflow-hidden bg-gradient-to-br from-navy via-navy to-indigo text-white"
      aria-roledescription="carousel"
      aria-label={t("home.heroFeatured")}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
      onKeyDown={onKeyDown}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      {/* Motion Hero layer: orbiting rings + drifting particles, brand colours only. */}
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" aria-hidden="true" />
      {/* Central brand mark at the ring centre (desktop only; the rings sit in the
          right-hand empty space, so the text stays fully readable). */}
      <div
        className="pointer-events-none absolute left-[74%] top-[52%] hidden -translate-x-1/2 -translate-y-1/2 lg:flex"
        aria-hidden="true"
      >
        <span className="flex h-20 w-20 items-center justify-center rounded-2xl border border-cyan/60 bg-navy/60 text-4xl font-bold text-white shadow-[0_0_45px_rgba(0,173,241,0.55)]">
          T
        </span>
      </div>

      {/* Previous / next arrows (desktop and tablet; dots below serve mobile). */}
      <button
        type="button"
        onClick={prev}
        aria-label={t("home.heroPrev")}
        className="absolute left-3 top-1/2 z-10 hidden -translate-y-1/2 items-center justify-center rounded-full border border-white/40 bg-navy/40 px-3 py-2 text-lg font-bold text-white hover:bg-white/20 md:flex"
      >
        ‹
      </button>
      <button
        type="button"
        onClick={next}
        aria-label={t("home.heroNext")}
        className="absolute right-3 top-1/2 z-10 hidden -translate-y-1/2 items-center justify-center rounded-full border border-white/40 bg-navy/40 px-3 py-2 text-lg font-bold text-white hover:bg-white/20 md:flex"
      >
        ›
      </button>

      <div className="relative mx-auto max-w-[1600px] px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
        <div className="grid">
          {slides.map((slide, i) => {
            const active = i === index;
            return (
              <div
                key={slide.label}
                role="group"
                aria-roledescription="slide"
                aria-label={t("home.heroSlideOf", { n: i + 1, total: count })}
                aria-hidden={!active}
                className={`col-start-1 row-start-1 transition-[opacity,visibility] duration-500 motion-reduce:transition-none ${
                  active ? "visible opacity-100" : "invisible opacity-0"
                }`}
              >
                <p className="inline-block rounded-full bg-white/10 px-3 py-1 text-sm font-medium text-white">{slide.eyebrow}</p>
                {i === 0 ? (
                  <h1 id="hero-title" className="mt-5 max-w-3xl text-4xl font-bold leading-tight sm:text-5xl">{slide.title}</h1>
                ) : (
                  <h2 className="mt-5 max-w-3xl text-4xl font-bold leading-tight sm:text-5xl">{slide.title}</h2>
                )}
                <p className="mt-4 max-w-2xl text-lg text-white/85">{slide.subtitle}</p>
                <div className="mt-8 flex flex-wrap gap-3">
                  {slide.buttons.map((b) =>
                    b.primary ? (
                      <Link key={b.href} href={b.href} className="rounded-lg bg-cyan px-6 py-3 text-sm font-semibold text-white hover:bg-cyan-dark">
                        {b.label}
                      </Link>
                    ) : (
                      <Link key={b.href} href={b.href} className="rounded-lg border border-white/40 px-6 py-3 text-sm font-semibold text-white hover:bg-white/10">
                        {b.label}
                      </Link>
                    ),
                  )}
                </div>
                {slide.footnote && <p className="mt-6 text-sm text-white/70">{slide.footnote}</p>}
              </div>
            );
          })}
        </div>

        {/* Dots */}
        <div className="mt-10 flex items-center gap-2" role="tablist" aria-label="Choose slide">
          {slides.map((slide, i) => (
            <button
              key={slide.label}
              type="button"
              role="tab"
              aria-selected={i === index}
              aria-label={t("home.heroGoTo", { n: i + 1, title: slide.label })}
              onClick={() => goTo(i)}
              className={`h-2.5 rounded-full transition-all duration-300 ${
                i === index ? "w-8 bg-cyan" : "w-2.5 bg-white/40 hover:bg-white/70"
              }`}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
