import { T } from "@/lib/language";

export type IpRiskLevel = "green" | "yellow" | "red";

const LABELS: Record<IpRiskLevel, { labelKey: string; textKey: string; cls: string }> = {
  // Phase 1 fix (owner 2026-11-30): no "demo example" wording — this is
  // the real checker. Never claim clearance or acceptance.
  green: { labelKey: "iprisk.badgeGreenLabel", textKey: "iprisk.badgeGreenText", cls: "border-green-600 bg-green-50 text-green-800" },
  yellow: { labelKey: "iprisk.badgeYellowLabel", textKey: "iprisk.badgeYellowText", cls: "border-yellow-600 bg-yellow-50 text-yellow-800" },
  red: { labelKey: "iprisk.badgeRedLabel", textKey: "iprisk.badgeRedText", cls: "border-red-600 bg-red-50 text-red-800" },
};

/** IP Risk Checker badge — a warning aid only, never a clearance. */
export default function IpRiskBadge({ level }: { level: IpRiskLevel }) {
  const item = LABELS[level];
  return (
    <div role="status" className={`rounded-xl border-2 p-4 ${item.cls}`}>
      <p className="text-base font-bold"><T k={item.labelKey} /></p>
      <p className="mt-1 text-sm"><T k={item.textKey} /></p>
    </div>
  );
}

export { LABELS };
