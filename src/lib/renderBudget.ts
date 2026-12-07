/**
 * Video Studio — in-tab blob budget + live-URL cap (CH-30, Gate 1 / P4).
 *
 * Completed-job videos stay in memory until deleted (C15): every
 * finished render holds a Blob plus a live object URL. Two guards
 * stop that from crashing the tab:
 *
 *   1. Live object URLs are capped at 10 jobs — older jobs lose
 *      their URL and show "Re-download", regenerated free from the
 *      stored blob.
 *   2. A 500 MB total in-tab blob budget blocks new renders with a
 *      clear message instead of a crash.
 *
 * Pure functions (no DOM, no React) so the harness tests them in
 * Node; MotionStudio wires them into the queue and the job cards.
 */

/** Maximum live object URLs held at once (CH-30). */
export const MAX_LIVE_OBJECT_URLS = 10;
/** Total in-tab blob budget: 500 MB (CH-30, R3). */
export const BLOB_BUDGET_BYTES = 500 * 1024 * 1024;

/**
 * Estimated bytes of a render: duration × bitrate. A 30 s clip at
 * 8 Mbps is ~30 MB; a 90 s clip at 20 Mbps is ~225 MB — the budget
 * binds on long, high-bitrate renders, not on short ones.
 */
export function estimateRenderBytes(durationSec: number, bitrateMbps: number): number {
  return Math.round((durationSec * bitrateMbps * 1_000_000) / 8);
}

/** True when adding `estimateBytes` to `usedBytes` would pass the budget. */
export function wouldExceedBudget(usedBytes: number, estimateBytes: number): boolean {
  return usedBytes + estimateBytes > BLOB_BUDGET_BYTES;
}

/** Human-readable byte count for the budget UI ("30.0 MB"). */
export function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${bytes} B`;
}

/** Minimal job shape the cap logic needs — status + live URL. */
export type CappedJob = {
  id: string;
  status: string;
  downloadUrl: string;
};

/**
 * Ids of the oldest live-URL jobs to revoke so the live count fits
 * the cap. Oldest first (queue order = completion order); the job
 * named by `keepId` (the URL just created or just re-downloaded) is
 * never a victim.
 */
export function pickEvictionVictims(
  jobs: readonly CappedJob[],
  keepId?: string,
): string[] {
  const live = jobs.filter(
    (j) => j.status === "done" && j.downloadUrl && j.id !== keepId,
  );
  const over = live.length + (keepId ? 1 : 0) - MAX_LIVE_OBJECT_URLS;
  if (over <= 0) return [];
  return live.slice(0, over).map((j) => j.id);
}
