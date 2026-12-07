/**
 * Video Studio — 3-phase motion timeline (CH-21, Gate 1 / P3).
 *
 * Pure functions, no DOM: the camera sweep and the ambient loop phase
 * are computed from the clip progress `t` (0..1) and the clip length,
 * so the preview and the export — which both draw frame `i` at
 * `t = i / (totalFrames - 1)` — always agree.
 *
 * Phases (R7 — a 30–90 s clip must stay alive, never freeze or pad):
 *   A  0–40%  slow push / drift — the opening move, eased out so it
 *              starts gently instead of jumping.
 *   B 40–70%  direction change — the move continues but a brief
 *              pull-back (`reverse`) breaks the straight line, so a
 *              long clip does not feel like one endless slide.
 *   C 70–100% settle + secondary motion — the sweep eases to its end
 *              while a small `secondary` drift (0 → 1 → 0) keeps the
 *              frame breathing instead of freezing on the last frame.
 *
 * Duration-aware ambient phase: procedural backgrounds used to run
 * their twinkle / wave / snowfall on clip-`t`, so a 90 s clip
 * twinkled three times slower than a 30 s clip and the preview loop
 * (`t mod 1`) repeated the identical cycle. `loopPhase` advances one
 * ambient cycle per 10 s of clip, whatever the duration — the rate
 * stays constant and each loop iteration advances the phase.
 * One-shot reveals (bars rising, lines drawing, countdowns, counters)
 * deliberately stay on clip-`t`: their story completes once per clip.
 */

export type MotionPhaseIndex = 0 | 1 | 2;

/** Which phase of the timeline `t` (0..1) is in, and progress within it. */
export function motionPhase(t: number): { phase: MotionPhaseIndex; phaseT: number } {
  const c = Math.min(1, Math.max(0, t));
  if (c < 0.4) return { phase: 0, phaseT: c / 0.4 };
  if (c < 0.7) return { phase: 1, phaseT: (c - 0.4) / 0.3 };
  return { phase: 2, phaseT: (c - 0.7) / 0.3 };
}

function easeOutCubic(p: number): number {
  return 1 - Math.pow(1 - p, 3);
}

/** Smoothstep 0 → 1 (ease in and out). */
function easeInOut(p: number): number {
  const c = Math.min(1, Math.max(0, p));
  return c * c * (3 - 2 * c);
}

/**
 * The 3-phase camera sweep for one clip progress `t` (0..1).
 *
 * `progress` is the eased 0 → 1 sweep the camera formulas use in
 * place of raw `t`: 0 → 0.45 in phase A (slow), 0.45 → 0.70 in phase
 * B, 0.70 → 1 in phase C (settle). `reverse` is a 0 → 1 → 0 bump
 * that exists only in phase B — pan styles add a fraction of it as a
 * brief pull-back, the visible direction change. `secondary` is a
 * 0 → 1 → 0 bump that exists only in phase C — the settle's extra
 * drift, so the last seconds never sit still.
 *
 * Pure function of `t` (and nothing else): the same frame index
 * always draws the same sweep, preview or export.
 */
export function cameraSweep(t: number): {
  progress: number;
  reverse: number;
  secondary: number;
  phase: MotionPhaseIndex;
} {
  const { phase, phaseT } = motionPhase(t);
  if (phase === 0) {
    return { progress: easeOutCubic(phaseT) * 0.45, reverse: 0, secondary: 0, phase };
  }
  if (phase === 1) {
    return {
      progress: 0.45 + easeInOut(phaseT) * 0.25,
      reverse: Math.sin(phaseT * Math.PI),
      secondary: 0,
      phase,
    };
  }
  return {
    progress: 0.7 + easeOutCubic(phaseT) * 0.3,
    reverse: 0,
    secondary: Math.sin(phaseT * Math.PI),
    phase,
  };
}

/** Length of one ambient cycle, in seconds of clip (CH-21). */
export const AMBIENT_CYCLE_SECONDS = 10;

/**
 * Ambient loop phase for clip progress `t` over a `clipSeconds`
 * clip: one full 0 → 1 cycle per 10 s, advancing with the clip
 * instead of repeating `t mod 1`. A 30 s clip cycles 3 times, a
 * 90 s clip 9 times, always at the same rate.
 */
export function loopPhase(t: number, clipSeconds: number, cycleSeconds = AMBIENT_CYCLE_SECONDS): number {
  const secs = Number.isFinite(clipSeconds) && clipSeconds > 0 ? clipSeconds : 10;
  const cycle = Number.isFinite(cycleSeconds) && cycleSeconds > 0 ? cycleSeconds : 10;
  const v = ((t * secs) / cycle) % 1;
  return v < 0 ? v + 1 : v;
}
