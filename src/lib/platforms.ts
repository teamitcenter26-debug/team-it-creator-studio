/**
 * Platform mode switcher for the Metadata + Prompts page.
 * One shared selection drives both tabs: the Title Length slider's
 * default/max, the Keywords Count slider's default/range, the keyword
 * cap, and the platform-specific settings shown below the selector.
 */

export type PlatformId = "general" | "adobe" | "shutterstock" | "freepik" | "dreamstime";

export type Platform = {
  id: PlatformId;
  name: string;
  /** Title Length slider: max characters and its default. */
  titleMax: number;
  titleDefault: number;
  /** Keywords Count slider: min, max and default. */
  kwMin: number;
  kwMax: number;
  kwDefault: number;
  /** Hard cap on keywords a file may carry on this platform. */
  keywordCap: number;
  /** Short note shown in the platform's settings box. */
  note: string;
};

export const PLATFORMS: Platform[] = [
  {
    id: "general",
    name: "General",
    titleMax: 100,
    titleDefault: 70,
    kwMin: 5,
    kwMax: 50,
    kwDefault: 25,
    keywordCap: 50,
    note: "General rules — titles up to 100 characters and up to 50 keywords.",
  },
  {
    id: "adobe",
    name: "Adobe Stock",
    titleMax: 200,
    titleDefault: 70,
    kwMin: 5,
    kwMax: 49,
    kwDefault: 25,
    keywordCap: 49,
    note: "Adobe Stock allows 49 keywords and titles up to 200 characters. Check the IP Risk Checker below before submitting.",
  },
  {
    id: "shutterstock",
    name: "Shutterstock",
    titleMax: 200,
    titleDefault: 70,
    kwMin: 5,
    kwMax: 50,
    kwDefault: 25,
    keywordCap: 50,
    note: "Shutterstock allows 50 keywords and titles up to 200 characters.",
  },
  {
    id: "freepik",
    name: "Freepik",
    titleMax: 200,
    titleDefault: 70,
    kwMin: 5,
    kwMax: 50,
    kwDefault: 25,
    keywordCap: 50,
    note: "Freepik is keyword-first — up to 50 keywords and titles up to 200 characters.",
  },
  {
    id: "dreamstime",
    name: "Dreamstime",
    titleMax: 200,
    titleDefault: 70,
    kwMin: 5,
    kwMax: 50,
    kwDefault: 25,
    keywordCap: 50,
    note: "Dreamstime allows 50 keywords and titles up to 200 characters.",
  },
];

export const DEFAULT_PLATFORM: PlatformId = "general";

export function getPlatform(id: PlatformId): Platform {
  return PLATFORMS.find((p) => p.id === id) ?? PLATFORMS[0]!;
}
