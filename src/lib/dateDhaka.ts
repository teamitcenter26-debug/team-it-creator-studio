/** Today's date in Asia/Dhaka, as YYYY-MM-DD (the user_daily_usage
 *  day key). Split from dailyLimit.ts (heavy fix 2026-12-22) so the
 *  global ReferralCapture does not pull supabase-js into every page. */
export function todayDhaka(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}
