import type { Metadata } from "next";
import SectionHeading from "@/components/SectionHeading";
import PanelWorkspace from "@/components/PanelWorkspace";
import PromptEngineeringTool from "@/components/PromptEngineeringTool";
import ToolGate from "@/components/ToolGate";

export const metadata: Metadata = { title: "Prompt Engineering — Stock Image Prompt Generator | Team IT Creator Studio", description: "Generate stock image prompts with the local prompt engine: pick a category and type, set style, lighting and camera angle, and generate ready-to-use prompts. No API key needed.", alternates: { canonical: "/prompt-engineering" }, openGraph: { url: "/prompt-engineering", type: "website", siteName: "Team IT Creator Studio", title: "Prompt Engineering | Team IT Creator Studio", description: "Stock Image Prompt Generator — local prompt engine, no API key needed." } };

export default function PromptEngineeringPage() {
  return (
    <>
      <section className="w-full px-4 pb-8 pt-0 sm:px-6 lg:px-8">
        <SectionHeading align="left" eyebrow="PROMPT ENGINE" title="Stock Image Prompt Generator" />

        <div className="mt-4">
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
                open it. Free-plan daily quota: 10 prompt generations
                per day, enforced in PromptEngineeringTool via
                src/lib/toolQuota.ts (needs supabase-tool-quotas.sql
                run once in Supabase); paid plans and the owner are
                unlimited.
              */}
              <ToolGate tool="Prompt Engineering" next="/prompt-engineering">
                <PromptEngineeringTool />
              </ToolGate>
            </div>
          </PanelWorkspace>
        </div>
      </section>
    </>
  );
}
