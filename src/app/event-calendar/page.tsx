import type { Metadata } from "next";
import ToolGate from "@/components/ToolGate";
import EventCalendarTool from "@/components/EventCalendarTool";

export const metadata: Metadata = { title: "Event Calendar — Team IT Creator Studio", description: "Event Calendar: a 2026–2030 master event map for stock contributors — plan uploads, spot major commercial peaks, and copy the best keyword stack for every event.", alternates: { canonical: "/event-calendar" }, openGraph: { url: "/event-calendar", type: "website", siteName: "Team IT Creator Studio", title: "Event Calendar | Team IT Creator Studio", description: "Plan seasonal stock uploads with the 2026–2030 master event map, commercial scores, shoot and upload leads, and copy-ready keyword stacks." } };

export default function EventCalendarPage() {
  return (
    <>
      <section className="w-full px-0 py-2">
        <div>
          {/*
            Gate (owner, 2026-12-02 voice call): Event Calendar follows
            the free/paid plan rules — NOT paid-only. Any signed-in user
            with an active plan (Free included) can open it, like
            Video Studio / Metadata Generator. Free-plan daily quota:
            10 downloads/day, enforced in EventCalendarTool via
            src/lib/toolQuota.ts (needs supabase-tool-quotas.sql run
            once in Supabase); paid plans and the owner are unlimited.
          */}
          <ToolGate tool="Event Calendar" next="/event-calendar">
            <EventCalendarTool />
          </ToolGate>
        </div>
      </section>
    </>
  );
}
