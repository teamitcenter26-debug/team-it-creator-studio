export type IpRiskLevel = "green" | "yellow" | "red";

const LABELS: Record<IpRiskLevel, { label: string; text: string; cls: string }> = {
  // Phase 1 fix (owner 2026-11-30): no "demo example" wording — this is
  // the real checker. Never claim clearance or acceptance.
  green: { label: "GREEN — No obvious IP indicators detected", text: "No obvious IP indicators detected in this check. This is not IP clearance — review the rights yourself.", cls: "border-green-600 bg-green-50 text-green-800" },
  yellow: { label: "YELLOW — Manual Review Required", text: "Something here needs a human review before you submit it anywhere.", cls: "border-yellow-600 bg-yellow-50 text-yellow-800" },
  red: { label: "RED — Potential IP Issue", text: "This check found a potential IP issue. Do not submit it without resolving the concern.", cls: "border-red-600 bg-red-50 text-red-800" },
};

/** IP Risk Checker badge — a warning aid only, never a clearance. */
export default function IpRiskBadge({ level }: { level: IpRiskLevel }) {
  const item = LABELS[level];
  return (
    <div role="status" className={`rounded-xl border-2 p-4 ${item.cls}`}>
      <p className="text-base font-bold">{item.label}</p>
      <p className="mt-1 text-sm">{item.text}</p>
    </div>
  );
}

export { LABELS };
