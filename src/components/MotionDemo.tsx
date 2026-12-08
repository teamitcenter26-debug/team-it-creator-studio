"use client";

import { useEffect, useRef, useState } from "react";
import { useLanguage } from "@/lib/language";

/**
 * Auto-playing motion demo for the homepage Video Studio overview.
 * A live canvas demo of the motion engine — NOT a video file: aurora-style
 * glowing gradient, drifting particle field with connecting lines, glowing
 * orbital rings around a sample image, a soft spotlight and a slow Ken Burns
 * drift on the sample image. Brand colours only (navy / cyan / indigo /
 * white), smooth and calm.
 *
 * Clean loop: every motion is a sine/cosine of the 12s loop phase, so the
 * last frame is identical to the first — no jump. Respects
 * prefers-reduced-motion (one still poster frame) and has a visible pause
 * button (WCAG: motion over 5s must be stoppable). The animation only runs
 * while the box is on screen.
 */
const LOOP_MS = 12000;

type Particle = { bx: number; by: number; r: number; ax: number; ay: number; ph: number; a: number };

export default function MotionDemo() {
  const { t } = useLanguage();
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sceneRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<Particle[]>([]);
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);
  pausedRef.current = paused;

  // Build the sample scene once (offscreen, 960x540, brand colours only).
  useEffect(() => {
    const scene = document.createElement("canvas");
    scene.width = 960;
    scene.height = 540;
    const ctx = scene.getContext("2d");
    if (!ctx) return;

    const sky = ctx.createLinearGradient(0, 0, 0, 380);
    sky.addColorStop(0, "#061C4E");
    sky.addColorStop(0.55, "#08276A");
    sky.addColorStop(1, "#4F46E5");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 960, 380);

    for (let i = 0; i < 90; i++) {
      ctx.beginPath();
      ctx.arc(Math.random() * 960, Math.random() * 300, 0.6 + Math.random() * 1.4, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, 255, 255, ${0.3 + Math.random() * 0.6})`;
      ctx.fill();
    }

    const glow = ctx.createRadialGradient(680, 150, 0, 680, 150, 150);
    glow.addColorStop(0, "rgba(0, 173, 241, 0.75)");
    glow.addColorStop(0.4, "rgba(0, 173, 241, 0.22)");
    glow.addColorStop(1, "rgba(0, 173, 241, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(510, 0, 340, 320);
    ctx.beginPath();
    ctx.arc(680, 150, 52, 0, Math.PI * 2);
    ctx.fillStyle = "#E6F7FF";
    ctx.fill();

    ctx.fillStyle = "#111827";
    ctx.beginPath();
    ctx.moveTo(0, 380);
    ctx.lineTo(220, 210);
    ctx.lineTo(430, 380);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#0B1526";
    ctx.beginPath();
    ctx.moveTo(330, 380);
    ctx.lineTo(580, 170);
    ctx.lineTo(960, 380);
    ctx.closePath();
    ctx.fill();

    const water = ctx.createLinearGradient(0, 380, 0, 540);
    water.addColorStop(0, "#0A2E6B");
    water.addColorStop(1, "#061C4E");
    ctx.fillStyle = water;
    ctx.fillRect(0, 380, 960, 160);
    for (let i = 0; i < 26; i++) {
      const y = 395 + Math.random() * 130;
      const w = 40 + Math.random() * 140;
      ctx.fillStyle = `rgba(0, 173, 241, ${0.08 + Math.random() * 0.22})`;
      ctx.fillRect(560 + (Math.random() - 0.5) * 320, y, w, 2.5);
    }

    sceneRef.current = scene;
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    let raf = 0;
    let visible = false;
    let started = false;

    const roundRectPath = (x: number, y: number, w: number, h: number, r: number) => {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    };

    const initParticles = (w: number, h: number) => {
      particlesRef.current = Array.from({ length: 45 }, () => ({
        bx: Math.random() * w,
        by: Math.random() * h,
        r: 0.8 + Math.random() * 1.6,
        ax: 6 + Math.random() * 16,
        ay: 6 + Math.random() * 16,
        ph: Math.random() * Math.PI * 2,
        a: 0.3 + Math.random() * 0.55,
      }));
    };

    const draw = (phase: number) => {
      const scene = sceneRef.current;
      if (!scene) return;
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (!w || !h) return;
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
        initParticles(w, h);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const a = Math.PI * 2 * phase;

      // Deep navy base.
      const base = ctx.createLinearGradient(0, 0, 0, h);
      base.addColorStop(0, "#061C4E");
      base.addColorStop(1, "#08276A");
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, w, h);

      // Aurora blobs — slow sinusoidal drift, seamless at the loop point.
      ctx.globalCompositeOperation = "lighter";
      const blobs = [
        { x: w * 0.22 + Math.sin(a + 0.6) * w * 0.06, y: h * 0.3 + Math.cos(a) * h * 0.08, r: w * 0.42, c: "0, 173, 241", o: 0.16 },
        { x: w * 0.8 + Math.cos(a + 1.2) * w * 0.05, y: h * 0.65 + Math.sin(a + 2) * h * 0.07, r: w * 0.38, c: "79, 70, 229", o: 0.15 },
        { x: w * 0.55 + Math.sin(a + 2.4) * w * 0.07, y: h * 0.15 + Math.cos(a + 0.9) * h * 0.06, r: w * 0.3, c: "0, 173, 241", o: 0.1 },
      ];
      for (const b of blobs) {
        const g = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r);
        g.addColorStop(0, `rgba(${b.c}, ${b.o})`);
        g.addColorStop(1, `rgba(${b.c}, 0)`);
        ctx.fillStyle = g;
        ctx.fillRect(b.x - b.r, b.y - b.r, b.r * 2, b.r * 2);
      }
      ctx.globalCompositeOperation = "source-over";

      // Sample image, centred, with a slow Ken Burns drift (seamless).
      const iw = w * 0.62;
      const ih = iw * (540 / 960);
      const ix = (w - iw) / 2;
      const iy = (h - ih) / 2;
      const zoom = 1 + 0.07 * (0.5 - 0.5 * Math.cos(a));
      const px = 14 * Math.sin(a);
      const py = 8 * Math.sin(a + 1.1);
      ctx.save();
      roundRectPath(ix, iy, iw, ih, 12);
      ctx.clip();
      const sw = 960 / zoom;
      const sh = 540 / zoom;
      const sx = (960 - sw) / 2 + px * (960 / iw);
      const sy = (540 - sh) / 2 + py * (540 / ih);
      ctx.drawImage(scene, sx, sy, sw, sh, ix, iy, iw, ih);
      // Soft spotlight glow over the image.
      const spot = ctx.createRadialGradient(w / 2, iy + ih * 0.35, 0, w / 2, iy + ih * 0.35, iw * 0.7);
      spot.addColorStop(0, `rgba(0, 173, 241, ${0.1 + 0.04 * Math.sin(a)})`);
      spot.addColorStop(1, "rgba(0, 173, 241, 0)");
      ctx.fillStyle = spot;
      ctx.fillRect(ix, iy, iw, ih);
      ctx.restore();

      // Glowing orbital rings around the sample image.
      const cx = w / 2;
      const cy = iy + ih / 2;
      const ringDefs = [
        { rx: iw * 0.62, ry: ih * 0.78, tilt: -0.3, speed: 1, color: "0, 173, 241", dots: 2 },
        { rx: iw * 0.72, ry: ih * 0.95, tilt: 0.28, speed: -1, color: "255, 255, 255", dots: 2 },
      ];
      for (const ring of ringDefs) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(ring.tilt);
        ctx.beginPath();
        ctx.ellipse(0, 0, ring.rx, ring.ry, 0, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(${ring.color}, 0.3)`;
        ctx.lineWidth = 1;
        ctx.stroke();
        for (let i = 0; i < ring.dots; i++) {
          const ang = a * ring.speed + (i * Math.PI * 2) / ring.dots;
          ctx.beginPath();
          ctx.arc(Math.cos(ang) * ring.rx, Math.sin(ang) * ring.ry, 3, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${ring.color}, 0.95)`;
          ctx.shadowColor = `rgba(${ring.color}, 1)`;
          ctx.shadowBlur = 12;
          ctx.fill();
          ctx.shadowBlur = 0;
        }
        ctx.restore();
      }

      // Particle field — sinusoidal drift (seamless) + connecting lines.
      const pts = particlesRef.current.map((p) => ({
        x: p.bx + p.ax * Math.sin(a + p.ph),
        y: p.by + p.ay * Math.cos(a + p.ph),
        r: p.r,
        a: p.a,
      }));
      const linkDist = 90;
      for (let i = 0; i < pts.length; i++) {
        for (let j = i + 1; j < pts.length; j++) {
          const dx = pts[i].x - pts[j].x;
          const dy = pts[i].y - pts[j].y;
          const d = Math.hypot(dx, dy);
          if (d < linkDist) {
            ctx.beginPath();
            ctx.moveTo(pts[i].x, pts[i].y);
            ctx.lineTo(pts[j].x, pts[j].y);
            ctx.strokeStyle = `rgba(0, 173, 241, ${0.14 * (1 - d / linkDist)})`;
            ctx.lineWidth = 1;
            ctx.stroke();
          }
        }
      }
      for (const p of pts) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 255, 255, ${p.a})`;
        ctx.shadowColor = "rgba(0, 173, 241, 0.9)";
        ctx.shadowBlur = 6;
        ctx.fill();
        ctx.shadowBlur = 0;
      }
    };

    const tick = (t: number) => {
      draw(((t % LOOP_MS) / LOOP_MS + 1) % 1);
      if (!pausedRef.current && visible) raf = requestAnimationFrame(tick);
    };

    const start = () => {
      if (started || pausedRef.current || !visible) return;
      started = true;
      raf = requestAnimationFrame(tick);
    };
    const stop = () => {
      started = false;
      cancelAnimationFrame(raf);
    };

    // Still poster frame first; animate only on screen.
    draw(0);
    if (reduced) return;
    const io = new IntersectionObserver(
      (entries) => {
        visible = entries[0]?.isIntersecting ?? false;
        if (visible) start();
        else stop();
      },
      { threshold: 0.1 },
    );
    io.observe(wrap);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [paused]);

  return (
    <div ref={wrapRef} className="relative mt-4 overflow-hidden rounded-xl shadow-[0_0_60px_rgba(0,173,241,0.25)]" aria-label={t("home.motionAria")}>
      <canvas ref={canvasRef} className="aspect-video w-full bg-navy" aria-hidden="true" />
      {/* Glass-morphism frame: frosted edge + sheen over the glow. */}
      <div className="pointer-events-none absolute inset-0 rounded-xl ring-1 ring-white/30" aria-hidden="true" />
      <div className="pointer-events-none absolute inset-0 rounded-xl bg-gradient-to-b from-white/10 via-transparent to-white/5" aria-hidden="true" />
      <div className="pointer-events-none absolute inset-x-4 top-0 h-px bg-white/50" aria-hidden="true" />
      <button
        type="button"
        onClick={() => setPaused((p) => !p)}
        aria-label={paused ? t("home.motionPlay") : t("home.motionPause")}
        className="absolute bottom-2 right-2 rounded-md bg-navy/70 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur hover:bg-navy"
      >
        {paused ? t("home.motionPlayBtn") : t("home.motionPauseBtn")}
      </button>
    </div>
  );
}
