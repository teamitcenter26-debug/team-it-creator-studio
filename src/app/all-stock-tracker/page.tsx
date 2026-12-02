import type { Metadata } from "next";
import PanelWorkspace from "@/components/PanelWorkspace";
import AdobeStockTracker from "@/components/AdobeStockTracker";
import ShutterstockTracker from "@/components/ShutterstockTracker";
import ToolGate from "@/components/ToolGate";

export const metadata: Metadata = { title: "All Stock Tracker — Adobe Stock & Shutterstock Trackers", description: "All Stock Tracker: search Adobe Stock and Shutterstock by keyword or contributor, view portfolios, and generate prompts with your shared Gemini key. Trackers for stock contributors.", alternates: { canonical: "/all-stock-tracker" }, openGraph: { url: "/all-stock-tracker", type: "website", siteName: "Team IT Creator Studio", title: "All Stock Tracker | Team IT Creator Studio", description: "Adobe Stock Tracker and Shutterstock Tracker in one place." } };

export default function AllStockTrackerPage() {
  return (
    <>
      <section className="w-full px-0 py-2">
        <div>
          <ToolGate tool="All Stock Tracker" next="/all-stock-tracker" paidOnly>
          <PanelWorkspace
            id="all-stock-tracker-page"
            columns="lg:grid-cols-2"
            bleed
            wide={[true, true]}
            titles={["Adobe Stock Tracker", "Shutterstock Tracker"]}
            hideHeaderFor={["Adobe Stock Tracker", "Shutterstock Tracker"]}
          >
            <AdobeStockTracker />

            <ShutterstockTracker />
          </PanelWorkspace>
          </ToolGate>
        </div>
      </section>
    </>
  );
}
