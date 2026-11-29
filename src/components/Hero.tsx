"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";

type Props = { title: string; subtitle: string; primaryHref?: string; primaryLabel?: string; secondaryHref?: string; secondaryLabel?: string };

/**
 * Homepage hero — Motion Hero style, in OUR brand colours only (navy / cyan /
 * indigo / white). A lightweight canvas draws slow glowing orbiting rings and
 * drifting particles behind the existing content; no third-party words or
 * badges, no new dependencies. With prefers-reduced-motion the canvas draws
 * one static frame and never animates.
 */
export default function Hero({ title, subtitle, primaryHref = "/pricing", primaryLabel = "See Pricing", secondaryHref = "/features", secondaryLabel = "Explore Features" }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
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
      if (reduced) draw(0);
    };

    resize();
    window.addEventListener("resize", resize);
    if (!reduced) raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return (
    <section className="relative overflow-hidden bg-gradient-to-br from-navy via-navy to-indigo text-white" aria-labelledby="hero-title">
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
      <div className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
        <p className="inline-block rounded-full bg-white/10 px-3 py-1 text-sm font-medium text-white">A product of Team IT Center</p>
        <h1 id="hero-title" className="mt-5 max-w-3xl text-4xl font-bold leading-tight sm:text-5xl">{title}</h1>
        <p className="mt-4 max-w-2xl text-lg text-white/85">{subtitle}</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href={primaryHref} className="rounded-lg bg-cyan px-6 py-3 text-sm font-semibold text-white hover:bg-cyan-dark">{primaryLabel}</Link>
          <Link href={secondaryHref} className="rounded-lg border border-white/40 px-6 py-3 text-sm font-semibold text-white hover:bg-white/10">{secondaryLabel}</Link>
        </div>
        <p className="mt-6 text-sm text-white/70">Video Studio · Windows Image Upscaler · Stock Metadata Generator · Illustrator Script Library</p>
      </div>
    </section>
  );
}
