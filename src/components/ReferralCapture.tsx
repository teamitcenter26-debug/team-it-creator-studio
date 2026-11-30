"use client";

import { useEffect } from "react";
import { captureReferralFromUrl } from "@/lib/referral";

/**
 * ReferralCapture — mounted once in the root layout, so it runs on
 * every page (homepage and any public page). When a visitor lands
 * with ?ref=CODE it stores the code (30 days, first wins) and records
 * a referral click in the background. It renders nothing and can never
 * block or break a page: all work is inside try/catch helpers.
 */
export default function ReferralCapture() {
  useEffect(() => {
    captureReferralFromUrl();
  }, []);

  return null;
}
