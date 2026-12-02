/**
 * Prompt Engineering — local prompt engine data + generator.
 *
 * Generation is LOCAL and template-based (the reference screenshot says
 * "local prompt engine"): no external API, no AI key, nothing is sent
 * anywhere. Prompts are composed from per-category fragment libraries
 * (subjects, settings, details) combined with the chosen type, length,
 * style, lighting, camera angle and additional direction.
 *
 * Option lists are transcribed exactly from the owner's reference
 * screenshots of the Prompt Engine. Prompt Length options were
 * NOT supplied — Short / Medium / Detailed is an assumption pending
 * the owner's confirmation (see PROMPT_LENGTHS below).
 */

export const CATEGORIES = [
  "Animals",
  "Buildings and Architecture",
  "Business",
  "Drinks",
  "The Environment",
  "States of Mind",
  "Food",
  "Graphic Resources",
  "Hobbies and Leisure",
  "Industry",
  "Landscapes",
  "Lifestyle",
  "People",
  "Plants and Flowers",
  "Culture and Religion",
  "Science",
  "Social Issues",
  "Sports",
  "Technology",
  "Transport",
] as const;

export const TYPES = [
  "Photo",
  "Vector",
  "Illustration",
  "Video",
  "Isolated on White Background",
  "3D Icon on White Background",
  "Vector Icon",
] as const;

export const STYLES = [
  "Auto",
  "modern",
  "minimalist",
  "futuristic",
  "cinematic",
  "editorial",
  "luxury commercial",
  "professional",
  "clean design",
  "creative studio",
  "high end advertising",
] as const;

export const LIGHTINGS = [
  "Auto",
  "soft natural lighting",
  "dramatic cinematic lighting",
  "bright daylight",
  "golden hour glow",
  "studio softbox lighting",
  "moody shadow lighting",
  "high key studio light",
  "warm sunset tones",
  "cool technological glow",
  "diffused ambient lighting",
] as const;

export const CAMERA_ANGLES = [
  "Auto",
  "wide angle composition",
  "top down view",
  "macro detail shot",
  "eye level composition",
  "low angle perspective",
  "aerial drone shot",
  "symmetrical composition",
  "close up shot",
  "cinematic depth perspective",
  "isometric view",
] as const;

// ASSUMPTION (owner confirmation pending, 2026-12-02): the reference
// screenshot only showed "Detailed" selected for Prompt Length; the
// other options were never supplied. Short / Medium / Detailed is the
// natural set — change this array if the owner says otherwise.
export const PROMPT_LENGTHS = ["Short", "Medium", "Detailed"] as const;
export type PromptLength = (typeof PROMPT_LENGTHS)[number];

export interface PromptOptions {
  category: string;
  type: string;
  length: PromptLength;
  count: number;
  style: string;
  lighting: string;
  cameraAngle: string;
  additionalDirection: string;
}

interface CategoryFragments {
  subjects: string[];
  settings: string[];
  details: string[];
}

const CATEGORY_DATA: Record<string, CategoryFragments> = {
  Animals: {
    subjects: [
      "a red fox in autumn leaves",
      "a golden retriever puppy",
      "a Bengal tiger",
      "a hummingbird hovering near flowers",
      "a white horse running free",
      "a grey tabby cat",
    ],
    settings: [
      "in a misty forest at dawn",
      "on a sunny meadow",
      "in a wildlife sanctuary",
      "beside a calm lake",
    ],
    details: [
      "detailed fur texture",
      "sharp focused eyes",
      "natural wildlife behaviour",
      "soft bokeh background",
    ],
  },
  "Buildings and Architecture": {
    subjects: [
      "a modern glass skyscraper",
      "a historic brick townhouse",
      "a minimalist concrete villa",
      "a Gothic cathedral facade",
      "a colourful Mediterranean apartment block",
      "a wooden mountain cabin",
    ],
    settings: [
      "at blue hour in a city center",
      "under a clear sky",
      "on a quiet street at dusk",
      "surrounded by green gardens",
    ],
    details: [
      "clean geometric lines",
      "reflections on glass",
      "warm interior lights glowing",
      "dramatic perspective lines",
    ],
  },
  Business: {
    subjects: [
      "a confident businesswoman presenting charts",
      "a team handshake in a boardroom",
      "a startup team collaborating around a laptop",
      "a businessman in a tailored suit",
      "a modern office workspace",
      "a financial analyst reviewing graphs",
    ],
    settings: [
      "in a bright modern office",
      "in a glass-walled conference room",
      "at a corporate event",
      "on a rooftop terrace at sunset",
    ],
    details: [
      "professional attire",
      "laptops and documents on the desk",
      "city skyline through the window",
      "natural confident expressions",
    ],
  },
  Drinks: {
    subjects: [
      "a glass of iced coffee",
      "a colourful tropical cocktail",
      "a steaming cup of tea",
      "a bottle of sparkling water",
      "a fresh orange juice glass",
      "a craft beer glass",
    ],
    settings: [
      "on a wooden cafe table",
      "against a bright summer backdrop",
      "on a marble bar counter",
      "beside fresh fruit slices",
    ],
    details: [
      "condensation droplets on the glass",
      "vibrant colours",
      "fresh garnish",
      "soft refreshing mood",
    ],
  },
  "The Environment": {
    subjects: [
      "a lush rainforest canopy",
      "a melting glacier landscape",
      "a wind turbine on green hills",
      "a coral reef underwater scene",
      "a dense pine forest in fog",
      "a clean river flowing through rocks",
    ],
    settings: [
      "at golden sunrise",
      "under dramatic clouds",
      "in untouched wilderness",
      "during a light rain",
    ],
    details: [
      "rich natural colours",
      "sense of scale and depth",
      "pristine natural beauty",
      "environmental storytelling",
    ],
  },
  "States of Mind": {
    subjects: [
      "a person meditating peacefully",
      "a joyful child laughing",
      "a thoughtful woman looking out a window",
      "a calm man practicing yoga",
      "a focused student studying",
      "a relaxed couple watching the sunset",
    ],
    settings: [
      "in a quiet minimal room",
      "on a peaceful beach",
      "in soft morning light",
      "in a cosy home interior",
    ],
    details: [
      "genuine emotion",
      "calm and serene mood",
      "soft gentle expressions",
      "peaceful atmosphere",
    ],
  },
  Food: {
    subjects: [
      "a gourmet burger with melted cheese",
      "a fresh salad bowl",
      "a stack of fluffy pancakes with berries",
      "a bowl of steaming ramen",
      "a rustic pizza with basil",
      "a colourful fruit platter",
    ],
    settings: [
      "on a rustic wooden table",
      "in a bright modern kitchen",
      "on a marble surface",
      "at a street food market",
    ],
    details: [
      "steam rising gently",
      "fresh ingredients visible",
      "appetizing vibrant colours",
      "styled food photography",
    ],
  },
  "Graphic Resources": {
    subjects: [
      "a set of geometric shapes",
      "an abstract gradient background",
      "a minimal line pattern",
      "a collection of social media icons",
      "a decorative floral frame",
      "a modern infographic element set",
    ],
    settings: [
      "on a clean flat background",
      "in a bright studio layout",
      "arranged in a neat grid",
      "on a soft pastel backdrop",
    ],
    details: [
      "clean vector shapes",
      "balanced composition",
      "versatile design elements",
      "crisp edges",
    ],
  },
  "Hobbies and Leisure": {
    subjects: [
      "a person painting on canvas",
      "friends playing board games",
      "a guitarist performing live",
      "a reader with a book in a park",
      "a cyclist on a mountain trail",
      "a knitter working with colourful yarn",
    ],
    settings: [
      "in a cosy art studio",
      "on a sunny weekend afternoon",
      "in a lively living room",
      "outdoors in nature",
    ],
    details: [
      "relaxed joyful mood",
      "authentic candid moment",
      "creative energy",
      "warm lifestyle feel",
    ],
  },
  Industry: {
    subjects: [
      "a worker operating machinery",
      "a modern factory production line",
      "a welder with sparks flying",
      "an engineer inspecting equipment",
      "a warehouse with stacked goods",
      "a construction site at dawn",
    ],
    settings: [
      "inside a bright industrial hall",
      "on a large construction site",
      "in a high-tech plant",
      "at a busy logistics hub",
    ],
    details: [
      "safety gear and helmets",
      "industrial textures",
      "sense of scale",
      "dynamic working action",
    ],
  },
  Landscapes: {
    subjects: [
      "a mountain range at sunrise",
      "a tropical beach with palm trees",
      "a lavender field in bloom",
      "a desert dune landscape",
      "a waterfall in a green valley",
      "a snowy forest at dusk",
    ],
    settings: [
      "under a dramatic sky",
      "in the golden hour",
      "after a light rain",
      "on a clear crisp morning",
    ],
    details: [
      "layered depth",
      "vivid natural colours",
      "serene atmosphere",
      "epic scale",
    ],
  },
  Lifestyle: {
    subjects: [
      "a woman enjoying morning coffee",
      "a couple walking in a city park",
      "friends having a picnic",
      "a family cooking together",
      "a man jogging at sunrise",
      "a traveller with a backpack",
    ],
    settings: [
      "in a bright modern home",
      "on a sunny city street",
      "in a green park",
      "at a weekend market",
    ],
    details: [
      "authentic candid lifestyle",
      "warm natural light",
      "genuine smiles",
      "everyday moments",
    ],
  },
  People: {
    subjects: [
      "a portrait of a smiling elderly man",
      "a young woman in traditional dress",
      "a group of diverse friends",
      "a professional headshot of a man",
      "a child playing with a toy",
      "a dancer in motion",
    ],
    settings: [
      "against a neutral studio backdrop",
      "in natural outdoor light",
      "in a busy city square",
      "at home in soft window light",
    ],
    details: [
      "expressive eyes",
      "natural skin texture",
      "genuine emotion",
      "sharp focus on the face",
    ],
  },
  "Plants and Flowers": {
    subjects: [
      "a blooming red rose",
      "a field of sunflowers",
      "a potted monstera plant",
      "a cherry blossom branch",
      "a bouquet of wildflowers",
      "a green fern in a pot",
    ],
    settings: [
      "in soft morning light",
      "against a clean background",
      "in a bright garden",
      "on a wooden table",
    ],
    details: [
      "delicate petal details",
      "fresh green leaves",
      "soft dew drops",
      "vibrant natural colours",
    ],
  },
  "Culture and Religion": {
    subjects: [
      "a mosque at sunset",
      "a temple festival celebration",
      "a church interior with candles",
      "traditional dancers in colourful costume",
      "a monk in prayer",
      "a decorated Diwali diya lamp",
    ],
    settings: [
      "during a golden evening",
      "at a vibrant festival",
      "inside a historic sacred place",
      "in a joyful community gathering",
    ],
    details: [
      "respectful authentic representation",
      "rich cultural colours",
      "traditional details",
      "warm ceremonial light",
    ],
  },
  Science: {
    subjects: [
      "a scientist in a laboratory",
      "a DNA double helix model",
      "a telescope under a starry sky",
      "a microscope view of cells",
      "a robot arm in a lab",
      "a rocket launching",
    ],
    settings: [
      "in a modern research lab",
      "under a clear night sky",
      "in a high-tech facility",
      "on a clean white bench",
    ],
    details: [
      "precise technical details",
      "futuristic atmosphere",
      "clean scientific accuracy",
      "sense of discovery",
    ],
  },
  "Social Issues": {
    subjects: [
      "volunteers distributing food",
      "a community cleanup drive",
      "children studying in a rural school",
      "a doctor caring for a patient",
      "people planting trees together",
      "a charity fundraiser event",
    ],
    settings: [
      "in a local community center",
      "outdoors in a neighbourhood",
      "in a bright classroom",
      "at a public awareness event",
    ],
    details: [
      "hopeful positive mood",
      "real people and real stories",
      "authentic documentary feel",
      "human connection",
    ],
  },
  Sports: {
    subjects: [
      "a footballer kicking the ball",
      "a marathon runner at sunrise",
      "a surfer riding a wave",
      "a basketball player dunking",
      "a cyclist racing downhill",
      "a swimmer diving into a pool",
    ],
    settings: [
      "in a packed stadium",
      "on a sunny beach",
      "on a mountain trail",
      "in a bright sports arena",
    ],
    details: [
      "dynamic action frozen in time",
      "athletic energy",
      "sweat and determination",
      "dramatic motion",
    ],
  },
  Technology: {
    subjects: [
      "a futuristic smartphone",
      "a laptop with code on screen",
      "a smartwatch on a wrist",
      "a drone flying over a city",
      "a robot hand reaching out",
      "a VR headset user",
    ],
    settings: [
      "on a sleek desk setup",
      "in a dark tech studio",
      "against a futuristic backdrop",
      "in a modern workspace",
    ],
    details: [
      "sleek product design",
      "glowing screens",
      "clean futuristic mood",
      "sharp technical detail",
    ],
  },
  Transport: {
    subjects: [
      "a vintage red car",
      "a high-speed train",
      "a sailing boat on the sea",
      "a city bus at a stop",
      "a bicycle on a country road",
      "an airplane taking off",
    ],
    settings: [
      "on an open highway at sunset",
      "at a busy station",
      "on calm blue water",
      "in a city street at dusk",
    ],
    details: [
      "sleek design lines",
      "sense of motion",
      "dramatic sky",
      "realistic reflections",
    ],
  },
};

function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function pickNonAuto(options: readonly string[]): string {
  const rest = options.filter((o) => o !== "Auto");
  return pick(rest);
}

function resolve(value: string, options: readonly string[]): string {
  return value === "Auto" ? pickNonAuto(options) : value;
}

function capitalise(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function typeOpener(type: string): string {
  switch (type) {
    case "Vector":
      return "Flat vector illustration of";
    case "Illustration":
      return "Digital illustration of";
    case "Video":
      return "Cinematic video shot of";
    case "Isolated on White Background":
      return "Studio photograph of";
    case "3D Icon on White Background":
      return "3D rendered icon of";
    case "Vector Icon":
      return "Minimal vector icon of";
    default:
      return "Photograph of";
  }
}

function typeCloser(type: string): string {
  switch (type) {
    case "Isolated on White Background":
      return "isolated on a pure white background";
    case "3D Icon on White Background":
      return "3D icon style, isolated on a pure white background";
    case "Vector Icon":
      return "simple flat vector icon style, clean shapes, no background detail";
    case "Vector":
      return "flat vector style, bold shapes, clean colours";
    case "Illustration":
      return "detailed digital illustration style";
    case "Video":
      return "smooth cinematic motion, video still quality";
    default:
      return "high resolution photographic quality";
  }
}

/** Compose one prompt from the chosen options. */
function composePrompt(opts: PromptOptions, used: Set<string>): string {
  const data = CATEGORY_DATA[opts.category] ?? CATEGORY_DATA.Business;
  const style = resolve(opts.style, STYLES);
  const lighting = resolve(opts.lighting, LIGHTINGS);
  const angle = resolve(opts.cameraAngle, CAMERA_ANGLES);
  const direction = opts.additionalDirection.trim();

  // Try a few combinations so repeated generations stay distinct.
  for (let attempt = 0; attempt < 12; attempt++) {
    const subject = pick(data.subjects);
    const setting = pick(data.settings);
    const detail = pick(data.details);
    // detail2 must differ from detail — picking twice from the same small
    // list could repeat one phrase verbatim ("… and …" with the same words).
    let detail2 = pick(data.details);
    if (data.details.length > 1) {
      for (let guard = 0; detail2 === detail && guard < 10; guard++) {
        detail2 = pick(data.details);
      }
    }
    const opener = typeOpener(opts.type);
    const closer = typeCloser(opts.type);
    const directionSentence = direction
      ? ` ${capitalise(direction.replace(/\.+$/, ""))}.`
      : "";

    let text: string;
    if (opts.length === "Short") {
      text = `${opener} ${subject} ${setting}, ${style} style, ${lighting}, ${angle}, ${detail}, ${closer}.`;
    } else if (opts.length === "Medium") {
      text =
        `${opener} ${subject} ${setting}, showing ${detail}. ` +
        `Shot in a ${style} style with ${lighting} and a ${angle}, ${detail2}, ${closer}.`;
    } else {
      text =
        `${opener} ${subject} ${setting}, with ${detail} and ${detail2}. ` +
        `The composition uses a ${angle} to draw the eye to the main subject, ` +
        `while the ${style} styling keeps the scene polished and commercial. ` +
        `${capitalise(lighting)} shapes the mood, and the whole image is finished to ${closer}.`;
    }
    text += directionSentence;

    if (!used.has(text)) {
      used.add(text);
      return text;
    }
  }
  // Extremely unlikely fallback (all combinations exhausted): vary by index.
  const subject = pick(data.subjects);
  const text =
    `${typeOpener(opts.type)} ${subject} ${pick(data.settings)}, ${style} style, ${lighting}, ${angle}, ${pick(data.details)}, ${typeCloser(opts.type)}. Variation ${used.size + 1}.` +
    (direction ? ` ${capitalise(direction.replace(/\.+$/, ""))}.` : "");
  used.add(text);
  return text;
}

/** Generate `count` distinct prompts (count clamped to 1–20). */
export function generatePrompts(opts: PromptOptions): string[] {
  const count = Math.max(1, Math.min(20, Math.floor(opts.count) || 6));
  const used = new Set<string>();
  const out: string[] = [];
  for (let i = 0; i < count; i++) out.push(composePrompt(opts, used));
  return out;
}
