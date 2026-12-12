import type { Metadata } from "next";
import PanelWorkspace from "@/components/PanelWorkspace";
import PromptEngineeringTool from "@/components/PromptEngineeringTool";
import MasterPromptBox from "@/components/MasterPromptBox";
import NichePdfBox from "@/components/NichePdfBox";
import ToolGate from "@/components/ToolGate";
import { StudioAdBanner, StudioAdNative, StudioAdRectangle } from "@/components/StudioAds";
import { StudioGate } from "@/components/StudioGate";

export const metadata: Metadata = { title: "Prompt Engineering — Stock Image Prompt Generator", description: "Generate stock image prompts with the local prompt engine: pick a category and type, set style, lighting and camera angle. No API key needed.", alternates: { canonical: "/prompt-engineering" }, openGraph: { url: "/prompt-engineering", type: "website", siteName: "Team IT Creator Studio", title: "Prompt Engineering | Team IT Creator Studio", description: "Stock Image Prompt Generator — local prompt engine, no API key needed.", images: [{ url: "/og-image.jpg", width: 1200, height: 630, alt: "Team IT Creator Studio" }] }, twitter: { card: "summary_large_image", title: "Prompt Engineering | Team IT Creator Studio", description: "Stock Image Prompt Generator — local prompt engine, no API key needed.", images: ["/og-image.jpg"] } };

export default function PromptEngineeringPage() {
  return (
    <StudioGate section="prompt-engineering">
    <>
      <section className="w-full px-4 pb-8 pt-0 sm:px-6 lg:px-8">
      {/* Adsterra ads (owner, 2026-12-12): Studio panels carry ads; institute pages never do. */}
        <StudioAdBanner className="py-4" />
        <div className="mt-0">
          <PanelWorkspace
            id="prompt-engineering-page"
            columns="lg:grid-cols-1"
            titles={["Prompt Engineering"]}
            titleClassName="text-3xl font-bold tracking-tight sm:text-4xl"
          >
            <div className="p-4 sm:p-5">
              {/*
                Gate (owner, 2026-12-02 voice call): Prompt Engineering
                follows the free/paid plan rules — NOT paid-only. Any
                signed-in user with an active plan (Free included) can
                open it. Free-plan daily quota: 50 prompt generations
                per day (owner, 2026-12-06 — was 10/day), enforced in
                PromptEngineeringTool via src/lib/toolQuota.ts (needs
                supabase-prompt-image-to-prompt-daily-50.sql run once
                in Supabase); paid plans and the owner are unlimited.
              */}
              <ToolGate tool="Prompt Engineering" next="/prompt-engineering">
                <PromptEngineeringTool />
                {/*
                  Master Prompt + All Niche boxes (owner, voice call
                  2026-12-07): two clickable boxes under the Prompt
                  Engineering box, inside the same ToolGate — any
                  signed-in user with an active plan (Free included).
                  Both boxes hold the owner's PDF files with a
                  Download button each (Master Prompt works exactly
                  like All Niche, only its box keeps the name
                  "Master Prompt" — owner, 2026-12-07). One click
                  opens a box, one click closes it. Each box's list
                  renders only when it has at least one item.
                */}
                <MasterPromptBox />
                <NichePdfBox />
              </ToolGate>
            </div>
          </PanelWorkspace>
        </div>
        <StudioAdNative className="py-6" />
        {/* 300x250 (2026-12-12): fills in Bangladesh where the 728x90 does not. */}
        <StudioAdRectangle className="pb-6" />
      </section>
    </>
    </StudioGate>
  );
}
