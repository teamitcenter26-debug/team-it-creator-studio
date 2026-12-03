/**
 * Event Calendar data — Team IT Creator Studio.
 *
 * The 2026 events below were transcribed from the owner's reference
 * screenshot of the Event Calendar (2026 master event map,
 * 58 events). Nothing was invented: every title, date, score, lead,
 * market, keyword, angle and avoid-list entry comes from that
 * screenshot. Two quirks in the source data are kept as-is:
 *  - International Women's Day lists "international women's day"
 *    twice in its keyword stack.
 *  - The Singles' Day region code badge reads "11".
 *
 * 2027–2030 reuse the same 58 events with year-adjusted dates.
 * Fixed-date events keep their month/day. Movable events use the
 * real dates for that year (Umm al-Qura for Ramadan/Eids — observed
 * dates can move by a day after moon sighting; Western Easter;
 * Hindu lunar dates for New Delhi; the Munich Oktoberfest rule).
 * Scores, leads, markets, keywords, angles and avoid-lists stay the
 * same as 2026. 2030 has a second Ramadan starting 26 December —
 * the model keeps one Ramadan event per year, so that second start
 * is not a separate card.
 *
 * Filter lists (owner, 2026-12-02, final):
 *  - AUDIENCE: All audiences, General, National Days, Christian,
 *    Muslim, Hindu, Jesus, All Religion. "Jesus" = events about
 *    Jesus (Good Friday, Easter Sunday, Christmas Day). "All
 *    Religion" = every religious event (Muslim, Christian, Hindu,
 *    Jewish/Hanukkah, Jesus). "National Days" = country national
 *    observances. Everything else is "General".
 *  - REGION: All regions + every region label shown on the
 *    screenshot's cards (Global, Bangladesh, United States, Europe,
 *    East Asia, South Asia, Latin America, Global Muslim Community,
 *    Global Christian, Global Christian / Retail, Global Retail,
 *    Global Jewish, Retail Calendar, Europe / Commonwealth,
 *    East Asia / Ecommerce).
 *  - CATEGORY: All categories, Holiday, Retail, Seasonal, Awareness,
 *    Cultural, Lifestyle.
 */

export type AudienceTag =
  | "General"
  | "National Days"
  | "Christian"
  | "Muslim"
  | "Hindu"
  | "Jesus"
  | "All Religion";

export type EventCategory =
  | "Holiday"
  | "Retail"
  | "Seasonal"
  | "Awareness"
  | "Cultural"
  | "Lifestyle";

export type Demand = "Hero event" | "High value" | "Steady demand";
export type DateKind = "Fixed date" | "Calculated date" | "Tentative date";

export const EVENT_YEARS = [2026, 2027, 2028, 2029, 2030];

export const AUDIENCE_OPTIONS: ("All audiences" | AudienceTag)[] = [
  "All audiences",
  "General",
  "National Days",
  "Christian",
  "Muslim",
  "Hindu",
  "Jesus",
  "All Religion",
];

export const CATEGORY_OPTIONS: ("All categories" | EventCategory)[] = [
  "All categories",
  "Holiday",
  "Retail",
  "Seasonal",
  "Awareness",
  "Cultural",
  "Lifestyle",
];

export const TRENDING_KEYWORDS_2026 = [
  "copy space",
  "celebration",
  "gift",
  "family celebration",
  "education",
  "tribute",
  "checkout",
  "community",
  "flowers",
  "luxury",
  "lantern",
  "history",
];

export interface CalendarEventBase {
  id: string;
  title: string;
  /** Short code badge shown beside the date, as on the screenshot. */
  code: string;
  /** Region label shown on the card (3rd badge). */
  regionLabel: string;
  category: EventCategory;
  dateKind: DateKind;
  demand: Demand;
  /** 2026 start month/day. */
  month: number;
  day: number;
  /** 2026 end month/day for multi-day events. */
  endMonth?: number;
  endDay?: number;
  description: string;
  score: number;
  shootLead: number;
  uploadLead: number;
  markets: string[];
  keywords: string[];
  angles: string[];
  avoid: string[];
  audiences: AudienceTag[];
  /** Key into MOVABLE_DATES, or "fixed". */
  dateRule: string;
}

export interface CalendarEvent extends CalendarEventBase {
  year: number;
  startDate: Date;
  endDate: Date;
  dateLabel: string;
}

interface MovableDate {
  month: number;
  day: number;
  endMonth?: number;
  endDay?: number;
  /** 1 when the end date falls in the next calendar year. */
  endYearOffset?: number;
}

/**
 * Real dates for movable events, 2027–2030 (verified by web search,
 * 2026-12-02). 2026 values are the screenshot's own dates.
 */
const MOVABLE_DATES: Record<string, Record<number, MovableDate>> = {
  ramadan: {
    2027: { month: 2, day: 8 },
    2028: { month: 1, day: 28 },
    2029: { month: 1, day: 16 },
    2030: { month: 1, day: 5 },
  },
  "eid-fitr": {
    2027: { month: 3, day: 9 },
    2028: { month: 2, day: 26 },
    2029: { month: 2, day: 14 },
    2030: { month: 2, day: 4 },
  },
  "eid-adha": {
    2027: { month: 5, day: 16 },
    2028: { month: 5, day: 5 },
    2029: { month: 4, day: 24 },
    2030: { month: 4, day: 13 },
  },
  easter: {
    2027: { month: 3, day: 28 },
    2028: { month: 4, day: 16 },
    2029: { month: 4, day: 1 },
    2030: { month: 4, day: 21 },
  },
  "good-friday": {
    2027: { month: 3, day: 26 },
    2028: { month: 4, day: 14 },
    2029: { month: 3, day: 30 },
    2030: { month: 4, day: 19 },
  },
  "lunar-new-year": {
    2027: { month: 2, day: 6 },
    2028: { month: 1, day: 26 },
    2029: { month: 2, day: 13 },
    2030: { month: 2, day: 3 },
  },
  holi: {
    2027: { month: 3, day: 22 },
    2028: { month: 3, day: 11 },
    2029: { month: 3, day: 1 },
    2030: { month: 3, day: 20 },
  },
  diwali: {
    2027: { month: 10, day: 29 },
    2028: { month: 10, day: 17 },
    2029: { month: 11, day: 5 },
    2030: { month: 10, day: 26 },
  },
  hanukkah: {
    2027: { month: 12, day: 24, endMonth: 1, endDay: 1, endYearOffset: 1 },
    2028: { month: 12, day: 12, endMonth: 12, endDay: 20 },
    2029: { month: 12, day: 1, endMonth: 12, endDay: 9 },
    2030: { month: 12, day: 20, endMonth: 12, endDay: 28 },
  },
  mlk: {
    2027: { month: 1, day: 18 },
    2028: { month: 1, day: 17 },
    2029: { month: 1, day: 15 },
    2030: { month: 1, day: 21 },
  },
  memorial: {
    2027: { month: 5, day: 31 },
    2028: { month: 5, day: 29 },
    2029: { month: 5, day: 28 },
    2030: { month: 5, day: 27 },
  },
  "mothers-day": {
    2027: { month: 5, day: 9 },
    2028: { month: 5, day: 14 },
    2029: { month: 5, day: 13 },
    2030: { month: 5, day: 12 },
  },
  "fathers-day": {
    2027: { month: 6, day: 20 },
    2028: { month: 6, day: 18 },
    2029: { month: 6, day: 17 },
    2030: { month: 6, day: 16 },
  },
  "labor-day": {
    2027: { month: 9, day: 6 },
    2028: { month: 9, day: 4 },
    2029: { month: 9, day: 3 },
    2030: { month: 9, day: 2 },
  },
  thanksgiving: {
    2027: { month: 11, day: 25 },
    2028: { month: 11, day: 23 },
    2029: { month: 11, day: 22 },
    2030: { month: 11, day: 28 },
  },
  "black-friday": {
    2027: { month: 11, day: 26 },
    2028: { month: 11, day: 24 },
    2029: { month: 11, day: 23 },
    2030: { month: 11, day: 29 },
  },
  "small-business-saturday": {
    2027: { month: 11, day: 27 },
    2028: { month: 11, day: 25 },
    2029: { month: 11, day: 24 },
    2030: { month: 11, day: 30 },
  },
  "cyber-monday": {
    2027: { month: 11, day: 29 },
    2028: { month: 11, day: 27 },
    2029: { month: 11, day: 26 },
    2030: { month: 12, day: 2 },
  },
  "giving-tuesday": {
    2027: { month: 11, day: 30 },
    2028: { month: 11, day: 28 },
    2029: { month: 11, day: 27 },
    2030: { month: 12, day: 3 },
  },
  oktoberfest: {
    2027: { month: 9, day: 18, endMonth: 10, endDay: 3 },
    2028: { month: 9, day: 16, endMonth: 10, endDay: 3 },
    2029: { month: 9, day: 22, endMonth: 10, endDay: 7 },
    2030: { month: 9, day: 21, endMonth: 10, endDay: 6 },
  },
};

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export const MONTH_SHORT = [
  "JAN", "FEB", "MAR", "APR", "MAY", "JUN",
  "JUL", "AUG", "SEP", "OCT", "NOV", "DEC",
];

function formatDateLabel(
  year: number,
  month: number,
  day: number,
  endMonth?: number,
  endDay?: number,
  endYearOffset?: number,
): string {
  const start = `${MONTH_NAMES[month - 1]} ${day}, ${year}`;
  if (endMonth === undefined || endDay === undefined) return start;
  const endYear = year + (endYearOffset ?? 0);
  if (endMonth === month && endYear === year) return `${start} – ${endDay}`;
  return `${start} – ${MONTH_NAMES[endMonth - 1]} ${endDay}, ${endYear}`;
}

/** The 58 events of 2026, transcribed from the owner's screenshot. */
export const EVENTS_2026: CalendarEventBase[] = [
  {
    id: "new-years-day", title: "New Year's Day", code: "GL", regionLabel: "Global",
    category: "Holiday", dateKind: "Fixed date", demand: "Hero event",
    month: 1, day: 1,
    description: "Fresh starts, planners, resolutions, productivity, champagne, and clean minimalist visuals sell strongly.",
    score: 95, shootLead: 35, uploadLead: 24,
    markets: ["editorial-lite", "lifestyle", "retail", "social"],
    keywords: ["new year", "resolution", "fresh start", "goal setting", "planner", "copy space", "minimal", "celebration", "countdown", "confetti"],
    angles: ["desk reset", "midnight celebration", "goal planner flat lay"],
    avoid: ["generic fireworks only", "blurry party snapshots", "text-heavy posters"],
    audiences: ["General"], dateRule: "fixed",
  },
  {
    id: "mlk-day", title: "Martin Luther King Jr. Day", code: "US", regionLabel: "United States",
    category: "Awareness", dateKind: "Calculated date", demand: "Steady demand",
    month: 1, day: 19,
    description: "Use respectful civic, diversity, education, and equality concepts rather than literal quote graphics.",
    score: 74, shootLead: 18, uploadLead: 14,
    markets: ["editorial", "education", "social"],
    keywords: ["martin luther king day", "civil rights", "equality", "unity", "diversity", "community", "education", "respect", "inclusion", "american history"],
    angles: ["classroom discussion", "multigenerational community", "peaceful civic symbolism"],
    avoid: ["cheap quote cards", "overly political memes", "historical inaccuracies"],
    audiences: ["National Days"], dateRule: "mlk",
  },
  {
    id: "valentines-day", title: "Valentine's Day", code: "GL", regionLabel: "Global",
    category: "Retail", dateKind: "Fixed date", demand: "Hero event",
    month: 2, day: 14,
    description: "One of the strongest commerce windows for gifts, florals, couple lifestyle, and self-love concepts.",
    score: 97, shootLead: 28, uploadLead: 18,
    markets: ["retail", "social", "lifestyle", "food"],
    keywords: ["valentine's day", "love", "romance", "gift", "heart", "date night", "pink background", "copy space", "flowers", "couple"],
    angles: ["rose flat lay", "couple at cafe", "self-care gift box"],
    avoid: ["cheap heart icons only", "oversaturated red overload", "awkward staged poses"],
    audiences: ["General"], dateRule: "fixed",
  },
  {
    id: "lunar-new-year", title: "Lunar New Year", code: "EA", regionLabel: "East Asia",
    category: "Cultural", dateKind: "Fixed date", demand: "Hero event",
    month: 2, day: 17,
    description: "Highly commercial for family reunion, red-and-gold styling, gifting, food, and zodiac-inspired stock concepts.",
    score: 94, shootLead: 30, uploadLead: 20,
    markets: ["retail", "lifestyle", "travel", "food"],
    keywords: ["lunar new year", "spring festival", "red envelope", "family reunion", "zodiac", "asian celebration", "lantern", "prosperity", "lucky money", "festive table"],
    angles: ["family dinner", "red packet flat lay", "festive doorway decor"],
    avoid: ["mixing unrelated cultures", "wrong zodiac signage", "low-detail clip art"],
    audiences: ["General"], dateRule: "lunar-new-year",
  },
  {
    id: "ramadan-begins", title: "Ramadan Begins", code: "MW", regionLabel: "Global Muslim Community",
    category: "Holiday", dateKind: "Tentative date", demand: "Hero event",
    month: 2, day: 18,
    description: "Very strong for lanterns, prayer, generosity, family iftar, Islamic decor, and premium food photography.",
    score: 92, shootLead: 24, uploadLead: 16,
    markets: ["food", "lifestyle", "retail", "social"],
    keywords: ["ramadan", "iftar", "suhoor", "lantern", "crescent moon", "islamic decor", "dates fruit", "prayer", "family dinner", "charity"],
    angles: ["iftar table", "lantern product shot", "hands in prayer"],
    avoid: ["religious inaccuracies", "mixed faith symbols", "stereotyped costumes"],
    audiences: ["Muslim", "All Religion"], dateRule: "ramadan",
  },
  {
    id: "mother-language-day", title: "International Mother Language Day / Shaheed Dibosh", code: "BD", regionLabel: "Bangladesh",
    category: "Cultural", dateKind: "Fixed date", demand: "High value",
    month: 2, day: 21,
    description: "Strong for Bangladesh culture, Bengali language identity, education, flowers at Shaheed Minar, and respectful editorial-style stock concepts.",
    score: 82, shootLead: 18, uploadLead: 12,
    markets: ["editorial-lite", "education", "cultural", "social"],
    keywords: ["international mother language day", "shaheed dibosh", "bangla language", "bangladesh", "21 february", "shaheed minar", "bengali culture", "language movement", "tribute flowers", "heritage"],
    angles: ["flowers at memorial", "bengali typography concept", "students honoring language martyrs"],
    avoid: ["political distortion", "wrong memorial details", "festival-like styling for a solemn event"],
    audiences: ["National Days"], dateRule: "fixed",
  },
  {
    id: "spring-cleaning", title: "Spring Cleaning Campaign", code: "RT", regionLabel: "Retail Calendar",
    category: "Seasonal", dateKind: "Fixed date", demand: "High value",
    month: 3, day: 1, endMonth: 4, endDay: 15,
    description: "Excellent for home organization, eco cleaners, before-and-after content, and practical service imagery.",
    score: 83, shootLead: 21, uploadLead: 14,
    markets: ["home", "retail", "service", "social"],
    keywords: ["spring cleaning", "home organization", "declutter", "clean home", "storage", "before after", "eco cleaning", "laundry", "kitchen reset", "minimal home"],
    angles: ["organized pantry", "cleaning supplies flat lay", "family declutter moment"],
    avoid: ["messy over-filtered snapshots", "unsafe cleaning visuals", "crowded compositions"],
    audiences: ["General"], dateRule: "fixed",
  },
  {
    id: "holi", title: "Holi", code: "IN", regionLabel: "South Asia",
    category: "Cultural", dateKind: "Fixed date", demand: "High value",
    month: 3, day: 3,
    description: "Color explosion imagery performs well, but the strongest files also show joy, friendship, and authentic cultural context.",
    score: 88, shootLead: 22, uploadLead: 15,
    markets: ["travel", "lifestyle", "social", "editorial-lite"],
    keywords: ["holi", "festival of colors", "gulal", "spring festival", "india celebration", "vibrant powder", "friends", "traditional clothing", "joyful portrait", "outdoor"],
    angles: ["powder throw action", "hands with pigment", "festival portrait"],
    avoid: ["random colored smoke", "inauthentic wardrobe", "messy low-shutter blur"],
    audiences: ["Hindu", "All Religion"], dateRule: "holi",
  },
  {
    id: "womens-day", title: "International Women's Day", code: "GL", regionLabel: "Global",
    category: "Awareness", dateKind: "Fixed date", demand: "High value",
    month: 3, day: 8,
    description: "Business leadership, entrepreneurship, healthcare, STEM, and community visuals convert better than slogan-only art.",
    score: 89, shootLead: 18, uploadLead: 14,
    markets: ["business", "education", "social", "editorial-lite"],
    keywords: ["international women's day", "women leadership", "empowerment", "female entrepreneur", "diverse team", "startup", "confidence", "workspace", "mentor", "international women's day"],
    angles: ["founder portrait", "women in STEM", "community support group"],
    avoid: ["tokenism", "only pink graphics", "empty quote posters"],
    audiences: ["General"], dateRule: "fixed",
  },
  {
    id: "bangabandhu-birthday", title: "Birth Anniversary of Bangabandhu and National Children's Day", code: "BD", regionLabel: "Bangladesh",
    category: "Cultural", dateKind: "Fixed date", demand: "Steady demand",
    month: 3, day: 17,
    description: "Useful for education, children, remembrance, flowers, portraits, and Bangladesh national tribute content.",
    score: 76, shootLead: 14, uploadLead: 10,
    markets: ["editorial-lite", "education", "social", "cultural"],
    keywords: ["bangabandhu birthday", "national children's day", "17 march", "bangladesh", "tribute", "children", "flowers", "education", "portrait", "history"],
    angles: ["school tribute", "children and flowers", "clean national remembrance layout"],
    avoid: ["incorrect dates", "overly political propaganda", "generic party styling"],
    audiences: ["National Days"], dateRule: "fixed",
  },
  {
    id: "st-patricks-day", title: "St. Patrick's Day", code: "US", regionLabel: "United States",
    category: "Cultural", dateKind: "Fixed date", demand: "Steady demand",
    month: 3, day: 17,
    description: "Lifestyle, pub, green fashion, and festive food scenes perform better than flat icon-only illustrations.",
    score: 76, shootLead: 18, uploadLead: 12,
    markets: ["food", "lifestyle", "retail"],
    keywords: ["st patrick's day", "irish", "green celebration", "lucky", "shamrock", "pub", "beer", "green outfit", "parade", "festive food"],
    angles: ["green table setting", "friends in pub", "shamrock craft flat lay"],
    avoid: ["cheap mascot art", "cultural clichés", "random green objects"],
    audiences: ["General"], dateRule: "fixed",
  },
  {
    id: "eid-al-fitr", title: "Eid al-Fitr", code: "MW", regionLabel: "Global Muslim Community",
    category: "Holiday", dateKind: "Tentative date", demand: "Hero event",
    month: 3, day: 20,
    description: "Family celebration, gift exchange, elegant desserts, fashion, and premium Islamic decor can perform extremely well.",
    score: 94, shootLead: 24, uploadLead: 18,
    markets: ["food", "retail", "lifestyle", "social"],
    keywords: ["eid al fitr", "eid mubarak", "family celebration", "gift box", "traditional sweets", "crescent", "festive table", "modest fashion", "lantern", "gold decor"],
    angles: ["dessert close-up", "gift exchange", "family dining table"],
    avoid: ["religious spelling errors", "mixing eid with christmas props", "cartoon-only approach"],
    audiences: ["Muslim", "All Religion"], dateRule: "eid-fitr",
  },
  {
    id: "genocide-day", title: "Bangladesh Genocide Day / Black Night", code: "BD", regionLabel: "Bangladesh",
    category: "Awareness", dateKind: "Fixed date", demand: "Steady demand",
    month: 3, day: 25,
    description: "Relevant for respectful remembrance, historical education, memorial flowers, and Bangladeshi editorial-style observance content.",
    score: 72, shootLead: 14, uploadLead: 10,
    markets: ["editorial-lite", "education", "social"],
    keywords: ["bangladesh genocide day", "black night", "25 march", "bangladesh remembrance", "history", "tribute", "candle", "memorial", "education", "solemn"],
    angles: ["candle tribute", "memorial flowers", "history concept layout"],
    avoid: ["graphic violence", "historical inaccuracies", "festive styling"],
    audiences: ["National Days"], dateRule: "fixed",
  },
  {
    id: "independence-day-bd", title: "Bangladesh Independence Day", code: "BD", regionLabel: "Bangladesh",
    category: "Holiday", dateKind: "Fixed date", demand: "High value",
    month: 3, day: 26,
    description: "Important for Bangladesh-themed patriotic visuals, flag concepts, civic remembrance, school programs, and editorial-friendly content.",
    score: 84, shootLead: 18, uploadLead: 12,
    markets: ["editorial-lite", "education", "social", "cultural"],
    keywords: ["bangladesh independence day", "26 march", "bangladesh flag", "patriotism", "national day", "dhaka", "green red", "freedom", "civic tribute", "history"],
    angles: ["flag detail", "school celebration", "clean patriotic flat lay"],
    avoid: ["wrong flag proportions", "mixing victory day details", "cheap celebratory clip art"],
    audiences: ["National Days"], dateRule: "fixed",
  },
  {
    id: "good-friday", title: "Good Friday", code: "CR", regionLabel: "Global Christian",
    category: "Holiday", dateKind: "Calculated date", demand: "Steady demand",
    month: 4, day: 3,
    description: "Keep the tone respectful, symbolic, and clean for church, prayer, and reflection-oriented buyers.",
    score: 73, shootLead: 14, uploadLead: 10,
    markets: ["editorial-lite", "social", "religious"],
    keywords: ["good friday", "holy week", "prayer", "cross", "reflection", "church", "faith", "quiet", "candle", "worship"],
    angles: ["church interior", "candle and bible", "hands in prayer"],
    avoid: ["graphic imagery", "irreverent styling", "mixed religious iconography"],
    audiences: ["Jesus", "Christian", "All Religion"], dateRule: "good-friday",
  },
  {
    id: "easter-sunday", title: "Easter Sunday", code: "CR", regionLabel: "Global Christian",
    category: "Holiday", dateKind: "Calculated date", demand: "Hero event",
    month: 4, day: 5,
    description: "Family brunch, eggs, pastel decor, spring florals, and children activities are strong commercial themes.",
    score: 91, shootLead: 24, uploadLead: 16,
    markets: ["food", "lifestyle", "retail", "social"],
    keywords: ["easter", "easter eggs", "spring brunch", "pastel decor", "family tradition", "bunny", "basket", "garden", "flower arrangement", "copy space"],
    angles: ["egg decorating", "pastel brunch table", "outdoor family hunt"],
    avoid: ["only cartoon bunnies", "dark moody treatment", "crowded patterns with no copy space"],
    audiences: ["Jesus", "Christian", "All Religion"], dateRule: "easter",
  },
  {
    id: "pohela-boishakh", title: "Pohela Boishakh", code: "BD", regionLabel: "Bangladesh",
    category: "Cultural", dateKind: "Fixed date", demand: "High value",
    month: 4, day: 14,
    description: "Excellent for Bengali new year culture, traditional clothing, fairs, rural crafts, food, red-white styling, and festive Bangladesh travel content.",
    score: 86, shootLead: 20, uploadLead: 14,
    markets: ["cultural", "travel", "food", "lifestyle", "social"],
    keywords: ["pohela boishakh", "bangla new year", "bengali new year", "bangladesh festival", "14 april", "mangal shobhajatra", "red white", "panta ilish", "folk art", "fair"],
    angles: ["festive outfit portrait", "folk craft flat lay", "bangla new year food styling"],
    avoid: ["mixing indian and bangladeshi cues carelessly", "low-detail costume styling", "wrong date labels"],
    audiences: ["National Days"], dateRule: "fixed",
  },
  {
    id: "earth-day", title: "Earth Day", code: "GL", regionLabel: "Global",
    category: "Awareness", dateKind: "Fixed date", demand: "High value",
    month: 4, day: 22,
    description: "Sustainability, climate action, green products, recycling, and eco lifestyle imagery remain dependable buyers' topics.",
    score: 87, shootLead: 18, uploadLead: 12,
    markets: ["editorial-lite", "brand", "retail", "education"],
    keywords: ["earth day", "sustainability", "eco", "green living", "recycling", "renewable energy", "planting", "reusable", "climate action", "nature"],
    angles: ["eco products flat lay", "community planting", "clean energy lifestyle"],
    avoid: ["plastic-looking fake eco scenes", "empty globe icons only", "vague background art"],
    audiences: ["General"], dateRule: "fixed",
  },
  {
    id: "graduation-season", title: "Graduation Season", code: "US", regionLabel: "United States",
    category: "Seasonal", dateKind: "Fixed date", demand: "High value",
    month: 5, day: 1, endMonth: 6, endDay: 30,
    description: "Education, family pride, student milestones, and career transition visuals have a dependable annual market.",
    score: 82, shootLead: 30, uploadLead: 20,
    markets: ["education", "lifestyle", "social"],
    keywords: ["graduation", "student success", "cap and gown", "education milestone", "campus", "family pride", "certificate", "university", "career start", "celebration"],
    angles: ["graduate portrait", "family hug", "cap toss with copy space"],
    avoid: ["fake diploma text", "dated gowns", "stiff studio poses"],
    audiences: ["General"], dateRule: "fixed",
  },
  {
    id: "workers-day", title: "International Workers' Day", code: "GL", regionLabel: "Global",
    category: "Awareness", dateKind: "Fixed date", demand: "Steady demand",
    month: 5, day: 1,
    description: "Workplace dignity, labor, logistics, construction, and honest productivity scenes are more useful than protest-only graphics.",
    score: 71, shootLead: 14, uploadLead: 10,
    markets: ["editorial-lite", "business", "industrial"],
    keywords: ["workers day", "labor day", "worker rights", "teamwork", "industry", "factory", "construction", "small business", "office", "skilled labor"],
    angles: ["hands at work", "small team portrait", "industrial safety scene"],
    avoid: ["dated propaganda style", "unsafe work practices", "generic clip art"],
    audiences: ["General"], dateRule: "fixed",
  },
  {
    id: "mothers-day", title: "Mother's Day", code: "GL", regionLabel: "Global Retail",
    category: "Retail", dateKind: "Calculated date", demand: "Hero event",
    month: 5, day: 10,
    description: "Family love, flowers, breakfast in bed, beauty gifting, wellness, and multigenerational stories sell very well.",
    score: 95, shootLead: 28, uploadLead: 18,
    markets: ["retail", "lifestyle", "food", "social"],
    keywords: ["mother's day", "mom gift", "family love", "flowers", "brunch", "breakfast in bed", "spa", "gift box", "daughter", "handmade card"],
    angles: ["family breakfast", "gift reveal", "bouquet and card flat lay"],
    avoid: ["same old pink mug shot", "awkward posed smile", "too much text in-frame"],
    audiences: ["General"], dateRule: "mothers-day",
  },
  {
    id: "families-day", title: "International Day of Families", code: "GL", regionLabel: "Global",
    category: "Awareness", dateKind: "Fixed date", demand: "Steady demand",
    month: 5, day: 15,
    description: "Good demand for diverse modern families, home life, caregiving, inclusion, and connection imagery.",
    score: 78, shootLead: 16, uploadLead: 11,
    markets: ["lifestyle", "social", "education"],
    keywords: ["family day", "family together", "parenting", "home life", "care", "multigenerational", "diverse family", "support", "bonding", "weekend"],
    angles: ["kitchen togetherness", "park activity", "home storytelling moment"],
    avoid: ["stereotyped families", "over-posed couch shot", "too many props"],
    audiences: ["General"], dateRule: "fixed",
  },
  {
    id: "memorial-day", title: "Memorial Day", code: "US", regionLabel: "United States",
    category: "Holiday", dateKind: "Calculated date", demand: "Steady demand",
    month: 5, day: 25,
    description: "Outdoor gatherings and respectful remembrance content both perform, especially when paired with seasonal retail needs.",
    score: 77, shootLead: 18, uploadLead: 12,
    markets: ["lifestyle", "retail", "editorial-lite"],
    keywords: ["memorial day", "remembrance", "american flag", "barbecue", "long weekend", "patriotic", "family picnic", "summer kickoff", "respect", "holiday sale"],
    angles: ["flag detail", "family cookout", "quiet memorial flowers"],
    avoid: ["disrespectful party-only framing", "wrong flag usage", "cheap promo graphics"],
    audiences: ["National Days"], dateRule: "memorial",
  },
  {
    id: "eid-al-adha", title: "Eid al-Adha", code: "MW", regionLabel: "Global Muslim Community",
    category: "Holiday", dateKind: "Tentative date", demand: "High value",
    month: 5, day: 27,
    description: "Community, family meals, generosity, faith, and elegant festive table settings are strong commercial themes.",
    score: 89, shootLead: 20, uploadLead: 14,
    markets: ["food", "lifestyle", "social"],
    keywords: ["eid al adha", "eid mubarak", "family feast", "islamic holiday", "celebration", "generosity", "table setting", "modest fashion", "family gathering", "crescent"],
    angles: ["family meal", "serving platter", "decor and lanterns"],
    avoid: ["graphic or insensitive visuals", "religious inaccuracies", "clashing symbols"],
    audiences: ["Muslim", "All Religion"], dateRule: "eid-adha",
  },
  {
    id: "summer-travel", title: "Summer Travel Season", code: "GL", regionLabel: "Global",
    category: "Seasonal", dateKind: "Fixed date", demand: "Hero event",
    month: 6, day: 1, endMonth: 8, endDay: 31,
    description: "Travel, hospitality, beach, family vacation, luggage, and booking concepts have broad demand across agencies.",
    score: 88, shootLead: 35, uploadLead: 24,
    markets: ["travel", "retail", "lifestyle", "hospitality"],
    keywords: ["summer travel", "vacation", "beach holiday", "road trip", "tourism", "airport", "family trip", "hotel", "booking", "passport"],
    angles: ["airport carry-on", "beach leisure", "road trip dashboard"],
    avoid: ["empty tourist cliches", "oversaturated HDR views", "copyrighted landmarks close-up"],
    audiences: ["General"], dateRule: "fixed",
  },
  {
    id: "pride-month", title: "Pride Month", code: "GL", regionLabel: "Global",
    category: "Awareness", dateKind: "Fixed date", demand: "High value",
    month: 6, day: 1, endMonth: 6, endDay: 30,
    description: "Authentic LGBTQ+ community, identity, workplace inclusion, and celebration scenes are more useful than rainbow props alone.",
    score: 86, shootLead: 26, uploadLead: 18,
    markets: ["social", "brand", "lifestyle", "editorial-lite"],
    keywords: ["pride month", "lgbtq", "inclusion", "community", "identity", "rainbow", "support", "diverse team", "parade", "ally"],
    angles: ["community portrait", "inclusive office", "festival street detail"],
    avoid: ["performative rainbow-only assets", "token casting", "staged activism"],
    audiences: ["General"], dateRule: "fixed",
  },
  {
    id: "environment-day", title: "World Environment Day", code: "GL", regionLabel: "Global",
    category: "Awareness", dateKind: "Fixed date", demand: "Steady demand",
    month: 6, day: 5,
    description: "Strong for NGOs, sustainability reports, eco products, and educational campaigns.",
    score: 80, shootLead: 15, uploadLead: 10,
    markets: ["education", "brand", "editorial-lite"],
    keywords: ["world environment day", "nature", "sustainability", "green future", "climate", "tree planting", "zero waste", "recycling", "clean energy", "planet"],
    angles: ["hands planting tree", "eco office habit", "solar lifestyle"],
    avoid: ["generic earth icon", "fake-looking plants", "random green filters"],
    audiences: ["General"], dateRule: "fixed",
  },
  {
    id: "fathers-day", title: "Father's Day", code: "GL", regionLabel: "Global Retail",
    category: "Retail", dateKind: "Calculated date", demand: "Hero event",
    month: 6, day: 21,
    description: "Family connection, hobby gifting, mentoring, grilling, and practical masculine lifestyle perform best.",
    score: 90, shootLead: 24, uploadLead: 16,
    markets: ["retail", "lifestyle", "food", "social"],
    keywords: ["father's day", "dad gift", "family love", "father and child", "celebration", "barbecue", "watch gift", "coffee mug", "outdoor", "mentor"],
    angles: ["dad and child activity", "gift box on desk", "fatherhood portrait"],
    avoid: ["old-fashioned stereotypes", "same tie-and-socks cliche", "rigid posing"],
    audiences: ["General"], dateRule: "fathers-day",
  },
  {
    id: "yoga-day", title: "International Day of Yoga", code: "GL", regionLabel: "Global",
    category: "Lifestyle", dateKind: "Fixed date", demand: "Steady demand",
    month: 6, day: 21,
    description: "Wellness, mindfulness, studio classes, outdoor practice, and calm copy-space images remain commercially useful.",
    score: 79, shootLead: 14, uploadLead: 10,
    markets: ["wellness", "lifestyle", "social"],
    keywords: ["yoga day", "wellness", "mindfulness", "meditation", "healthy lifestyle", "sunrise", "mat", "stretch", "balance", "breathing"],
    angles: ["outdoor yoga", "classroom group", "home practice flat lay"],
    avoid: ["unsafe poses", "cultural appropriation styling", "overly retouched bodies"],
    audiences: ["General"], dateRule: "fixed",
  },
  {
    id: "us-independence", title: "US Independence Day", code: "US", regionLabel: "United States",
    category: "Holiday", dateKind: "Fixed date", demand: "High value",
    month: 7, day: 4,
    description: "Picnics, fireworks, grilling, flag styling, and patriotic family content perform well when kept tasteful.",
    score: 86, shootLead: 20, uploadLead: 14,
    markets: ["lifestyle", "retail", "food"],
    keywords: ["fourth of july", "independence day", "american flag", "fireworks", "barbecue", "summer picnic", "patriotic decor", "family celebration", "red white blue", "outdoor"],
    angles: ["flag picnic table", "firework skyline wide shot", "backyard grilling"],
    avoid: ["flag misuse", "unsafe fireworks", "gaudy text overlays"],
    audiences: ["National Days"], dateRule: "fixed",
  },
  {
    id: "back-to-school", title: "Back to School Campaign", code: "RT", regionLabel: "Global Retail",
    category: "Seasonal", dateKind: "Fixed date", demand: "Hero event",
    month: 8, day: 1, endMonth: 9, endDay: 15,
    description: "A huge buyer window for stationery, education, parenting, classroom, online learning, and youth lifestyle content.",
    score: 96, shootLead: 35, uploadLead: 24,
    markets: ["retail", "education", "lifestyle", "social"],
    keywords: ["back to school", "school supplies", "classroom", "student", "education", "notebook", "lunch box", "teacher", "study", "homework"],
    angles: ["school supply flat lay", "parent and child prep", "teacher desk reset"],
    avoid: ["dated devices", "textbook cover logos", "messy classroom clutter"],
    audiences: ["General"], dateRule: "fixed",
  },
  {
    id: "youth-day", title: "International Youth Day", code: "GL", regionLabel: "Global",
    category: "Awareness", dateKind: "Fixed date", demand: "Steady demand",
    month: 8, day: 12,
    description: "Youth culture, education access, teen entrepreneurship, and diverse friendship groups work well.",
    score: 73, shootLead: 12, uploadLead: 8,
    markets: ["education", "social", "lifestyle"],
    keywords: ["youth day", "young people", "student life", "teen teamwork", "future leaders", "community", "learning", "friendship", "innovation", "digital native"],
    angles: ["youth team meeting", "student portrait", "creative workshop"],
    avoid: ["forced gen-z stereotypes", "dated fashion", "generic stock smiles"],
    audiences: ["General"], dateRule: "fixed",
  },
  {
    id: "mourning-day", title: "National Mourning Day of Bangladesh", code: "BD", regionLabel: "Bangladesh",
    category: "Awareness", dateKind: "Fixed date", demand: "Steady demand",
    month: 8, day: 15,
    description: "A solemn Bangladesh observance suited to memorial, tribute, black ribbon, flowers, and educational editorial concepts.",
    score: 74, shootLead: 14, uploadLead: 10,
    markets: ["editorial-lite", "education", "social"],
    keywords: ["national mourning day bangladesh", "15 august", "bangladesh remembrance", "tribute", "black ribbon", "flowers", "memorial", "solemn", "history", "portrait tribute"],
    angles: ["black ribbon concept", "flowers and candle", "solemn memorial layout"],
    avoid: ["celebratory styling", "historical inaccuracies", "graphic treatment"],
    audiences: ["National Days"], dateRule: "fixed",
  },
  {
    id: "photography-day", title: "World Photography Day", code: "GL", regionLabel: "Global",
    category: "Lifestyle", dateKind: "Fixed date", demand: "Steady demand",
    month: 8, day: 19,
    description: "Useful for creator economy, camera gear, behind-the-scenes, image editing, and visual storytelling campaigns.",
    score: 76, shootLead: 10, uploadLead: 7,
    markets: ["creator", "education", "tech"],
    keywords: ["world photography day", "photographer", "camera", "creator", "visual storytelling", "editing", "lens", "studio", "outdoor shoot", "portfolio"],
    angles: ["camera close-up", "photographer at work", "editing workstation"],
    avoid: ["brand logos in close-up", "dated DSLRs only", "overly dark studio shots"],
    audiences: ["General"], dateRule: "fixed",
  },
  {
    id: "labor-day", title: "US Labor Day", code: "US", regionLabel: "United States",
    category: "Holiday", dateKind: "Calculated date", demand: "Steady demand",
    month: 9, day: 7,
    description: "Outdoor leisure, end-of-summer sales, work-life balance, and family relaxation content are dependable.",
    score: 74, shootLead: 16, uploadLead: 11,
    markets: ["retail", "lifestyle", "social"],
    keywords: ["labor day", "long weekend", "summer sale", "relaxation", "family time", "barbecue", "patio", "retail discount", "vacation", "picnic"],
    angles: ["weekend leisure", "sale signage mockup", "backyard family scene"],
    avoid: ["confusing it with May 1", "wrong seasonal styling", "promo text baked in"],
    audiences: ["National Days"], dateRule: "labor-day",
  },
  {
    id: "oktoberfest", title: "Oktoberfest Season", code: "EU", regionLabel: "Europe",
    category: "Cultural", dateKind: "Calculated date", demand: "Steady demand",
    month: 9, day: 19, endMonth: 10, endDay: 4,
    description: "Beer, Bavarian food, market decoration, travel, and festive social scenes can work when styled authentically.",
    score: 72, shootLead: 18, uploadLead: 12,
    markets: ["travel", "food", "lifestyle"],
    keywords: ["oktoberfest", "bavarian", "beer festival", "pretzel", "germany", "beer mug", "dirndl", "travel", "market", "autumn celebration"],
    angles: ["festival table", "travel food scene", "beer and pretzel still life"],
    avoid: ["cheap costume stereotypes", "logo-heavy beer labels", "unsafe drinking scenes"],
    audiences: ["General"], dateRule: "oktoberfest",
  },
  {
    id: "tourism-day", title: "World Tourism Day", code: "GL", regionLabel: "Global",
    category: "Lifestyle", dateKind: "Fixed date", demand: "Steady demand",
    month: 9, day: 27,
    description: "Good fit for travel inspiration, hospitality, maps, suitcase flat lays, and destination planning.",
    score: 72, shootLead: 10, uploadLead: 7,
    markets: ["travel", "hospitality", "social"],
    keywords: ["world tourism day", "travel planning", "vacation", "hospitality", "destination", "map", "luggage", "booking", "passport", "hotel"],
    angles: ["travel flat lay", "luggage prep", "destination planning desk"],
    avoid: ["copyrighted landmark close-ups", "busy airport chaos", "overprocessed sunsets"],
    audiences: ["General"], dateRule: "fixed",
  },
  {
    id: "breast-cancer-month", title: "Breast Cancer Awareness Month", code: "GL", regionLabel: "Global",
    category: "Awareness", dateKind: "Fixed date", demand: "High value",
    month: 10, day: 1, endMonth: 10, endDay: 31,
    description: "Use compassionate healthcare, solidarity, prevention, and support visuals rather than decorative ribbons only.",
    score: 84, shootLead: 28, uploadLead: 18,
    markets: ["healthcare", "social", "editorial-lite"],
    keywords: ["breast cancer awareness", "pink ribbon", "support", "screening", "healthcare", "survivor", "doctor", "community", "hope", "prevention"],
    angles: ["support group", "doctor consultation", "pink ribbon product flat lay"],
    avoid: ["insensitive glam styling", "medical misinformation", "fear-driven imagery"],
    audiences: ["General"], dateRule: "fixed",
  },
  {
    id: "animal-day", title: "World Animal Day", code: "GL", regionLabel: "Global",
    category: "Awareness", dateKind: "Fixed date", demand: "Steady demand",
    month: 10, day: 4,
    description: "Pet care, wildlife conservation, veterinary care, and animal rescue are more useful than cute pet portraits alone.",
    score: 71, shootLead: 12, uploadLead: 8,
    markets: ["pet", "editorial-lite", "social"],
    keywords: ["world animal day", "pet care", "animal welfare", "veterinary", "wildlife", "adoption", "shelter", "dog", "cat", "rescue"],
    angles: ["vet consultation", "pet owner moment", "shelter volunteer"],
    avoid: ["unsafe animal handling", "costume gimmicks", "species mislabeling"],
    audiences: ["General"], dateRule: "fixed",
  },
  {
    id: "mental-health-day", title: "World Mental Health Day", code: "GL", regionLabel: "Global",
    category: "Awareness", dateKind: "Fixed date", demand: "High value",
    month: 10, day: 10,
    description: "Wellness, therapy, burnout, support, journaling, and emotional care scenes have strong year-round licensing value.",
    score: 85, shootLead: 16, uploadLead: 10,
    markets: ["healthcare", "wellness", "social", "business"],
    keywords: ["mental health day", "wellbeing", "therapy", "stress", "self care", "burnout", "mindfulness", "support", "journal", "work life balance"],
    angles: ["therapy session", "journaling desk", "rest and recovery"],
    avoid: ["sad person in shadows cliché", "diagnosis stereotypes", "empty motivational text"],
    audiences: ["General"], dateRule: "fixed",
  },
  {
    id: "food-day", title: "World Food Day", code: "GL", regionLabel: "Global",
    category: "Awareness", dateKind: "Fixed date", demand: "Steady demand",
    month: 10, day: 16,
    description: "Food systems, nutrition, agriculture, local produce, and community market visuals work best.",
    score: 75, shootLead: 12, uploadLead: 9,
    markets: ["food", "education", "editorial-lite"],
    keywords: ["world food day", "nutrition", "agriculture", "healthy food", "farmer market", "fresh produce", "food security", "organic", "cooking", "community"],
    angles: ["produce flat lay", "market stall", "cooking prep scene"],
    avoid: ["food waste styling", "over-styled fake produce", "messy color clash"],
    audiences: ["General"], dateRule: "fixed",
  },
  {
    id: "halloween", title: "Halloween", code: "GL", regionLabel: "Global Retail",
    category: "Retail", dateKind: "Fixed date", demand: "Hero event",
    month: 10, day: 31,
    description: "Massive seasonal demand for costumes, kids activities, pumpkins, food, party decor, and horror moodboards.",
    score: 94, shootLead: 30, uploadLead: 20,
    markets: ["retail", "food", "lifestyle", "social"],
    keywords: ["halloween", "pumpkin", "costume", "spooky", "trick or treat", "party decor", "orange black", "kids", "candy", "horror"],
    angles: ["pumpkin flat lay", "costume prep", "spooky table setting"],
    avoid: ["copyrighted costume characters", "messy fake blood", "low-light noise"],
    audiences: ["General"], dateRule: "fixed",
  },
  {
    id: "day-of-the-dead", title: "Day of the Dead", code: "MX", regionLabel: "Latin America",
    category: "Cultural", dateKind: "Fixed date", demand: "High value",
    month: 11, day: 1, endMonth: 11, endDay: 2,
    description: "Marigolds, candles, respectful altars, food, and family remembrance can perform well when handled authentically.",
    score: 83, shootLead: 20, uploadLead: 14,
    markets: ["travel", "editorial-lite", "food", "social"],
    keywords: ["day of the dead", "dia de los muertos", "marigold", "altar", "mexico", "candle", "sugar skull", "family remembrance", "ofrenda", "festival"],
    angles: ["altar detail", "marigold styling", "cultural street decoration"],
    avoid: ["costume-only superficial treatment", "incorrect symbols", "disrespectful humor"],
    audiences: ["Christian", "All Religion"], dateRule: "fixed",
  },
  {
    id: "diwali", title: "Diwali", code: "IN", regionLabel: "South Asia",
    category: "Holiday", dateKind: "Fixed date", demand: "Hero event",
    month: 11, day: 8,
    description: "Candles, diya lamps, rangoli, sweets, family celebration, gifting, and luxury decor have strong demand.",
    score: 93, shootLead: 28, uploadLead: 18,
    markets: ["retail", "food", "lifestyle", "social"],
    keywords: ["diwali", "festival of lights", "diya", "rangoli", "gift", "indian festival", "sweets", "gold decor", "family celebration", "traditional clothing"],
    angles: ["diya arrangement", "rangoli close-up", "family gifting moment"],
    avoid: ["mixing unrelated faith symbols", "harsh flash on candles", "cultural inaccuracies"],
    audiences: ["Hindu", "All Religion"], dateRule: "diwali",
  },
  {
    id: "singles-day", title: "Singles' Day", code: "11", regionLabel: "East Asia / Ecommerce",
    category: "Retail", dateKind: "Fixed date", demand: "High value",
    month: 11, day: 11,
    description: "Excellent for ecommerce sales, self-gifting, beauty, tech, fashion, checkout, and discount visuals.",
    score: 90, shootLead: 22, uploadLead: 14,
    markets: ["retail", "tech", "beauty", "social"],
    keywords: ["singles day", "11.11", "shopping festival", "online sale", "self gift", "ecommerce", "checkout", "beauty sale", "fashion cart", "discount"],
    angles: ["mobile shopping", "sale badge still life", "self-care shopping moment"],
    avoid: ["too much sale text in asset", "confusing with valentine's", "low-detail cart icons"],
    audiences: ["General"], dateRule: "fixed",
  },
  {
    id: "armed-forces-day", title: "Armed Forces Day of Bangladesh", code: "BD", regionLabel: "Bangladesh",
    category: "Awareness", dateKind: "Fixed date", demand: "Steady demand",
    month: 11, day: 21,
    description: "Useful for military tribute, ceremonial, patriotic, and defense-related editorial-style concepts tied to Bangladesh.",
    score: 74, shootLead: 14, uploadLead: 10,
    markets: ["editorial-lite", "education", "social"],
    keywords: ["armed forces day bangladesh", "21 november", "bangladesh military", "tribute", "national observance", "salute", "ceremony", "uniform", "patriotism", "flag"],
    angles: ["clean salute composition", "flag and service tribute", "ceremonial detail"],
    avoid: ["weapon glamour shots", "incorrect insignia", "militarized propaganda tone"],
    audiences: ["National Days"], dateRule: "fixed",
  },
  {
    id: "thanksgiving", title: "US Thanksgiving", code: "US", regionLabel: "United States",
    category: "Holiday", dateKind: "Calculated date", demand: "Hero event",
    month: 11, day: 26,
    description: "Food, gratitude, family dining, table decor, and autumn hosting scenes perform exceptionally well.",
    score: 93, shootLead: 26, uploadLead: 18,
    markets: ["food", "lifestyle", "retail", "social"],
    keywords: ["thanksgiving", "family dinner", "gratitude", "turkey", "autumn table", "pumpkin pie", "hosting", "harvest", "fall leaves", "copy space"],
    angles: ["table setting", "serving food", "gratitude lifestyle portrait"],
    avoid: ["overstuffed tables", "unrealistic turkey styling", "text baked into asset"],
    audiences: ["National Days"], dateRule: "thanksgiving",
  },
  {
    id: "black-friday", title: "Black Friday", code: "BF", regionLabel: "Retail Calendar",
    category: "Retail", dateKind: "Calculated date", demand: "Hero event",
    month: 11, day: 27,
    description: "One of the highest demand windows for ecommerce, product mockups, checkout, discount messaging, and cart visuals.",
    score: 98, shootLead: 28, uploadLead: 18,
    markets: ["retail", "tech", "beauty", "finance"],
    keywords: ["black friday", "sale", "discount", "shopping cart", "ecommerce", "checkout", "price drop", "deal", "retail banner", "mobile shopping"],
    angles: ["clean product mockup", "checkout screen concept", "shopping bags still life"],
    avoid: ["too much embedded promo text", "brand logos", "chaotic collage layouts"],
    audiences: ["General"], dateRule: "black-friday",
  },
  {
    id: "small-business-saturday", title: "Small Business Saturday", code: "US", regionLabel: "United States",
    category: "Retail", dateKind: "Calculated date", demand: "Steady demand",
    month: 11, day: 28,
    description: "Strong for local shops, makers, craft products, storefronts, and founder-led commerce storytelling.",
    score: 79, shootLead: 18, uploadLead: 12,
    markets: ["retail", "business", "social"],
    keywords: ["small business saturday", "local shop", "shop small", "storefront", "maker", "entrepreneur", "packaging", "boutique", "artisan", "checkout"],
    angles: ["shop owner portrait", "packaging desk", "store window detail"],
    avoid: ["logo-heavy storefronts", "generic retail aisles", "text-only promo art"],
    audiences: ["General"], dateRule: "small-business-saturday",
  },
  {
    id: "cyber-monday", title: "Cyber Monday", code: "CM", regionLabel: "Retail Calendar",
    category: "Retail", dateKind: "Calculated date", demand: "Hero event",
    month: 11, day: 30,
    description: "Excellent for laptop, mobile commerce, fintech, delivery, app checkout, and tech shopping content.",
    score: 96, shootLead: 26, uploadLead: 16,
    markets: ["retail", "tech", "finance", "social"],
    keywords: ["cyber monday", "online shopping", "digital sale", "checkout", "ecommerce", "laptop", "smartphone", "delivery box", "deal", "online payment"],
    angles: ["mobile checkout", "delivery package stack", "laptop shopping scene"],
    avoid: ["brand UI screenshots", "promo text baked in", "messy device screens"],
    audiences: ["General"], dateRule: "cyber-monday",
  },
  {
    id: "winter-holiday", title: "Winter Holiday Campaign", code: "RT", regionLabel: "Retail Calendar",
    category: "Seasonal", dateKind: "Fixed date", demand: "Hero event",
    month: 12, day: 1, endMonth: 12, endDay: 31,
    description: "A major licensing season for gifting, packaging, winter decor, hospitality, food, travel, and family celebration.",
    score: 97, shootLead: 40, uploadLead: 28,
    markets: ["retail", "food", "travel", "hospitality", "social"],
    keywords: ["holiday season", "winter sale", "gift guide", "festive decor", "year end", "shopping", "cozy", "gold", "red", "copy space"],
    angles: ["gift stack still life", "cozy living room", "holiday shopping scene"],
    avoid: ["mixing too many holidays in one frame", "brand logos", "visual clutter"],
    audiences: ["General"], dateRule: "fixed",
  },
  {
    id: "giving-tuesday", title: "Giving Tuesday", code: "GL", regionLabel: "Global",
    category: "Awareness", dateKind: "Calculated date", demand: "Steady demand",
    month: 12, day: 1,
    description: "Donation, volunteering, nonprofit, fundraising, and generosity stories are useful for mission-led buyers.",
    score: 77, shootLead: 16, uploadLead: 10,
    markets: ["nonprofit", "social", "editorial-lite"],
    keywords: ["giving tuesday", "donation", "charity", "fundraising", "volunteer", "community support", "kindness", "philanthropy", "nonprofit", "helping hands"],
    angles: ["volunteer action", "donation box", "community fundraiser"],
    avoid: ["poverty exploitation", "staged pity imagery", "text-heavy posters"],
    audiences: ["General"], dateRule: "giving-tuesday",
  },
  {
    id: "hanukkah", title: "Hanukkah", code: "JW", regionLabel: "Global Jewish",
    category: "Holiday", dateKind: "Fixed date", demand: "High value",
    month: 12, day: 5, endMonth: 12, endDay: 12,
    description: "Candles, family traditions, blue and gold styling, festive table scenes, and symbolic details are valuable.",
    score: 84, shootLead: 20, uploadLead: 14,
    markets: ["food", "lifestyle", "retail", "social"],
    keywords: ["hanukkah", "menorah", "jewish holiday", "dreidel", "latkes", "blue gold", "candles", "family tradition", "festival of lights", "gift"],
    angles: ["menorah close-up", "family table", "dreidel still life"],
    avoid: ["wrong candle count", "mixing with christmas props", "symbol inaccuracies"],
    audiences: ["All Religion"], dateRule: "hanukkah",
  },
  {
    id: "maitri-dibosh", title: "Maitri Dibosh", code: "BD", regionLabel: "Bangladesh",
    category: "Cultural", dateKind: "Fixed date", demand: "Steady demand",
    month: 12, day: 6,
    description: "A niche but relevant Bangladesh observance for friendship, diplomacy, cultural connection, and regional solidarity concepts.",
    score: 70, shootLead: 12, uploadLead: 8,
    markets: ["editorial-lite", "social", "education"],
    keywords: ["maitri dibosh", "bangladesh friendship day", "6 december", "friendship", "cultural ties", "solidarity", "partnership", "heritage", "regional bond", "tribute"],
    angles: ["friendship concept layout", "flags and flowers", "clean diplomacy-themed graphic setup"],
    avoid: ["vague romance styling", "politically misleading visuals", "wrong labels"],
    audiences: ["National Days"], dateRule: "fixed",
  },
  {
    id: "victory-day-bd", title: "Victory Day of Bangladesh", code: "BD", regionLabel: "Bangladesh",
    category: "Holiday", dateKind: "Fixed date", demand: "High value",
    month: 12, day: 16,
    description: "A key Bangladesh national event for patriotic concepts, flag visuals, remembrance, and culturally relevant editorial-style stock assets.",
    score: 83, shootLead: 18, uploadLead: 12,
    markets: ["editorial-lite", "education", "social", "cultural"],
    keywords: ["victory day bangladesh", "16 december", "bangladesh victory day", "national celebration", "bangladesh flag", "green red", "liberation war", "tribute", "dhaka", "history"],
    angles: ["flag and skyline", "tribute floral concept", "clean national day layout"],
    avoid: ["confusing with independence day", "historical inaccuracies", "generic fireworks-only treatment"],
    audiences: ["National Days"], dateRule: "fixed",
  },
  {
    id: "christmas-day", title: "Christmas Day", code: "CR", regionLabel: "Global Christian / Retail",
    category: "Holiday", dateKind: "Fixed date", demand: "Hero event",
    month: 12, day: 25,
    description: "Peak annual demand for gifting, food, family, winter interiors, travel, hospitality, and celebration imagery.",
    score: 99, shootLead: 45, uploadLead: 30,
    markets: ["retail", "food", "lifestyle", "travel", "hospitality"],
    keywords: ["christmas", "gift", "family celebration", "holiday decor", "winter", "tree", "cozy", "snow", "table setting", "copy space"],
    angles: ["gift wrapping", "family living room", "holiday dinner table"],
    avoid: ["overcrowded props", "brand ornaments", "muddy low light"],
    audiences: ["Jesus", "Christian", "All Religion"], dateRule: "fixed",
  },
  {
    id: "boxing-day", title: "Boxing Day", code: "EU", regionLabel: "Europe / Commonwealth",
    category: "Retail", dateKind: "Fixed date", demand: "Steady demand",
    month: 12, day: 26,
    description: "Useful for post-Christmas sales, winter leisure, returns, delivery, and shopping concepts.",
    score: 78, shootLead: 18, uploadLead: 12,
    markets: ["retail", "social", "lifestyle"],
    keywords: ["boxing day", "holiday sale", "winter shopping", "discount", "gift return", "retail", "shopping bag", "online order", "post christmas", "clearance"],
    angles: ["sale-ready flat lay", "winter storefront", "online shopping at home"],
    avoid: ["promo text baked in", "wrong geographic context", "visual clutter"],
    audiences: ["General"], dateRule: "fixed",
  },
  {
    id: "new-years-eve", title: "New Year's Eve", code: "GL", regionLabel: "Global",
    category: "Holiday", dateKind: "Fixed date", demand: "Hero event",
    month: 12, day: 31,
    description: "Party, countdown, glitter, nightlife, goal reflection, and year-end luxury visuals close the year strongly.",
    score: 95, shootLead: 24, uploadLead: 16,
    markets: ["lifestyle", "retail", "social", "hospitality"],
    keywords: ["new year's eve", "countdown", "celebration", "party", "champagne", "midnight", "glitter", "fireworks", "dress code", "luxury"],
    angles: ["countdown clock", "party table", "city nightlife"],
    avoid: ["dark noisy party photos", "unlicensed venue logos", "no copy space at all"],
    audiences: ["General"], dateRule: "fixed",
  },
];

/** Region dropdown: All regions + every region label on the screenshot's cards, in first-appearance order. */
export const REGION_OPTIONS: string[] = [
  "All regions",
  ...Array.from(new Set(EVENTS_2026.map((e) => e.regionLabel))),
];

/** The 58 events for one year, with that year's real dates, sorted by start date. */
export function getEventsForYear(year: number): CalendarEvent[] {
  const resolved = EVENTS_2026.map((base) => {
    let month = base.month;
    let day = base.day;
    let endMonth = base.endMonth;
    let endDay = base.endDay;
    let endYearOffset = 0;
    if (year !== 2026 && base.dateRule !== "fixed") {
      const moved = MOVABLE_DATES[base.dateRule]?.[year];
      if (moved) {
        month = moved.month;
        day = moved.day;
        endMonth = moved.endMonth;
        endDay = moved.endDay;
        endYearOffset = moved.endYearOffset ?? 0;
      }
    }
    const startDate = new Date(year, month - 1, day);
    const endDate =
      endMonth !== undefined && endDay !== undefined
        ? new Date(year + endYearOffset, endMonth - 1, endDay)
        : startDate;
    return {
      ...base,
      year,
      month,
      day,
      endMonth,
      endDay,
      startDate,
      endDate,
      dateLabel: formatDateLabel(year, month, day, endMonth, endDay, endYearOffset),
    };
  });
  // Stable sort by start date, so same-day events keep screenshot order.
  return resolved
    .map((e, i) => ({ e, i }))
    .sort((a, b) => a.e.startDate.getTime() - b.e.startDate.getTime() || a.i - b.i)
    .map(({ e }) => e);
}

export type EventStatus = "Passed" | "Live now" | "Upload now" | "Shoot now" | "Plan ahead";

/**
 * Live status, from the same lead logic the screenshot shows
 * (verified against its 1 Dec 2026 state: Dec 1 events "Live now",
 * Hanukkah/Maitri/Christmas "Upload now", Victory Day "Shoot now",
 * Boxing Day / New Year's Eve "Plan ahead", earlier events "Passed").
 */
/**
 * Today's calendar date in Asia/Dhaka, as a local Date at midnight —
 * so "Live now" follows the Dhaka day, not the visitor's timezone
 * (a visitor west of Dhaka would otherwise see today's events a day
 * late around midnight).
 */
export function todayDhakaDate(): Date {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const num = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return new Date(num("year"), num("month") - 1, num("day"));
}

export function getEventStatus(ev: CalendarEvent, today: Date): EventStatus {
  const day = 24 * 60 * 60 * 1000;
  const now = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  const start = new Date(ev.startDate.getFullYear(), ev.startDate.getMonth(), ev.startDate.getDate()).getTime();
  const end = new Date(ev.endDate.getFullYear(), ev.endDate.getMonth(), ev.endDate.getDate()).getTime();
  if (end < now) return "Passed";
  if (start <= now && now <= end) return "Live now";
  const daysUntil = Math.ceil((start - now) / day);
  if (daysUntil <= ev.uploadLead) return "Upload now";
  if (daysUntil <= ev.shootLead) return "Shoot now";
  return "Plan ahead";
}

export function isActionable(status: EventStatus): boolean {
  return status === "Live now" || status === "Upload now" || status === "Shoot now";
}

