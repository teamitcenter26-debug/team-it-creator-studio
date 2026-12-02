/**
 * Platform mode switcher for the Metadata + Prompts page.
 * One shared selection drives both tabs: the Title Length slider's
 * default/max, the Keywords Count slider's default/range, the keyword
 * cap, and the platform-specific settings shown below the selector.
 * Order and logo tiles match the owner's CSVGen Pro screenshot
 * (2026-11-30): General first, then the seven marketplaces.
 */

export type PlatformId =
  | "general"
  | "adobe"
  | "shutterstock"
  | "freepik"
  | "vecteezy"
  | "pond5"
  | "depositphotos"
  | "dreamstime";

/** How the platform's logo tile is drawn (owner's screenshot, 2026-11-30). */
export type PlatformLogo =
  | { kind: "sparkle" } // General: cyan sparkle on a dark tile
  | { kind: "adobe" } // Adobe Stock: black tile, white "St"
  | { kind: "letter"; bg: string; letter: string } // white letter on a coloured circle
  | { kind: "circle"; path: string; bg: string; fg: string } // glyph in fg on a bg circle
  | { kind: "glyph"; path: string; color: string }; // glyph in color on a light tile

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
  /** Logo tile artwork. */
  logo: PlatformLogo;
};

export const PLATFORMS: Platform[] = [
  {
    id: "general",
    name: "General",
    titleMax: 100,
    titleDefault: 70,
    kwMin: 30,
    kwMax: 50,
    kwDefault: 30,
    keywordCap: 50,
    note: "General rules \u2014 titles up to 100 characters and up to 50 keywords.",
    logo: { kind: "sparkle" },
  },
  {
    id: "adobe",
    name: "Adobe Stock",
    titleMax: 200,
    titleDefault: 70,
    kwMin: 30,
    kwMax: 49,
    kwDefault: 30,
    keywordCap: 49,
    note: "Adobe Stock allows 49 keywords and titles up to 200 characters. Check the IP Risk Checker below before submitting.",
    logo: { kind: "adobe" },
  },
  {
    id: "shutterstock",
    name: "Shutterstock",
    titleMax: 200,
    titleDefault: 70,
    kwMin: 30,
    kwMax: 50,
    kwDefault: 30,
    keywordCap: 50,
    note: "Shutterstock allows 50 keywords and titles up to 200 characters.",
    logo: { kind: "circle", path: "M9.839 18.761h5.313a1.53 1.53 0 0 0 1.527-1.528v-5.76h5.237v5.76A6.767 6.767 0 0 1 15.152 24H9.839v-5.239M14.16 5.237H8.85a1.53 1.53 0 0 0-1.53 1.527v5.761H2.085V6.764A6.763 6.763 0 0 1 8.85 0h5.31v5.237Z", bg: "#EE2C24", fg: "#FFFFFF" },
  },
  {
    id: "freepik",
    name: "Freepik",
    titleMax: 200,
    titleDefault: 70,
    kwMin: 30,
    kwMax: 50,
    kwDefault: 30,
    keywordCap: 50,
    note: "Freepik is keyword-first \u2014 up to 50 keywords and titles up to 200 characters.",
    logo: { kind: "glyph", path: "M4.315 6.939c-.702.702-1.204 1.505-1.706 2.308l-.702-.402c-.1-.401-.602-.702-1.004-.702-.602.1-.903.502-.903 1.104 0 .501.502.903 1.004.803.1 0 .2 0 .3-.1l.703.4c-.401.904-.702 1.807-.803 2.81l1.204.201c.402-2.107 1.305-4.014 2.81-5.52Zm12.544 7.626c-1.204 0-2.107-1.003-2.107-2.107 0-1.204 1.004-2.107 2.107-2.107 1.205 0 2.108 1.003 2.108 2.107 0 1.204-.903 2.107-2.108 2.107zm-7.325 1.506a2.912 2.912 0 0 1-2.91-2.91c0-1.707 1.304-3.011 2.91-3.011a2.912 2.912 0 0 1 2.91 2.91c0 1.606-1.305 3.01-2.91 3.01zm3.311-10.337a9.422 9.422 0 0 0-9.433 9.434c0 .702.1 1.304.2 2.007 1.004.802 4.216 1.405 8.33 1.204 4.516-.301 8.23-1.505 10.437-3.412 0-.301 0-.602-.1-.903-.603-4.817-4.617-8.33-9.434-8.33Zm-.803 13.749c-.602 0-1.204.1-1.806.1-1.405 0-2.71-.1-3.914-.3-.602-.101-1.304-.302-2.007-.503 1.606 2.91 4.817 4.918 8.43 4.918 4.415 0 8.229-3.011 9.232-7.125a16.828 16.828 0 0 1-3.813 1.806c-1.806.602-3.914 1.003-6.122 1.104zM23.182 7.34c.501-.1.903-.502.803-1.104-.1-.502-.502-.903-1.004-.803-.502.1-.803.502-.803 1.004l-.702.602c-.703-.703-1.405-1.305-2.208-1.806l-.602 1.003a11.225 11.225 0 0 1 4.014 4.616l1.104-.501c-.402-.904-.903-1.706-1.505-2.51l.602-.601c.1.1.2.1.3.1zM12.845 3.326h-.803l-.1-1.004c.301-.2.502-.602.401-1.003-.1-.602-.602-1.104-1.204-1.004-.602.1-1.003.602-1.003 1.305.1.401.3.702.602.903l.1 1.004c-1.104.2-2.208.501-3.211 1.003l.502 1.104a10.425 10.425 0 0 1 4.616-1.104c.803 0 1.505.1 2.308.301l.2-1.204c-.702-.2-1.505-.301-2.408-.301Z", color: "#1273EB" },
  },
  {
    id: "vecteezy",
    name: "Vecteezy",
    titleMax: 100,
    titleDefault: 70,
    kwMin: 30,
    kwMax: 50,
    kwDefault: 30,
    keywordCap: 50,
    note: "General rules apply for now \u2014 titles up to 100 characters and up to 50 keywords.",
    logo: { kind: "letter", bg: "#F97316", letter: "V" },
  },
  {
    id: "pond5",
    name: "Pond5",
    titleMax: 100,
    titleDefault: 70,
    kwMin: 30,
    kwMax: 50,
    kwDefault: 30,
    keywordCap: 50,
    note: "General rules apply for now \u2014 titles up to 100 characters and up to 50 keywords.",
    logo: { kind: "circle", path: "M21.504 11.385h.755c.92 0 1.747.286 1.741 1.388 0 1.047-.932 1.412-1.717 1.412-.993 0-1.75-.359-1.754-1.37v-.14h.944v.14c0 .384.442.53.798.53.233 0 .784-.085.784-.572.006-.475-.508-.572-.797-.572h-1.644V9.875h3.146v.853h-2.256Zm-4.167 2.745h-1.76V9.87h1.76c1.478 0 2.134.985 2.134 2.1 0 1.113-.632 2.16-2.134 2.16zm0-3.402h-.816v2.526h.816c.932 0 1.19-.682 1.19-1.297 0-.615-.295-1.23-1.19-1.23zm-6.055 1.14v2.262h-.955V9.81l.134-.023 2.598 2.33V9.869h.957v4.333l-.1.017-2.634-2.351zm-4.431 2.367c-1.374 0-2.319-.848-2.319-2.235 0-1.388.945-2.235 2.319-2.235 1.373 0 2.318.847 2.318 2.235 0 1.387-.944 2.234-2.318 2.234zm0-3.618c-.816 0-1.38.61-1.38 1.382 0 .798.564 1.376 1.38 1.376.834 0 1.38-.584 1.38-1.376 0-.779-.546-1.382-1.38-1.382zm-4.827 2.308h-.587v-.87h.587c.46 0 .686-.299.686-.64 0-.34-.232-.645-.686-.645H.957v3.36H0V9.87h2.024c1.097 0 1.642.705 1.642 1.527 0 .852-.552 1.516-1.643 1.528z", bg: "#000000", fg: "#FFFFFF" },
  },
  {
    id: "depositphotos",
    name: "Depositphotos",
    titleMax: 100,
    titleDefault: 70,
    kwMin: 30,
    kwMax: 50,
    kwDefault: 30,
    keywordCap: 50,
    note: "General rules apply for now \u2014 titles up to 100 characters and up to 50 keywords.",
    logo: { kind: "glyph", path: "M12 24c5.119 0 9.061-3.942 9.061-9.06S17.119 5.88 12 5.88c-5.117 0-9.059 3.942-9.059 9.06S6.883 24 12 24Zm0-5.598c-1.954 0-3.461-1.508-3.461-3.462 0-1.955 1.507-3.462 3.461-3.462 1.955 0 3.462 1.507 3.462 3.462 0 1.954-1.507 3.462-3.462 3.462Zm2.634-12.241h6.161V0h-6.161v6.161Z", color: "#F97316" },
  },
  {
    id: "dreamstime",
    name: "Dreamstime",
    titleMax: 200,
    titleDefault: 70,
    kwMin: 30,
    kwMax: 50,
    kwDefault: 30,
    keywordCap: 50,
    note: "Dreamstime allows 50 keywords and titles up to 200 characters.",
    logo: { kind: "glyph", path: "M21.532 5.153C16.952-1.604 7.118-.402 2.764 4.628.586 7.105-.241 10.558.059 13.711c.3 2.478 1.201 4.73 2.478 6.231 3.378 4.13 9.234 4.58 13.063 1.953 5.405-3.755 5.03-9.834 2.102-13.214-5.255-6.006-14.264-.075-10.885 6.757.825 1.65 2.7 2.552 4.429 2.552 2.402 0 4.279-2.852 3.153-4.579-1.126-1.802-3.078 0-2.253 1.35.676 1.052-.75 1.653-1.35 1.503-1.577-.376-2.329-2.553-1.802-4.354.45-1.577 2.1-2.628 3.678-2.553 2.177.15 4.58 1.877 4.354 5.63-.525 6.082-8.484 7.208-11.636 2.853-4.955-6.982.9-16.366 9.835-13.513 4.58 1.5 7.958 6.907 5.855 12.688-.825 2.177-1.275 3.002-1.35 3.754-.377 2.777 8.408-5.856 1.8-15.617z", color: "#50A901" },
  },
];

export const DEFAULT_PLATFORM: PlatformId = "general";

export function getPlatform(id: PlatformId): Platform {
  return PLATFORMS.find((p) => p.id === id) ?? PLATFORMS[0]!;
}
