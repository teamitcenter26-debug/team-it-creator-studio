/**
 * Free Design Download catalog (owner, voice call 2026-12-12
 * ~16:45-16:52): the built-in design library behind
 * /free-design-downloads. Pinterest pins show the watermarked
 * previews and link here; the visitor downloads the clean file
 * after the ad steps + the owner's own license.
 *
 * These 95 designs ship with the site (static catalog; batches
 * 3+4+5 added 2026-12-12). Designs
 * the owner adds later in the Admin panel live in
 * public.design_downloads and are merged in at read time
 * (src/lib/designsDb.ts) — this file never needs editing for
 * new designs.
 */

export type DesignCategory =
  | "Awareness & Events"
  | "Christmas"
  | "New Year 2027"
  | "Sale Posters"
  | "Calendar"
  | "Cybersecurity & Technology"
  | "Medical & Anatomy";

export const DESIGN_CATEGORIES: DesignCategory[] = [
  "Awareness & Events",
  "Christmas",
  "New Year 2027",
  "Sale Posters",
  "Calendar",
  "Cybersecurity & Technology",
  "Medical & Anatomy",
];

export type Design = {
  slug: string;
  title: string;
  description: string;
  keywords: string[];
  category: DesignCategory;
  /** Watermarked preview shown publicly (Pinterest pin image). */
  preview: string;
  /** Clean file served after the ad steps + license acceptance.
   *  For built-in designs this is a logical private path, NOT
   *  a public URL: the file lives in private/designs/downloads
   *  and only /api/design-download streams it (by slug, after
   *  the ad steps + license). For admin-added designs it is
   *  the Supabase Storage URL. */
  download: string;
  pinterestTitle: string;
  pinterestDescription: string;
  /** True for designs added from the Admin panel (DB rows). */
  fromAdmin?: boolean;
  /** True when a built-in design carries an Admin override
   *  row (edited fields; see src/lib/designsDb.ts). */
  overridden?: boolean;
  /** DB row id for admin-added designs. */
  dbId?: string;
  /** Admin-hidden designs never render publicly. */
  hidden?: boolean;
};

function d(
  slug: string,
  title: string,
  description: string,
  keywords: string[],
  category: DesignCategory,
  pinterestTitle: string,
  pinterestDescription: string,
): Design {
  return {
    slug,
    title,
    description,
    keywords,
    category,
    preview: `/designs/previews/${slug}.webp`,
    download: `private/designs/downloads/${slug}.jpg`,
    pinterestTitle,
    pinterestDescription,
  };
}

export const DESIGNS: Design[] = [
  d(
    "human-rights-day-stand-together-solidarity-poster",
    "Human Rights Day Poster – Stand Together in Solidarity",
    "A diverse group of people holding hands before a golden globe with flowing ribbons, celebrating dignity, freedom and justice for all. Ideal for Human Rights Day campaigns, schools, NGOs and community awareness events.",
    ["human rights day", "human rights poster", "stand together solidarity", "dignity freedom justice", "equality poster", "diversity and inclusion", "human rights awareness", "justice for all", "freedom poster", "unity poster", "diverse people holding hands", "global human rights", "rights for everyone", "inclusion poster", "solidarity poster", "human rights campaign", "december 10 human rights", "social justice poster", "peace and unity", "human dignity", "equal rights", "community unity", "globe illustration", "awareness poster design", "ngo poster", "school awareness poster", "human rights banner", "together for rights", "inclusive community", "poster design"],
    "Awareness & Events",
    "Human Rights Day Poster – Stand Together in Solidarity for Dignity, Freedom & Justice",
    "Celebrate Human Rights Day with this powerful poster showing diverse people united before a golden globe. Perfect for awareness campaigns, classrooms, NGOs and community events promoting dignity, freedom and justice for all. For commercial use, visit teamitcenter.com to get the commercial license download.",
  ),
  d(
    "together-we-make-a-difference-community-volunteer-poster",
    "Together We Make a Difference Community Volunteer Poster",
    "Volunteers of all ages planting trees and vegetables in a sunny community garden, with neighbors painting a mural nearby. A warm design for volunteering, community service and neighborhood togetherness campaigns.",
    ["together we make a difference", "community volunteer poster", "volunteering poster", "community garden", "volunteers planting trees", "community service", "neighborhood unity", "volunteer campaign", "make a difference", "teamwork poster", "community building", "helping hands community", "garden volunteers", "social good poster", "charity poster", "community event poster", "volunteer recruitment", "people helping people", "inclusive community", "elderly volunteers", "children volunteering", "community mural", "urban garden", "give back poster", "nonprofit poster", "community togetherness", "volunteer day", "local community", "poster design", "community awareness"],
    "Awareness & Events",
    "Together We Make a Difference – Community Garden Volunteers Poster",
    "This joyful poster shows volunteers of every age planting, gardening and painting together in their neighborhood. Ideal for volunteer recruitment, community service drives and nonprofit campaigns. For commercial use, visit teamitcenter.com to get the commercial license download.",
  ),
  d(
    "spread-kindness-share-hope-earth-hands-poster",
    "Spread Kindness Share Hope Earth in Hands Poster",
    "Gentle hands cradle a glowing Earth surrounded by butterflies and white flowers in soft watercolor tones. A hopeful design for kindness campaigns, peace messages and caring for our planet.",
    ["spread kindness", "share hope", "kindness poster", "hands holding earth", "earth in hands", "hope poster", "butterflies earth", "kindness campaign", "peace poster", "world kindness day", "compassion poster", "care for earth", "glowing earth", "watercolor earth poster", "hope and kindness", "positive message poster", "inspirational poster", "love our planet", "gentle hands globe", "flowers and butterflies", "kindness matters", "spread love", "humanity poster", "earth day kindness", "motivational poster", "uplifting design", "kindness awareness", "hope for world", "poster design", "kindness quote poster"],
    "Awareness & Events",
    "Spread Kindness, Share Hope – Hands Holding Earth with Butterflies Poster",
    "A tender watercolor-style poster of hands holding a glowing Earth with butterflies and white flowers. Perfect for kindness campaigns, World Kindness Day, classrooms and inspirational displays. For commercial use, visit teamitcenter.com to get the commercial license download.",
  ),
  d(
    "international-solidarity-day-hands-earth-poster",
    "International Solidarity Day Hands Around Earth Poster",
    "Diverse hands join in a circle around a radiant Earth wrapped in colorful ribbons against a deep blue background. A striking design for global unity, peace and International Solidarity Day events.",
    ["international solidarity day", "solidarity poster", "hands around earth", "global unity", "world solidarity", "diverse hands together", "unity poster", "peace poster", "global cooperation", "solidarity day december 20", "hands joining together", "earth unity", "together for humanity", "international unity", "diversity hands", "world peace poster", "global togetherness", "human solidarity", "cooperation poster", "unity in diversity", "globe and hands", "solidarity campaign", "peace and solidarity", "global community", "hands circle earth", "international day poster", "awareness poster", "unity design", "poster design", "solidarity movement"],
    "Awareness & Events",
    "International Solidarity Day – Diverse Hands Joined Around the Earth",
    "Celebrate global unity with this radiant poster of diverse hands circling the Earth in colorful ribbons. Ideal for International Solidarity Day, peace events, schools and international campaigns. For commercial use, visit teamitcenter.com to get the commercial license download.",
  ),
  d(
    "protect-our-planet-sustainable-future-poster",
    "Protect Our Planet Earth Day Environment Poster",
    "Hands hold a vivid Earth entwined with fresh green leaves, ferns and butterflies under the message Protect Our Planet. Perfect for Earth Day, climate action and sustainability campaigns.",
    ["protect our planet", "earth day poster", "environment poster", "hands holding earth", "sustainable future", "save the planet", "climate action poster", "green earth", "eco friendly poster", "environmental awareness", "nature conservation", "planet protection", "earth day design", "sustainability poster", "green leaves earth", "butterflies nature", "go green poster", "climate change awareness", "protect nature", "eco poster", "world environment day", "save earth", "green planet", "environment campaign", "nature poster", "earth illustration", "sustainable living", "poster design", "environmental protection", "green future"],
    "Awareness & Events",
    "Protect Our Planet – Hands Holding Earth with Green Leaves Poster",
    "Inspire action for a sustainable future with this fresh poster of hands cradling Earth among green leaves and butterflies. Great for Earth Day, World Environment Day, schools and eco campaigns. For commercial use, visit teamitcenter.com to get the commercial license download.",
  ),
  d(
    "healthcare-for-everyone-heart-awareness-poster",
    "Healthcare for Everyone Heart Health Awareness Poster",
    "A glowing blue anatomical heart with flowing light ribbons promotes accessible, compassionate quality care for all. Ideal for hospitals, clinics, public health campaigns and heart health awareness.",
    ["healthcare for everyone", "healthcare poster", "heart health poster", "medical poster", "global healthcare awareness", "universal healthcare", "accessible healthcare", "quality care for all", "heart illustration", "medical awareness", "health campaign poster", "hospital poster", "clinic poster", "public health poster", "compassionate care", "health equity", "cardiology poster", "heart health awareness", "medical design", "healthcare access", "patient care poster", "world health day", "health initiative", "blue heart design", "medical banner", "health poster design", "equitable healthcare", "health for all", "poster design", "healthcare campaign"],
    "Awareness & Events",
    "Healthcare for Everyone – Glowing Heart Health Awareness Poster",
    "Promote accessible, compassionate and quality care with this clean poster featuring a glowing blue heart. Perfect for hospitals, clinics, World Health Day and public health campaigns. For commercial use, visit teamitcenter.com to get the commercial license download.",
  ),
  d(
    "international-education-day-january-24-poster",
    "International Education Day January 24 Students Poster",
    "Diverse students read together on a university lawn as a glowing open book sends pages and light toward the globe. A celebratory design for International Education Day on January 24 and learning campaigns.",
    ["international education day", "education day poster", "january 24 education", "students reading books", "education poster", "empowering minds", "shaping the future", "university students", "open book magic", "learning poster", "school poster", "education awareness", "student life poster", "books and globe", "college campus poster", "education campaign", "literacy poster", "knowledge poster", "back to school poster", "education for all", "study poster", "academic poster", "diverse students", "reading together", "education celebration", "teacher poster", "classroom poster", "poster design", "education banner", "future through education"],
    "Awareness & Events",
    "International Education Day January 24 – Students and Glowing Open Book Poster",
    "Celebrate learning with diverse students reading on campus beneath a magical glowing book and globe. Ideal for International Education Day, schools, universities and literacy campaigns. For commercial use, visit teamitcenter.com to get the commercial license download.",
  ),
  d(
    "annual-winter-community-celebration-poster",
    "Annual Winter Community Celebration Christmas Market Poster",
    "A snowy town square glows with a decorated Christmas tree, market stalls, ice skating, live music and fire pits. A festive invitation design for winter festivals and community holiday events December 14-23.",
    ["winter community celebration", "winter festival poster", "christmas market poster", "annual winter celebration", "town square christmas", "winter event poster", "christmas festival", "holiday market", "ice skating winter", "festive gathering poster", "winter celebration invitation", "christmas tree town square", "community christmas event", "winter fair poster", "holiday festival poster", "snowy village christmas", "christmas market stalls", "live music winter festival", "december festival poster", "winter wonderland poster", "community holiday event", "festive treats market", "christmas celebration poster", "winter lights festival", "holiday event invitation", "poster design", "christmas event poster", "winter gathering", "festive community", "christmas fair"],
    "Awareness & Events",
    "Annual Winter Community Celebration – Christmas Market & Ice Skating Poster",
    "Invite everyone to a magical winter festival with a glowing Christmas tree, market stalls, ice skating and live music in a snowy town square. Perfect for community holiday events and winter fairs. For commercial use, visit teamitcenter.com to get the commercial license download.",
  ),
  d(
    "international-volunteer-day-december-5-poster",
    "International Volunteer Day December 5 Tree Planting Poster",
    "Smiling volunteers plant a young tree and distribute nourishment boxes in a sunny park for International Volunteer Day on December 5. A heartfelt design for volunteer recruitment and community support campaigns.",
    ["international volunteer day", "volunteer day poster", "december 5 volunteer", "volunteers planting trees", "tree planting volunteers", "volunteer poster", "community volunteers", "volunteer recruitment poster", "give back community", "volunteering poster", "planting trees poster", "food distribution volunteers", "support local communities", "volunteer campaign", "charity volunteers", "nonprofit volunteer poster", "together for our community", "global volunteer movement", "helping community", "volunteer appreciation", "environmental volunteers", "community service poster", "volunteer event poster", "young volunteers", "poster design", "volunteer awareness", "make a difference volunteering", "social service poster", "volunteer banner", "community support"],
    "Awareness & Events",
    "International Volunteer Day December 5 – Tree Planting Volunteers Poster",
    "Honor volunteers planting trees and supporting local communities with this sunny, heartfelt poster. Ideal for International Volunteer Day, nonprofit drives and volunteer recruitment. For commercial use, visit teamitcenter.com to get the commercial license download.",
  ),
  d(
    "christmas-sale-50-percent-off-snowy-street-poster",
    "Christmas Sale 50% Off Snowy Street Shopping Poster",
    "Golden 3D lettering announces Christmas Sale 50% Off over a snowy shopping street with decorated shops, a lit Christmas tree and gift boxes. A rich promotional design for holiday retail campaigns.",
    ["christmas sale poster", "christmas sale 50% off", "50 percent off christmas", "christmas shopping poster", "holiday sale poster", "snowy street christmas", "christmas promotion", "christmas retail poster", "shop now christmas", "christmas discount poster", "gold christmas sale", "christmas store promotion", "holiday shopping sale", "christmas sale banner", "festive sale poster", "christmas gifts sale", "winter sale poster", "christmas marketing poster", "xmas sale poster", "christmas offer poster", "holiday discount", "christmas tree sale poster", "seasonal sale poster", "christmas advertisement", "retail christmas poster", "poster design", "christmas sale design", "holiday promotion poster", "christmas shop poster", "festive shopping"],
    "Sale Posters",
    "Christmas Sale 50% Off – Snowy Shopping Street with Golden Lettering",
    "Drive holiday sales with this eye-catching poster featuring golden 50% Off lettering over a snowy decorated shopping street. Perfect for retail stores, boutiques and online Christmas promotions. For commercial use, visit teamitcenter.com to get the commercial license download.",
  ),
  d(
    "christmas-sale-30-percent-off-minimal-gold-poster",
    "Christmas Sale 30% Off Minimal Gold Holiday Poster",
    "An elegant cream and gold design with pine branches, red berries and a ribbon-wrapped gift announces Christmas Sale 30% Off storewide and online. A refined promotional poster for boutiques and premium holiday collections.",
    ["christmas sale poster", "christmas sale 30% off", "30 percent off christmas", "minimal christmas poster", "gold christmas sale", "elegant christmas poster", "holiday collection sale", "christmas boutique poster", "luxury christmas sale", "cream gold christmas", "christmas promotion poster", "storewide sale poster", "online christmas sale", "limited time offer christmas", "christmas gift poster", "pine branches christmas", "christmas retail design", "festive minimal poster", "xmas sale design", "holiday sale banner", "christmas advertisement poster", "premium christmas poster", "christmas shopping promotion", "poster design", "christmas offer design", "elegant holiday sale", "christmas store poster", "seasonal promotion", "christmas discount design", "gold holiday poster"],
    "Sale Posters",
    "Elegant Christmas Sale 30% Off – Minimal Cream & Gold Holiday Poster",
    "A refined cream and gold Christmas Sale poster with pine branches, berries and a beautifully wrapped gift. Ideal for boutiques, premium brands and online holiday collections. For commercial use, visit teamitcenter.com to get the commercial license download.",
  ),
  d(
    "christmas-sale-up-to-70-percent-off-red-gold-poster",
    "Christmas Sale Up to 70% Off Red Gold Shopping Poster",
    "Bold golden 3D SALE lettering on deep red announces up to 70% off, framed by ornaments, gift boxes and shopping bags. A high-impact promotional poster for Christmas retail and e-commerce campaigns.",
    ["christmas sale poster", "christmas sale 70% off", "up to 70 percent off", "red gold christmas sale", "christmas shopping poster", "holiday sale poster", "christmas discount poster", "shop now christmas", "christmas gift boxes", "shopping bags christmas", "christmas promotion design", "bold christmas sale", "gold sale lettering", "christmas retail poster", "xmas sale poster", "festive sale design", "christmas offer poster", "holiday shopping promotion", "christmas sale banner", "seasonal discount poster", "christmas marketing design", "ornaments christmas poster", "christmas advertisement", "ecommerce christmas sale", "poster design", "christmas sale advertisement", "holiday discount poster", "christmas store promotion", "red christmas poster", "christmas deal poster"],
    "Sale Posters",
    "Christmas Sale Up to 70% Off – Bold Red & Gold Shopping Poster",
    "Grab attention with bold golden SALE lettering, gift boxes and shopping bags on a rich red background. Perfect for retail stores and online shops running big Christmas discounts. For commercial use, visit teamitcenter.com to get the commercial license download.",
  ),
  d(
    "christmas-sale-up-to-50-percent-off-gift-boxes-poster",
    "Christmas Sale Up to 50% Off Elegant Gift Boxes Poster",
    "A clean white and red design with pine garlands, gold ornaments and ribbon-tied gift boxes promotes Christmas Sale up to 50% off in stores and online. An elegant poster for holiday collections and retail promotions.",
    ["christmas sale poster", "christmas sale 50% off", "up to 50 percent off", "elegant christmas sale", "white red christmas poster", "christmas gift boxes poster", "holiday collection christmas", "christmas promotion poster", "shop now christmas", "christmas retail poster", "gold ornaments christmas", "pine garland christmas", "christmas discount design", "limited time christmas offer", "in stores and online sale", "christmas advertisement design", "festive gift poster", "xmas sale poster", "holiday sale design", "christmas boutique promotion", "seasonal sale poster", "christmas marketing poster", "poster design", "christmas offer design", "elegant holiday poster", "christmas shopping promotion", "red ribbon gifts", "christmas store poster", "holiday discount design", "christmas sale banner"],
    "Sale Posters",
    "Christmas Sale Up to 50% Off – Elegant White & Red Gift Boxes Poster",
    "Promote your holiday collection with this elegant white and red poster featuring gold ornaments and ribbon-tied gifts. Great for boutiques, retail stores and online Christmas sales. For commercial use, visit teamitcenter.com to get the commercial license download.",
  ),
  d(
    "christmas-mega-sale-up-to-50-percent-off-poster",
    "Christmas Mega Sale Up to 50% Off Red Gold Poster",
    "Massive golden 3D MEGA SALE lettering on radiant red with a 50% off badge, pine branches, ornaments and gift boxes. A powerful promotional poster for big Christmas mega sale events in-store and online.",
    ["christmas mega sale", "christmas sale poster", "mega sale poster", "christmas sale 50% off", "up to 50 percent off", "red gold mega sale", "christmas promotion poster", "holiday mega sale", "shop now christmas", "christmas discount poster", "gold 3d sale lettering", "christmas retail promotion", "limited time christmas sale", "christmas gift boxes", "festive sale poster", "xmas mega sale", "christmas advertisement poster", "holiday shopping sale", "christmas sale banner", "seasonal mega sale", "christmas marketing design", "ornaments christmas poster", "in store and online sale", "poster design", "christmas offer poster", "bold christmas promotion", "christmas store sale", "holiday discount poster", "christmas deal poster", "mega discount christmas"],
    "Sale Posters",
    "Christmas Mega Sale Up to 50% Off – Bold Red & Gold Promotional Poster",
    "Announce a huge holiday event with massive golden MEGA SALE lettering and a 50% off badge on radiant red. Perfect for retail mega sales, malls and online Christmas promotions. For commercial use, visit teamitcenter.com to get the commercial license download.",
  ),
  d(
    "merry-christmas-santa-claus-village-poster",
    "Merry Christmas Santa Claus Village Greeting Poster",
    "A cheerful Santa Claus waves while carrying a sack of toys through a snowy storybook village with glowing cottages and a decorated Christmas tree. Ideal for Christmas greeting cards, holiday posters and festive social media posts.",
    ["merry christmas", "santa claus", "christmas greeting", "santa poster", "christmas card", "snowy village", "christmas gifts", "holiday greeting", "christmas illustration", "santa sack", "winter village", "christmas tree", "festive poster", "christmas wishes", "holiday card design", "christmas background", "santa claus illustration", "christmas decor", "seasonal greeting", "christmas banner", "xmas poster", "holiday wishes", "christmas celebration", "winter holiday", "christmas artwork", "greeting card", "christmas print", "festive illustration", "christmas design", "holiday poster"],
    "Christmas",
    "Merry Christmas Santa Claus Poster | Free Download",
    "Bring home the magic of Christmas with this cheerful Santa Claus village poster, perfect for greeting cards, holiday decor and festive posts. The snowy cottages, glowing lights and toy-filled sack make it a warm seasonal favourite. Visit teamitcenter.com to download this design with a commercial license.",
  ),
  d(
    "merry-christmas-cute-snowmen-family-poster",
    "Merry Christmas Cute Snowmen Family Greeting Poster",
    "Three smiling snowmen in knitted hats and scarves stand among snowy pine trees with gift boxes at their feet. A cute, family-friendly design for Christmas cards, kids holiday posters and cheerful seasonal greetings.",
    ["merry christmas", "snowman", "cute snowmen", "christmas greeting", "snowman family", "christmas card", "winter greeting", "snowman poster", "christmas illustration", "holiday card", "kids christmas", "christmas gifts", "snowy forest", "christmas wishes", "festive poster", "snowman artwork", "christmas background", "holiday greeting card", "xmas poster", "winter holiday", "christmas design", "cheerful christmas", "christmas banner", "holiday wishes", "christmas print", "seasonal poster", "christmas celebration", "winter scene", "christmas decor", "snowman greeting"],
    "Christmas",
    "Cute Snowmen Merry Christmas Poster | Free Download",
    "This adorable snowman family poster is perfect for Christmas cards, classroom decor and cheerful holiday posts. Knitted scarves, gift boxes and snowy pines give it a warm, kid-friendly feel. Visit teamitcenter.com to download this design with a commercial license.",
  ),
  d(
    "merry-christmas-candy-cane-frame-design",
    "Merry Christmas Candy Cane Frame Greeting Design",
    "Red script lettering framed by candy canes, peppermint candies, satin ribbons and pine sprigs on a cream background. A sweet flat-lay style design for Christmas cards, invitations and festive product covers.",
    ["merry christmas", "candy cane", "christmas frame", "peppermint candy", "christmas greeting", "red ribbon", "christmas card design", "candy cane border", "holiday frame", "christmas typography", "festive frame", "christmas background", "xmas greeting", "christmas candy", "holiday card", "christmas design", "seasonal frame", "christmas poster", "red and white christmas", "christmas decoration", "greeting card", "christmas wishes", "holiday design", "christmas print", "festive border", "christmas artwork", "winter greeting", "christmas banner", "peppermint swirl", "christmas template"],
    "Christmas",
    "Merry Christmas Candy Cane Frame | Free Download",
    "A sweet candy cane and peppermint frame around elegant red Merry Christmas lettering, ideal for cards, invitations and festive covers. The cream background keeps the design bright and gift-ready. Visit teamitcenter.com to download this design with a commercial license.",
  ),
  d(
    "merry-christmas-elegant-tree-gifts-poster",
    "Merry Christmas Elegant Tree with Gifts Poster",
    "A richly decorated Christmas tree with gold and red ornaments, velvet bows and glowing candles stands over wrapped gifts on a deep red background. A luxurious design for premium greeting cards and festive promotions.",
    ["merry christmas", "christmas tree", "decorated christmas tree", "christmas gifts", "gold christmas", "red christmas background", "christmas greeting", "luxury christmas", "christmas poster", "holiday greeting", "christmas card", "festive tree", "christmas ornaments", "christmas wishes", "elegant christmas", "christmas background", "xmas poster", "christmas celebration", "holiday poster", "christmas decor", "gold ornaments", "christmas design", "seasonal greeting", "christmas print", "festive poster", "christmas banner", "holiday wishes", "christmas artwork", "premium christmas", "christmas eve"],
    "Christmas",
    "Elegant Christmas Tree Poster with Gifts | Free Download",
    "A luxurious Christmas tree with gold ornaments, velvet bows and wrapped gifts on a deep red backdrop. Perfect for premium greeting cards, festive promotions and elegant holiday decor. Visit teamitcenter.com to download this design with a commercial license.",
  ),
  d(
    "merry-christmas-golden-reindeer-forest-poster",
    "Merry Christmas Golden Reindeer Winter Forest Poster",
    "Two golden reindeer stand in a snowy pine forest beneath elegant gold Merry Christmas lettering. A serene, premium design for Christmas cards, winter wall art and sophisticated holiday greetings.",
    ["merry christmas", "reindeer", "golden reindeer", "christmas deer", "winter forest", "snowy forest", "christmas greeting", "elegant christmas", "christmas poster", "holiday greeting", "christmas card", "reindeer illustration", "christmas background", "gold christmas", "festive poster", "christmas wishes", "winter wildlife", "christmas design", "xmas poster", "holiday card", "seasonal greeting", "christmas decor", "deer poster", "christmas artwork", "festive illustration", "christmas banner", "winter scene", "christmas print", "holiday wishes", "luxury christmas"],
    "Christmas",
    "Golden Reindeer Merry Christmas Poster | Free Download",
    "Golden reindeer in a snowy pine forest under elegant gold lettering create a calm, premium Christmas look. Ideal for greeting cards, winter wall art and refined holiday posts. Visit teamitcenter.com to download this design with a commercial license.",
  ),
  d(
    "merry-christmas-cozy-fireplace-stockings-poster",
    "Merry Christmas Cozy Fireplace Stockings Poster",
    "A warm stone fireplace with hanging stockings, garlands and lanterns sits beside a decorated Christmas tree and wrapped gifts. A cozy home design for Christmas cards, holiday posters and festive interior themes.",
    ["merry christmas", "fireplace", "christmas stockings", "cozy christmas", "christmas fireplace", "christmas tree", "christmas gifts", "holiday greeting", "christmas poster", "warm christmas", "christmas card", "festive home", "christmas decor", "christmas wishes", "holiday poster", "christmas background", "xmas poster", "christmas celebration", "seasonal greeting", "christmas design", "cozy winter", "christmas artwork", "holiday wishes", "christmas banner", "christmas print", "festive poster", "christmas eve", "home christmas", "christmas illustration", "winter holiday"],
    "Christmas",
    "Cozy Fireplace Merry Christmas Poster | Free Download",
    "Stockings over a glowing fireplace, a decorated tree and piles of gifts make this the cosiest Christmas scene. Great for greeting cards, holiday posters and warm festive posts. Visit teamitcenter.com to download this design with a commercial license.",
  ),
  d(
    "merry-christmas-gingerbread-village-poster",
    "Merry Christmas Gingerbread Village Candy Poster",
    "A whimsical gingerbread village with candy paths, snowmen and a church glows under a starry night sky. A playful design for Christmas cards, bakery promotions and sweet holiday greetings.",
    ["merry christmas", "gingerbread village", "gingerbread house", "candy christmas", "christmas village", "christmas greeting", "gingerbread poster", "christmas illustration", "holiday greeting", "christmas card", "candy cane", "christmas town", "festive poster", "christmas wishes", "gingerbread artwork", "christmas background", "xmas poster", "holiday card", "christmas design", "sweet christmas", "seasonal greeting", "christmas decor", "winter village", "christmas banner", "holiday wishes", "christmas print", "festive illustration", "christmas celebration", "gingerbread design", "christmas scene"],
    "Christmas",
    "Gingerbread Village Merry Christmas Poster | Free Download",
    "A candy-filled gingerbread village with snowmen, candy paths and a glowing church under the stars. Perfect for Christmas cards, bakery promos and playful holiday greetings. Visit teamitcenter.com to download this design with a commercial license.",
  ),
  d(
    "merry-christmas-golden-bells-greeting-card",
    "Merry Christmas Golden Bells Elegant Greeting Card",
    "Two golden bells hang from a red satin bow among pine branches and pine cones above gold script lettering. A classic, elegant design for Christmas cards, invitations and timeless holiday greetings.",
    ["merry christmas", "christmas bells", "golden bells", "jingle bells", "christmas greeting", "elegant christmas card", "pine branches", "red bow", "christmas card design", "holiday greeting", "christmas poster", "festive bells", "christmas wishes", "gold christmas", "christmas background", "xmas card", "holiday card", "christmas design", "seasonal greeting", "christmas decor", "pine cones", "christmas artwork", "festive poster", "christmas banner", "holiday wishes", "christmas print", "classic christmas", "christmas illustration", "winter greeting", "christmas template"],
    "Christmas",
    "Golden Bells Merry Christmas Card | Free Download",
    "Golden bells with a red satin bow and pine branches give this greeting a classic, elegant feel. Ideal for Christmas cards, invitations and timeless holiday wishes. Visit teamitcenter.com to download this design with a commercial license.",
  ),
  d(
    "merry-christmas-watercolor-candles-card",
    "Merry Christmas Watercolor Candles Greeting Card",
    "Three lit candles surrounded by pine cones, white flowers, holly berries and gold ornaments in soft watercolor style. A peaceful design for Christmas cards, holiday invitations and gentle seasonal greetings.",
    ["merry christmas", "christmas candles", "watercolor christmas", "candle greeting", "christmas card", "holiday greeting", "watercolor illustration", "christmas poster", "festive candles", "christmas wishes", "pine cones", "christmas flowers", "gold ornaments", "christmas background", "xmas card", "holiday card design", "christmas design", "seasonal greeting", "christmas decor", "elegant christmas", "christmas artwork", "festive poster", "christmas banner", "holiday wishes", "christmas print", "winter greeting", "candlelight christmas", "christmas illustration", "christmas template", "peaceful christmas"],
    "Christmas",
    "Watercolor Candles Merry Christmas Card | Free Download",
    "Soft watercolor candles with pine cones, white blooms and gold ornaments create a peaceful Christmas mood. Lovely for greeting cards, invitations and gentle holiday posts. Visit teamitcenter.com to download this design with a commercial license.",
  ),
  d(
    "merry-christmas-gold-lettering-red-velvet-poster",
    "Merry Christmas Gold Lettering Red Velvet Poster",
    "Ornate gold 3D lettering shines on a rich red velvet background framed by pine branches, gold baubles and ribbons. A luxurious design for premium Christmas cards, banners and festive promotions.",
    ["merry christmas", "gold lettering", "red velvet background", "luxury christmas", "christmas typography", "gold ornaments", "christmas greeting", "elegant christmas poster", "christmas background", "holiday greeting", "christmas card", "festive poster", "christmas wishes", "gold christmas design", "christmas decor", "xmas poster", "holiday poster", "christmas design", "seasonal greeting", "christmas banner", "christmas artwork", "premium christmas", "christmas print", "festive background", "holiday wishes", "christmas celebration", "gold snowflakes", "christmas template", "winter greeting", "christmas illustration"],
    "Christmas",
    "Gold Lettering Red Velvet Christmas Poster | Free Download",
    "Ornate gold lettering on deep red velvet with baubles and ribbons makes a rich, premium Christmas statement. Perfect for luxury cards, banners and festive promotions. Visit teamitcenter.com to download this design with a commercial license.",
  ),
  d(
    "happy-new-year-2027-minimal-gold-poster",
    "Happy New Year 2027 Minimal Gold Greeting Poster",
    "Large gold 2027 numerals with hanging baubles and ribbons on a clean cream background with a peace and new beginnings message. A minimal, elegant design for New Year cards and refined seasonal greetings.",
    ["happy new year 2027", "new year greeting", "gold 2027", "minimal new year", "new year poster", "new year card", "elegant new year", "2027 celebration", "new year wishes", "gold typography", "new year background", "festive greeting", "new year design", "holiday greeting", "new year banner", "2027 poster", "new year wishes card", "luxury new year", "new year illustration", "seasonal greeting", "new year print", "celebration poster", "new year template", "gold ornaments", "new year decor", "festive poster", "new beginnings", "new year artwork", "holiday wishes", "2027 greeting"],
    "New Year 2027",
    "Happy New Year 2027 Minimal Gold Poster | Free Download",
    "Clean cream styling with large gold 2027 numerals and delicate hanging ornaments for a calm, elegant New Year greeting. Perfect for cards, wishes posts and refined seasonal decor. Visit teamitcenter.com to download this design with a commercial license.",
  ),
  d(
    "happy-new-year-2027-golden-fireworks-poster",
    "Happy New Year 2027 Golden Fireworks Celebration Poster",
    "Bold gold 2027 numerals burst under golden fireworks on a black background with ornaments and confetti. A high-energy design for New Year party posters, banners and celebration greetings.",
    ["happy new year 2027", "new year fireworks", "golden fireworks", "2027 celebration", "new year poster", "fireworks background", "new year greeting", "gold 2027", "new year party", "celebration poster", "new year wishes", "festive fireworks", "new year card", "holiday greeting", "new year design", "black and gold new year", "new year banner", "2027 poster", "fireworks celebration", "new year decor", "seasonal greeting", "new year print", "festive poster", "new year template", "gold ornaments", "new year artwork", "holiday wishes", "new year eve", "celebration background", "2027 greeting"],
    "New Year 2027",
    "New Year 2027 Golden Fireworks Poster | Free Download",
    "Golden fireworks explode over bold 2027 numerals on a dramatic black background. A high-energy pick for New Year party posters, banners and celebration greetings. Visit teamitcenter.com to download this design with a commercial license.",
  ),
  d(
    "happy-new-year-2027-gold-balloons-poster",
    "Happy New Year 2027 Gold Balloons Party Poster",
    "Shiny gold foil balloons form 2027 among star balloons, confetti and ribbons on a bright cream background. A joyful design for New Year party invitations, posters and celebration posts.",
    ["happy new year 2027", "gold balloons", "new year party", "balloon celebration", "2027 balloons", "new year poster", "party greeting", "new year wishes", "gold party decor", "new year card", "celebration poster", "festive balloons", "new year background", "holiday greeting", "new year design", "star balloons", "new year banner", "2027 poster", "party poster", "new year decor", "seasonal greeting", "new year print", "festive poster", "new year template", "confetti celebration", "new year artwork", "holiday wishes", "new year eve party", "balloon numbers", "2027 greeting"],
    "New Year 2027",
    "New Year 2027 Gold Balloons Poster | Free Download",
    "Gold foil 2027 balloons with stars and confetti bring instant party energy to any New Year design. Great for party invitations, posters and celebration posts. Visit teamitcenter.com to download this design with a commercial license.",
  ),
  d(
    "happy-new-year-2027-city-skyline-fireworks-poster",
    "Happy New Year 2027 City Skyline Fireworks Poster",
    "Golden 2027 numerals glow above a city skyline reflected in water as fireworks fill the night sky. A cinematic design for New Year posters, event promotions and urban celebration greetings.",
    ["happy new year 2027", "city fireworks", "new year skyline", "fireworks celebration", "2027 city poster", "new year poster", "city night celebration", "new year greeting", "gold fireworks", "new year wishes", "urban new year", "celebration poster", "new year card", "holiday greeting", "new year design", "skyline fireworks", "new year banner", "2027 poster", "new year party", "festive poster", "new year background", "seasonal greeting", "new year print", "new year template", "city celebration", "new year artwork", "holiday wishes", "new year eve", "fireworks skyline", "2027 greeting"],
    "New Year 2027",
    "New Year 2027 City Fireworks Poster | Free Download",
    "Fireworks over a glittering city skyline with gold 2027 numerals create a cinematic New Year scene. Ideal for event posters, promotions and urban celebration greetings. Visit teamitcenter.com to download this design with a commercial license.",
  ),
  d(
    "happy-new-year-2027-champagne-toast-poster",
    "Happy New Year 2027 Champagne Toast Celebration Poster",
    "Two champagne glasses toast beneath gold 2027 numerals and fireworks with a cheers to a brilliant year ahead message. A glamorous design for New Year party posters, invitations and celebration greetings.",
    ["happy new year 2027", "champagne toast", "new year celebration", "champagne glasses", "2027 party", "new year poster", "celebration greeting", "gold fireworks", "new year wishes", "party poster", "new year card", "festive celebration", "new year background", "holiday greeting", "new year design", "champagne celebration", "new year banner", "2027 poster", "new year party decor", "gold celebration", "seasonal greeting", "new year print", "festive poster", "new year template", "new year artwork", "holiday wishes", "new year eve", "toast celebration", "luxury new year", "2027 greeting"],
    "New Year 2027",
    "New Year 2027 Champagne Toast Poster | Free Download",
    "A sparkling champagne toast under gold 2027 numerals and fireworks sets a glamorous party mood. Perfect for New Year invitations, party posters and celebration greetings. Visit teamitcenter.com to download this design with a commercial license.",
  ),
  d(
    "new-year-2027-calendar-twelve-months",
    "New Year 2027 Calendar Twelve Months at a Glance",
    "A clean one-page 2027 calendar showing all twelve months in an elegant gold and cream layout with botanical accents. Ideal as a printable wall calendar, planner insert or office year-at-a-glance poster.",
    ["2027 calendar", "new year calendar", "printable calendar 2027", "yearly calendar", "twelve months calendar", "2027 planner", "calendar poster", "minimal calendar", "gold calendar design", "annual calendar", "calendar template", "2027 year calendar", "wall calendar", "calendar printable", "monthly calendar", "new year planner", "elegant calendar", "calendar design", "2027 schedule", "year at a glance", "calendar print", "office calendar", "home calendar", "calendar poster design", "2027 dates", "calendar background", "planner poster", "yearly planner", "calendar artwork", "new year 2027"],
    "Calendar",
    "2027 Calendar Printable | Twelve Months at a Glance",
    "Plan the whole year on one elegant page with this gold and cream 2027 calendar showing all twelve months. Print it for your wall, desk or planner and start the year organised. Visit teamitcenter.com to download this design with a commercial license.",
  ),
  d(
    "happy-new-year-2027-midnight-clock-navy-poster",
    "Happy New Year 2027 Midnight Clock Navy Poster",
    "A golden Roman-numeral clock striking midnight glows on a deep navy background with fireworks above gold 2027 numerals. A classic countdown design for New Year posters, cards and event greetings.",
    ["happy new year 2027", "midnight clock", "new year countdown", "vintage clock", "navy new year poster", "2027 clock", "new year greeting", "clock celebration", "new year poster", "gold clock", "new year wishes", "countdown poster", "new year card", "holiday greeting", "new year design", "midnight celebration", "new year banner", "2027 poster", "roman numerals clock", "festive poster", "new year background", "seasonal greeting", "new year print", "new year template", "fireworks clock", "new year artwork", "holiday wishes", "new year eve", "elegant countdown", "2027 greeting"],
    "New Year 2027",
    "New Year 2027 Midnight Clock Poster | Free Download",
    "A golden midnight clock on deep navy with fireworks captures the countdown moment for 2027. A classic choice for New Year posters, cards and event greetings. Visit teamitcenter.com to download this design with a commercial license.",
  ),
  d(
    "happy-new-year-2027-floral-gold-poster",
    "Happy New Year 2027 Floral Gold Greeting Poster",
    "Ornate gold 2027 numerals framed by watercolor roses, eucalyptus and golden foliage on a soft cream background. A graceful design for New Year cards, invitations and feminine seasonal greetings.",
    ["happy new year 2027", "floral new year", "gold floral greeting", "new year flowers", "elegant new year", "2027 floral poster", "new year greeting", "watercolor flowers", "new year card", "new year wishes", "floral celebration", "new year poster", "gold typography", "holiday greeting", "new year design", "roses greeting", "new year banner", "2027 poster", "festive flowers", "new year background", "seasonal greeting", "new year print", "new year template", "floral artwork", "new year decor", "holiday wishes", "new year illustration", "luxury greeting", "new beginnings", "2027 greeting"],
    "New Year 2027",
    "Floral Happy New Year 2027 Poster | Free Download",
    "Watercolor roses and golden foliage frame ornate 2027 numerals for a soft, graceful New Year greeting. Lovely for cards, invitations and elegant seasonal posts. Visit teamitcenter.com to download this design with a commercial license.",
  ),
  d(
    "happy-new-year-2027-ornate-golden-clock-poster",
    "Happy New Year 2027 Ornate Golden Clock Poster",
    "An ornate baroque golden clock with visible gears shines on black with fireworks and a welcome the dawn of a new era message. A luxurious countdown design for premium New Year posters and greetings.",
    ["happy new year 2027", "ornate clock", "golden clock", "baroque clock", "new year countdown", "black and gold new year", "2027 clock poster", "new year greeting", "luxury clock design", "new year poster", "new year wishes", "midnight clock", "new year card", "holiday greeting", "new year design", "vintage golden clock", "new year banner", "2027 poster", "festive clock", "new year background", "seasonal greeting", "new year print", "new year template", "fireworks celebration", "new year artwork", "holiday wishes", "new year eve", "elegant clock", "new era greeting", "2027 greeting"],
    "New Year 2027",
    "Ornate Golden Clock New Year 2027 Poster | Free Download",
    "A baroque golden clock with glowing gears and fireworks welcomes the dawn of a new era in 2027. A luxurious pick for premium New Year posters and greetings. Visit teamitcenter.com to download this design with a commercial license.",
  ),
  d(
    "happy-new-year-2027-green-gold-ornaments-poster",
    "Happy New Year 2027 Green Gold Ornaments Poster",
    "Flowing gold script and 2027 numerals shine on a deep green background with hanging gold ornaments, stars and fireworks. An elegant design for New Year cards, banners and prosperity wishes.",
    ["happy new year 2027", "green and gold new year", "gold ornaments", "new year greeting", "elegant new year poster", "2027 celebration", "new year wishes", "green new year background", "new year card", "festive ornaments", "new year poster", "gold typography", "holiday greeting", "new year design", "hanging ornaments", "new year banner", "2027 poster", "luxury new year", "new year background", "seasonal greeting", "new year print", "new year template", "festive poster", "new year artwork", "holiday wishes", "new year eve", "gold stars", "prosperity wishes", "new year decor", "2027 greeting"],
    "New Year 2027",
    "Green Gold Happy New Year 2027 Poster | Free Download",
    "Deep green with flowing gold script, hanging ornaments and fireworks makes an elegant 2027 greeting. Perfect for New Year cards, banners and prosperity wishes. Visit teamitcenter.com to download this design with a commercial license.",
  ),
  d(
    "secure-data-network-encryption-padlock-mesh",
    "Secure Data Network Encryption Padlock Mesh Background",
    "A glowing blue network of connected nodes carries small padlock icons above the words Secure Data Network on a dark background. It suits cybersecurity presentations, encryption articles and technology website headers. Download it free with a commercial license at teamitcenter.com.",
    ["secure data network", "data encryption", "network security", "cybersecurity background", "padlock network", "encrypted connections", "digital security", "network nodes", "data protection", "secure communication", "cyber network", "encryption technology", "blue network background", "information security", "online privacy", "network mesh", "data privacy", "secure internet", "cyber protection", "digital network", "technology background", "secure cloud network", "network encryption", "padlock icons", "data security concept", "cybersecurity poster", "network illustration", "glowing network", "secure data transfer", "it security"],
    "Cybersecurity & Technology",
    "Secure Data Network Encryption Mesh | Free Download",
    "Show encrypted connections clearly with this glowing padlock network over a dark blue mesh. It works well for cybersecurity slides, encryption explainers and technology headers. Visit teamitcenter.com to download this design with a commercial license.",
  ),
  d(
    "binary-data-particles-streaming-technology-background",
    "Binary Data Particles Streaming Technology Background",
    "Horizontal streams of blue light, glowing particles and binary digits race through a dark digital space. The wide composition works for big-data covers, technology presentations and website hero sections. Download it free with a commercial license at teamitcenter.com.",
    ["binary data stream", "data particles", "digital data flow", "big data background", "blue technology background", "binary code", "data streaming", "cyberspace background", "glowing particles", "digital particles", "data visualization", "technology wallpaper", "futuristic background", "data transfer", "digital network", "information flow", "blue light streaks", "cyber data", "abstract technology", "data science background", "streaming data", "digital highway", "binary background", "tech presentation background", "data movement", "glowing data lines", "digital transformation", "network data", "futuristic data", "computer data"],
    "Cybersecurity & Technology",
    "Binary Data Particles Streaming Background | Free Download",
    "Fast horizontal light streams and binary particles give this background a strong big-data feel. Use it for technology covers, presentation title slides and digital product headers. Visit teamitcenter.com to download this design with a commercial license.",
  ),
  d(
    "blue-digital-data-wave-particle-technology-background",
    "Blue Digital Data Wave Particle Technology Background",
    "Undulating waves made from thousands of blue and violet dots form a calm digital landscape against a dark background. It is a versatile backdrop for analytics, AI and software presentations. Download it free with a commercial license at teamitcenter.com.",
    ["digital data wave", "blue particle wave", "abstract data background", "technology wave", "data visualization", "particle landscape", "blue wave background", "futuristic technology", "digital landscape", "glowing dots", "data analytics background", "abstract technology", "blue digital art", "wave particles", "big data visualization", "cyber background", "digital terrain", "particle mesh", "technology wallpaper", "data flow", "artificial intelligence background", "digital waves", "glowing particle field", "abstract blue background", "tech presentation", "data science art", "futuristic landscape", "digital network wave", "blue abstract art", "technology design"],
    "Cybersecurity & Technology",
    "Blue Digital Data Wave Background | Free Download",
    "A flowing dotted wave creates a clean, futuristic backdrop for analytics, AI and software topics. The dark blue palette leaves plenty of room for headlines and charts. Visit teamitcenter.com to download this design with a commercial license.",
  ),
  d(
    "digestive-system-activity-human-anatomy-medical-poster",
    "Digestive System Activity Human Anatomy Medical Poster",
    "A blue translucent human torso highlights the stomach and intestines in red beneath the heading Digestive System Activity: Intense. This stylized educational illustration suits biology lessons, health presentations and digestive-system explainers. Download it free with a commercial license at teamitcenter.com.",
    ["digestive system", "human anatomy", "digestive anatomy", "stomach illustration", "intestines illustration", "medical poster", "human torso anatomy", "digestive health", "metabolic zones", "anatomy illustration", "medical illustration", "biology poster", "human body systems", "gastrointestinal system", "digestive organs", "stomach and intestines", "health education poster", "anatomy chart", "medical infographic", "human digestive tract", "digestive activity", "internal organs", "medical presentation", "healthcare poster", "anatomy education", "human body illustration", "gastroenterology", "digestive system diagram", "medical artwork", "biology education"],
    "Medical & Anatomy",
    "Digestive System Activity Anatomy Poster | Free Download",
    "Use this glowing torso illustration to introduce the stomach, intestines and digestive activity in class or health content. The red digestive organs stand out clearly against the blue body. Visit teamitcenter.com to download this design with a commercial license.",
  ),
  d(
    "dissolving-digital-padlock-secure-data-network-artwork",
    "Dissolving Digital Padlock Secure Data Network Artwork",
    "A wireframe blue padlock dissolves into particles and drifting light trails above the words Secure Data Network. The artwork fits digital-security articles, encryption concepts and technology presentations. Download it free with a commercial license at teamitcenter.com.",
    ["dissolving padlock", "digital padlock", "secure data network", "cybersecurity art", "data security", "network padlock", "digital security concept", "encryption concept", "cyber protection", "padlock particles", "wireframe padlock", "digital lock", "information security", "secure network", "cyber security background", "blue padlock", "technology security", "data protection", "network security", "abstract cybersecurity", "glowing padlock", "digital encryption", "security technology", "secure data transfer", "padlock illustration", "futuristic security", "data privacy", "it security", "cyber security design", "secure data concept"],
    "Cybersecurity & Technology",
    "Dissolving Digital Padlock Network Art | Free Download",
    "A wireframe padlock breaks into glowing particles in this dramatic secure-network artwork. It is ideal for encryption, privacy and cybersecurity presentation covers. Visit teamitcenter.com to download this design with a commercial license.",
  ),
  d(
    "glowing-blue-padlock-data-security-digital-protection",
    "Glowing Blue Padlock Data Security Digital Protection",
    "A bright neon-blue padlock stands in the center of a dotted digital grid with the words Data Security and Digital Protection below. It is a clear visual for privacy, password and information-security content. Download it free with a commercial license at teamitcenter.com.",
    ["data security", "glowing padlock", "blue padlock icon", "digital protection", "cybersecurity icon", "padlock security", "information security", "data protection", "secure data", "cyber security background", "digital lock", "encryption icon", "network security", "privacy protection", "secure technology", "blue security background", "padlock illustration", "cyber protection", "digital safety", "secure internet", "technology security", "data privacy", "security poster", "futuristic padlock", "circuit background", "online security", "it security", "digital defense", "secure access", "cybersecurity design"],
    "Cybersecurity & Technology",
    "Glowing Blue Padlock Data Security | Free Download",
    "A centered neon padlock makes data protection instantly clear in this blue digital design. Use it for privacy guides, password-safety posts and security presentations. Visit teamitcenter.com to download this design with a commercial license.",
  ),
  d(
    "hand-holding-cybersecurity-padlock-protection-interface",
    "Hand Holding Cybersecurity Padlock Protection Interface",
    "An open hand presents a circular holographic padlock surrounded by shield, globe, folder and fingerprint icons. The image suits cybersecurity services, biometric security and digital-protection presentations. Download it free with a commercial license at teamitcenter.com.",
    ["cybersecurity hand", "hand holding padlock", "digital security", "cyber protection", "data protection", "security interface", "padlock hologram", "biometric security", "fingerprint security", "secure network", "information security", "cyber defense", "digital protection", "security technology", "data privacy", "online safety", "futuristic security", "shield icon", "secure access", "network protection", "cybersecurity concept", "hand technology", "digital lock", "privacy protection", "secure cloud", "cyber security poster", "technology background", "data security", "internet security", "it security"],
    "Cybersecurity & Technology",
    "Hand Holding Cybersecurity Padlock | Free Download",
    "An open hand holds a glowing security interface with padlock, shield and fingerprint icons. It is a strong visual for cybersecurity services and digital-protection content. Visit teamitcenter.com to download this design with a commercial license.",
  ),
  d(
    "hands-typing-laptop-cybersecurity-padlock-network",
    "Hands Typing Laptop with Cybersecurity Padlock Network",
    "Hands type on a laptop beside a code-filled screen while connected padlock icons float above the keyboard. The bright office scene fits secure-coding, workplace security and online-protection content. Download it free with a commercial license at teamitcenter.com.",
    ["hands typing laptop", "cybersecurity laptop", "laptop security", "padlock network", "secure computer", "data protection", "cyber security", "online security", "laptop keyboard", "secure coding", "information security", "digital security", "network protection", "computer security", "secure work", "cyber protection", "data privacy", "technology security", "programmer security", "secure connection", "internet security", "business cybersecurity", "laptop padlocks", "secure data", "it security", "digital protection", "cyber defense", "secure workspace", "encryption concept", "computer protection"],
    "Cybersecurity & Technology",
    "Hands Typing Laptop Security Network | Free Download",
    "Floating padlocks connect over a laptop keyboard in this bright secure-work scene. Use it for workplace cybersecurity, secure coding and online-safety content. Visit teamitcenter.com to download this design with a commercial license.",
  ),
  d(
    "human-respiratory-system-labeled-anatomy-infographic",
    "Human Respiratory System Labeled Anatomy Infographic",
    "A labeled respiratory-system infographic shows the nasal cavity, pharynx, larynx, trachea, bronchus, bronchiole and alveoli above two lungs. The clean light background suits biology lessons and respiratory-health presentations. Download it free with a commercial license at teamitcenter.com.",
    ["respiratory system", "human lungs anatomy", "labeled respiratory system", "lungs diagram", "trachea anatomy", "bronchus illustration", "alveoli diagram", "respiratory anatomy", "human anatomy infographic", "medical illustration", "biology poster", "lungs and airways", "nasal cavity diagram", "pharynx anatomy", "larynx illustration", "bronchiole diagram", "pulmonary system", "anatomy education", "medical chart", "human body systems", "respiratory health", "lung anatomy poster", "medical presentation", "healthcare education", "anatomy diagram", "respiratory organs", "science poster", "medical artwork", "human physiology", "educational anatomy"],
    "Medical & Anatomy",
    "Human Respiratory System Labeled Diagram | Free Download",
    "Teach the airway pathway with this clearly labeled lungs and respiratory-system infographic. Labels run from the nasal cavity and trachea to the bronchioles and alveoli. Visit teamitcenter.com to download this design with a commercial license.",
  ),
  d(
    "human-torso-vital-organs-labeled-anatomy-illustration",
    "Human Torso Vital Organs Labeled Anatomy Illustration",
    "A blue wireframe torso displays orange vital organs with labels for the heart, lungs, liver, stomach and intestines. The portrait layout works for anatomy lessons, organ-system posters and health presentations. Download it free with a commercial license at teamitcenter.com.",
    ["human torso anatomy", "vital organs", "labeled anatomy", "heart lungs stomach", "liver anatomy", "intestines illustration", "human organs diagram", "medical illustration", "anatomy poster", "internal organs", "human body systems", "torso organs", "digestive organs", "respiratory organs", "anatomy chart", "medical infographic", "biology poster", "organ labels", "human anatomy art", "healthcare education", "medical presentation", "anatomy education", "human physiology", "internal anatomy", "organ system diagram", "science poster", "medical artwork", "body organs illustration", "educational anatomy", "human torso diagram"],
    "Medical & Anatomy",
    "Human Torso Vital Organs Anatomy | Free Download",
    "Orange organs glow inside a blue torso with clear labels for the heart, lungs, liver, stomach and intestines. It is ready for anatomy lessons and organ-system posters. Visit teamitcenter.com to download this design with a commercial license.",
  ),
  d(
    "human-torso-highlighted-stomach-esophagus-anatomy-art",
    "Human Torso Highlighted Stomach Esophagus Anatomy Art",
    "A blue X-ray-style torso and ribcage highlight the esophagus and stomach in red and orange above blue intestines. This close anatomical view suits digestive-health explainers and classroom visuals. Download it free with a commercial license at teamitcenter.com.",
    ["highlighted stomach", "human torso anatomy", "esophagus anatomy", "stomach illustration", "digestive system", "medical illustration", "x ray anatomy", "human organs", "gastroenterology", "stomach diagram", "digestive anatomy", "esophagus and stomach", "internal organs", "medical poster", "anatomy illustration", "human body systems", "gastrointestinal tract", "stomach health", "biology poster", "medical artwork", "anatomy education", "healthcare presentation", "digestive organs", "torso x ray", "medical infographic", "human anatomy art", "stomach anatomy", "science illustration", "internal anatomy", "educational poster"],
    "Medical & Anatomy",
    "Highlighted Stomach and Esophagus Anatomy | Free Download",
    "The stomach and esophagus glow red inside a blue ribcage in this focused digestive illustration. Use it for stomach-health lessons and gastrointestinal presentations. Visit teamitcenter.com to download this design with a commercial license.",
  ),
  d(
    "ai-neural-network-brain-deep-learning-infographic-art",
    "AI Neural Network Brain Deep Learning Infographic Art",
    "A glowing digital brain is surrounded by labeled input, hidden and output layers plus a learning and optimization cycle. The infographic is made for AI lessons, machine-learning presentations and technology articles. Download it free with a commercial license at teamitcenter.com.",
    ["ai neural network", "artificial intelligence brain", "deep learning infographic", "neural network diagram", "machine learning", "ai brain illustration", "input layer", "hidden layers", "output layer", "backpropagation", "ai technology", "neural network art", "deep learning diagram", "artificial intelligence poster", "machine learning infographic", "brain technology", "data science", "ai education", "neural network layers", "intelligent systems", "technology infographic", "ai presentation", "computer brain", "pattern recognition", "ai optimization", "futuristic technology", "digital brain", "machine learning art", "artificial intelligence design", "tech education poster"],
    "Cybersecurity & Technology",
    "AI Neural Network Brain Infographic | Free Download",
    "Explain neural networks with a glowing AI brain, labeled layers and a backpropagation learning cycle. It fits machine-learning lessons, articles and presentation covers. Visit teamitcenter.com to download this design with a commercial license.",
  ),
  d(
    "blue-light-particles-transforming-data-stream-art",
    "Blue Light Particles Transforming into Data Stream Art",
    "Loose blue particles and fine network lines gather on the left and transform into a smooth beam of light flowing right. The abstract artwork suits digital-transformation, data-flow and technology presentations. Download it free with a commercial license at teamitcenter.com.",
    ["light particles", "data stream", "blue particles", "digital transformation", "particle network", "abstract technology", "data flow", "futuristic background", "glowing light trails", "digital energy", "technology background", "particle transformation", "blue light stream", "data visualization", "cyber background", "digital network", "abstract blue art", "light wave", "futuristic data", "technology wallpaper", "digital particles", "information flow", "glowing network", "data movement", "abstract technology art", "tech presentation background", "blue light art", "digital stream", "network particles", "futuristic design"],
    "Cybersecurity & Technology",
    "Light Particles Transforming into Data Stream | Free Download",
    "Scattered particles gather into one flowing beam in this abstract digital-transformation artwork. It makes an elegant cover for data-flow and technology topics. Visit teamitcenter.com to download this design with a commercial license.",
  ),
  d(
    "human-intestines-labeled-digestive-anatomy-illustration",
    "Human Intestines Labeled Digestive Anatomy Illustration",
    "A blue lower torso frames bright red intestines labeled duodenum, small intestine, large intestine and rectum. The focused diagram is useful for digestive anatomy lessons and gastrointestinal presentations. Download it free with a commercial license at teamitcenter.com.",
    ["human intestines", "digestive anatomy", "small intestine", "large intestine", "duodenum diagram", "rectum anatomy", "intestines illustration", "gastrointestinal system", "medical illustration", "digestive organs", "human anatomy", "bowel anatomy", "digestive tract diagram", "medical poster", "anatomy chart", "internal organs", "biology poster", "gastrointestinal anatomy", "medical infographic", "human torso anatomy", "digestive health", "anatomy education", "healthcare presentation", "medical artwork", "science poster", "digestive system diagram", "abdominal organs", "educational anatomy", "human body illustration", "gastroenterology"],
    "Medical & Anatomy",
    "Human Intestines Labeled Anatomy Diagram | Free Download",
    "Red intestines stand out in this labeled lower-torso diagram showing the duodenum, small intestine, large intestine and rectum. It is ready for digestive anatomy lessons. Visit teamitcenter.com to download this design with a commercial license.",
  ),
  d(
    "padlock-icons-blue-circuit-board-security-background",
    "Padlock Icons on Blue Circuit Board Security Background",
    "A large white padlock inside a glowing ring sits over blue circuit traces, with smaller padlocks near the corners. The design fits hardware-security, encryption and cybersecurity backgrounds. Download it free with a commercial license at teamitcenter.com.",
    ["padlock circuit board", "cybersecurity background", "circuit board security", "digital padlock", "data security", "network security", "cyber protection", "blue circuit background", "security icons", "information security", "digital protection", "encryption concept", "secure technology", "padlock icons", "technology security", "cyber security poster", "circuit board art", "data protection", "online security", "secure network", "futuristic security", "digital lock", "privacy protection", "it security", "secure access", "electronic security", "technology background", "cyber defense", "padlock illustration", "security design"],
    "Cybersecurity & Technology",
    "Padlock Icons on Circuit Board Security | Free Download",
    "A central padlock ring and corner lock icons glow over detailed blue circuitry. Use this background for hardware security, encryption and cybersecurity topics. Visit teamitcenter.com to download this design with a commercial license.",
  ),
  d(
    "parasitic-infection-human-digestive-system-anatomy-art",
    "Parasitic Infection Human Digestive System Anatomy Art",
    "A full blue human torso shows a green esophagus, stomach and intestines containing yellow parasitic worms, with labels for the infection. The educational illustration suits parasitology lessons and digestive-health awareness content. Download it free with a commercial license at teamitcenter.com.",
    ["parasitic infection", "digestive parasites", "intestinal worms", "human digestive system", "parasite anatomy", "gastrointestinal infection", "medical illustration", "stomach parasites", "small intestine worms", "digestive health", "parasitology poster", "human anatomy", "digestive tract infection", "medical poster", "biology illustration", "intestinal parasites", "esophagus stomach intestines", "healthcare education", "medical infographic", "anatomy artwork", "parasite infection diagram", "digestive system anatomy", "medical presentation", "science poster", "human torso anatomy", "gastrointestinal parasites", "anatomy education", "health awareness", "medical artwork", "educational anatomy"],
    "Medical & Anatomy",
    "Parasitic Infection Digestive System Anatomy | Free Download",
    "Yellow worms inside a full digestive tract make parasitic infection easy to explain in educational content. Labels identify the esophagus, stomach, small intestine and infection. Visit teamitcenter.com to download this design with a commercial license.",
  ),
  d(
    "parasites-isolated-human-digestive-tract-anatomy",
    "Parasites in Isolated Human Digestive Tract Anatomy",
    "An isolated digestive tract shows yellow worms through the esophagus, stomach, small intestine and large intestine on a dark blue background. The clean labels make it useful for parasitology teaching and health-awareness visuals. Download it free with a commercial license at teamitcenter.com.",
    ["intestinal parasites", "parasitic infection", "digestive tract anatomy", "parasites in intestines", "stomach worms", "human digestive system", "medical illustration", "small intestine parasites", "large intestine", "esophagus anatomy", "parasitology diagram", "gastrointestinal parasites", "digestive anatomy", "medical poster", "biology illustration", "intestinal worms", "human anatomy", "digestive infection", "medical infographic", "anatomy artwork", "healthcare education", "science poster", "digestive organs", "parasite infection illustration", "medical presentation", "anatomy education", "gastrointestinal tract", "educational anatomy", "human body systems", "medical design"],
    "Medical & Anatomy",
    "Parasites in Human Digestive Tract | Free Download",
    "This isolated digestive tract clearly shows worms moving through the stomach and intestines. Its labels make it practical for parasitology lessons and awareness posts. Visit teamitcenter.com to download this design with a commercial license.",
  ),
  d(
    "person-typing-laptop-digital-security-shield-icon",
    "Person Typing Laptop with Digital Security Shield Icon",
    "A person types on a laptop in a dim office while a translucent shield with a keyhole floats above the keyboard. The scene suits remote-work security, online protection and cybersecurity service content. Download it free with a commercial license at teamitcenter.com.",
    ["person typing laptop", "laptop security shield", "cybersecurity work", "secure laptop", "digital security", "online protection", "computer security", "data protection", "security shield icon", "cyber defense", "secure workspace", "information security", "internet security", "laptop protection", "digital safety", "cyber security poster", "technology security", "data privacy", "secure connection", "business security", "remote work security", "computer protection", "privacy protection", "it security", "secure computing", "digital protection", "cybersecurity concept", "laptop keyboard", "office technology", "network security"],
    "Cybersecurity & Technology",
    "Person Typing Laptop Security Shield | Free Download",
    "A glowing shield rises over a laptop keyboard in this moody secure-work scene. It fits remote-work security, online protection and cybersecurity services. Visit teamitcenter.com to download this design with a commercial license.",
  ),
  d(
    "laptop-secure-login-password-shield-wooden-desk-art",
    "Laptop Secure Login Password Shield on Wooden Desk Art",
    "Hands type on a laptop showing a shield, user and password fields and a login button on a warm wooden desk. The over-shoulder view is ideal for account-security, password and authentication content. Download it free with a commercial license at teamitcenter.com.",
    ["secure login", "laptop login security", "password protection", "user login screen", "cybersecurity laptop", "account security", "digital shield", "online account protection", "secure password", "computer login", "data protection", "internet security", "login page security", "privacy protection", "secure access", "laptop security", "cyber protection", "information security", "digital safety", "online security", "password security poster", "business cybersecurity", "remote work security", "computer protection", "secure workspace", "technology security", "data privacy", "it security", "login authentication", "digital protection"],
    "Cybersecurity & Technology",
    "Laptop Secure Login Password Shield | Free Download",
    "A laptop login screen with user and password fields sits beside coffee on a wooden desk. Use it for account-security, authentication and password-safety content. Visit teamitcenter.com to download this design with a commercial license.",
  ),
  d(
    "broken-red-padlock-cyber-attack-security-breach-artwork",
    "Broken Red Padlock Cyber Attack Security Breach Artwork",
    "A row of blue circuit padlocks is interrupted by a cracked, exploding red padlock over binary code and error text. The dramatic artwork suits cyber-attack awareness, breach prevention and security-risk presentations. Download it free with a commercial license at teamitcenter.com.",
    ["broken padlock", "cyber attack", "security breach", "red padlock", "hacked security", "data breach concept", "cybersecurity threat", "digital padlocks", "binary code background", "cyber crime", "network attack", "information security", "data protection failure", "cyber threat poster", "security vulnerability", "hacked system", "digital security", "ransomware concept", "cyber defense", "encryption breach", "technology security", "computer hacking", "cyber risk", "security alert", "data security concept", "futuristic padlock", "circuit padlock", "online threat", "it security", "cybersecurity artwork"],
    "Cybersecurity & Technology",
    "Broken Red Padlock Cyber Attack Art | Free Download",
    "A cracked red padlock explodes between blue digital locks to visualize a security breach. It is a bold cover for cyber-attack awareness and risk presentations. Visit teamitcenter.com to download this design with a commercial license.",
  ),
  d(
    "modern-data-center-server-racks-wide-interior",
    "Modern Data Center Server Racks Wide Interior Photo Art",
    "A wide, bright data-center hall shows central rows of black server racks, reflective flooring and overhead cable trays. The spacious view suits cloud-infrastructure, hosting and enterprise-technology content. Download it free with a commercial license at teamitcenter.com.",
    ["data center", "server racks", "modern server room", "cloud infrastructure", "data center interior", "server technology", "network servers", "it infrastructure", "server hall", "cloud computing", "data storage", "enterprise servers", "technology background", "server room photo", "digital infrastructure", "network operations", "server cabinets", "cloud data center", "computer servers", "data center design", "it operations", "server technology background", "modern data center", "network infrastructure", "data hosting", "server hardware", "technology facility", "cloud servers", "data center poster", "enterprise technology"],
    "Cybersecurity & Technology",
    "Modern Data Center Server Racks Interior | Free Download",
    "Central server rows and a reflective floor give this wide data-center hall a clean enterprise look. Use it for cloud infrastructure, hosting and IT presentations. Visit teamitcenter.com to download this design with a commercial license.",
  ),
  d(
    "blue-server-room-aisle-symmetrical-data-center-interior",
    "Blue Server Room Aisle Symmetrical Data Center Interior",
    "A symmetrical server-room corridor stretches into the distance between glass walls and racks lit by vertical blue lights. The one-point perspective works for data-center, cloud and network-infrastructure visuals. Download it free with a commercial license at teamitcenter.com.",
    ["server room aisle", "data center corridor", "blue server room", "server racks", "symmetrical data center", "cloud infrastructure", "server technology", "network servers", "data center interior", "it infrastructure", "server corridor", "blue technology background", "enterprise servers", "data storage", "server cabinets", "futuristic data center", "network operations", "cloud computing", "digital infrastructure", "server hall", "data center design", "server room perspective", "technology facility", "modern servers", "data hosting", "server hardware", "network infrastructure", "cloud servers", "it operations", "data center poster"],
    "Cybersecurity & Technology",
    "Blue Server Room Aisle Data Center | Free Download",
    "Vertical blue lights line both sides of this symmetrical server corridor. The strong perspective is ideal for cloud, hosting and network-infrastructure designs. Visit teamitcenter.com to download this design with a commercial license.",
  ),
  d(
    "inflamed-stomach-gastric-acid-activity-anatomy-poster",
    "Inflamed Stomach Gastric Acid Activity Anatomy Poster",
    "A red inflamed stomach filled with yellow acid bubbles is labeled Inflamed Stomach Pathology and Active Gastric Acid Activity inside a blue torso. The stylized poster supports digestive-health education and gastroenterology presentations. Download it free with a commercial license at teamitcenter.com.",
    ["inflamed stomach", "gastric acid activity", "stomach pathology", "stomach anatomy", "gastric acid illustration", "digestive system", "medical illustration", "stomach inflammation", "human torso anatomy", "gastroenterology", "stomach acid diagram", "digestive anatomy", "medical poster", "stomach health", "gastrointestinal system", "anatomy illustration", "gastric activity", "biology poster", "medical infographic", "internal organs", "healthcare education", "stomach diagram", "digestive organs", "medical artwork", "science poster", "human anatomy", "acid activity illustration", "educational anatomy", "medical presentation", "digestive health"],
    "Medical & Anatomy",
    "Inflamed Stomach Gastric Acid Activity | Free Download",
    "Yellow acid bubbles fill a red inflamed stomach in this clear educational anatomy poster. It helps explain gastric activity and stomach pathology in health content. Visit teamitcenter.com to download this design with a commercial license.",
  ),
  d(
    "acid-reflux-rising-through-esophagus-anatomy-poster",
    "Acid Reflux Rising Through Esophagus Anatomy Poster",
    "An orange reflux pathway rises from a glowing stomach through the esophagus toward the throat in a blue upper-body illustration. The labeled artwork suits acid-reflux education, GERD explainers and digestive-health posts. Download it free with a commercial license at teamitcenter.com.",
    ["acid reflux", "esophagus anatomy", "acid reflux illustration", "stomach acid reflux", "gerd illustration", "digestive system", "human anatomy", "esophagus diagram", "medical illustration", "reflux poster", "gastroesophageal reflux", "stomach and esophagus", "digestive anatomy", "medical poster", "gastroenterology", "anatomy illustration", "heartburn illustration", "internal organs", "biology poster", "medical infographic", "healthcare education", "digestive health", "human torso anatomy", "medical artwork", "science poster", "reflux diagram", "anatomy education", "gastrointestinal system", "educational anatomy", "medical presentation"],
    "Medical & Anatomy",
    "Acid Reflux Rising Through Esophagus | Free Download",
    "An orange pathway shows reflux rising from the stomach through the esophagus toward the throat. It is a clear visual for GERD and digestive-health education. Visit teamitcenter.com to download this design with a commercial license.",
  ),
  d(
    "digital-anatomy-human-torso-highlighted-stomach-display",
    "Digital Anatomy Human Torso Highlighted Stomach Display",
    "A screen-style anatomical display shows a blue torso and ribcage with a red highlighted stomach above the caption Digital Anatomy: Human Torso. The presentation-ready design suits medical technology, anatomy lessons and health slides. Download it free with a commercial license at teamitcenter.com.",
    ["digital anatomy", "human torso display", "highlighted stomach", "anatomical model", "stomach anatomy", "medical display", "digital medical illustration", "human torso anatomy", "stomach illustration", "anatomy poster", "medical technology", "digestive system", "internal organs", "anatomy education", "healthcare presentation", "medical infographic", "x ray torso", "stomach diagram", "biology poster", "medical artwork", "human anatomy art", "digital anatomy poster", "gastroenterology", "digestive anatomy", "science illustration", "educational anatomy", "medical screen", "torso anatomy", "internal anatomy", "healthcare poster"],
    "Medical & Anatomy",
    "Digital Anatomy Torso Stomach Display | Free Download",
    "A red stomach glows inside a blue torso on this screen-style digital anatomy display. It is presentation-ready for medical technology and anatomy lessons. Visit teamitcenter.com to download this design with a commercial license.",
  ),
  d(
    "human-torso-educational-model-highlighted-stomach-art",
    "Human Torso Educational Model Highlighted Stomach Art",
    "A full blue anatomical torso labels the highlighted stomach and identifies the image as an educational model. The portrait composition works for classroom anatomy, digestive-system posters and health presentations. Download it free with a commercial license at teamitcenter.com.",
    ["human torso educational model", "highlighted stomach", "stomach anatomy", "anatomical torso", "medical model", "human anatomy poster", "digestive system", "stomach illustration", "anatomy education", "medical illustration", "educational anatomy", "internal organs", "human torso diagram", "gastroenterology", "biology poster", "medical infographic", "digestive anatomy", "stomach diagram", "science poster", "healthcare education", "anatomy model art", "human body systems", "medical artwork", "torso x ray", "digestive organs", "educational poster", "human anatomy illustration", "medical presentation", "internal anatomy", "stomach health"],
    "Medical & Anatomy",
    "Human Torso Educational Stomach Model | Free Download",
    "This full educational torso model highlights the stomach in red with clear supporting labels. Use it for classroom anatomy and digestive-system posters. Visit teamitcenter.com to download this design with a commercial license.",
  ),
  d(
    "blue-binary-code-streaming-technology-background",
    "Blue Binary Code Streaming Technology Background",
    "Sharp vertical columns of blue binary digits fade into soft circular bokeh on the right side of a dark background. The layout leaves copy space for coding, data-science and technology designs. Download it free with a commercial license at teamitcenter.com.",
    ["binary code", "blue binary background", "digital code streaming", "binary data", "computer code background", "technology background", "binary numbers", "digital data stream", "futuristic coding", "blue technology art", "data stream", "binary code wallpaper", "programming background", "digital information", "computer data", "cyber background", "glowing binary code", "data visualization", "technology design", "abstract digital art", "binary background", "coding technology", "data science background", "digital transformation", "binary digits", "tech presentation background", "computer science", "glowing data", "futuristic technology", "digital code art"],
    "Cybersecurity & Technology",
    "Blue Binary Code Streaming Background | Free Download",
    "Vertical binary columns fade into blue bokeh, leaving useful copy space on the right. It suits coding, data-science and digital-technology designs. Visit teamitcenter.com to download this design with a commercial license.",
  ),
  d(
    "blue-circuit-board-microchip-technology-background",
    "Blue Circuit Board Microchip Technology Background",
    "An angled close-up of a glowing blue circuit board shows dense traces, connection points and a central microchip. The detailed background suits electronics, computer-hardware and engineering content. Download it free with a commercial license at teamitcenter.com.",
    ["circuit board", "blue circuit board", "microchip technology", "printed circuit board", "pcb background", "electronics technology", "computer chip", "circuit traces", "technology background", "digital electronics", "microprocessor", "circuit board art", "electronic circuit", "futuristic technology", "computer hardware", "chip technology", "glowing circuit", "technology wallpaper", "digital circuit", "electronics background", "semiconductor technology", "circuit design", "tech presentation background", "motherboard art", "computer engineering", "digital technology", "electronic components", "blue technology art", "circuit board illustration", "futuristic electronics"],
    "Cybersecurity & Technology",
    "Blue Circuit Board Microchip Background | Free Download",
    "Dense glowing traces surround a central microchip in this detailed blue PCB close-up. It is ideal for electronics, hardware and engineering designs. Visit teamitcenter.com to download this design with a commercial license.",
  ),
  d(
    "minimalist-merry-christmas-hanging-ornaments-poster",
    "Minimalist Merry Christmas Hanging Ornaments Poster",
    "Three watercolor ornaments in burgundy, gold and sage green hang from soft pine branches above burgundy script on a warm cream background. The calm minimalist layout suits elegant greeting cards, home prints and gentle holiday social posts. Download it free with a commercial license at teamitcenter.com.",
    ["minimalist merry christmas", "hanging christmas ornaments", "watercolor christmas poster", "burgundy gold ornaments", "sage green ornament", "cream christmas background", "pine branch christmas", "elegant christmas greeting", "minimal christmas card", "christmas baubles poster", "burgundy script christmas", "scandinavian christmas style", "simple christmas poster", "christmas ornament trio", "finial ornament christmas", "teardrop ornament", "gold bauble christmas", "soft christmas design", "christmas greeting poster", "holiday minimalist art", "christmas print poster", "merry christmas watercolor", "pine needles christmas", "neutral christmas poster", "christmas home decor print", "elegant holiday greeting", "christmas card design", "modern christmas poster", "christmas wall art", "calm christmas design"],
    "Christmas",
    "Minimalist Merry Christmas Hanging Ornaments | Free Download",
    "Burgundy, gold and sage ornaments hang from watercolor pine above elegant burgundy script. The soft cream layout is perfect for minimalist Christmas cards, prints and calm holiday posts. Visit teamitcenter.com to download this design with a commercial license.",
  ),
  d(
    "luxury-gold-pearl-merry-christmas-greeting-poster",
    "Luxury Gold Pearl Merry Christmas Greeting Poster",
    "Gold pine branches, pearl garlands and pearl-lattice baubles frame gold script and the words Wishing You a Joyful Season on a cream background. The luxurious styling suits premium greeting cards, boutique holiday posts and elegant seasonal branding. Download it free with a commercial license at teamitcenter.com.",
    ["luxury merry christmas", "gold pearl christmas", "pearl bauble christmas", "gold christmas greeting", "luxury christmas poster", "cream gold christmas", "pearl garland christmas", "gold pine branches", "elegant christmas card", "premium holiday greeting", "gold script christmas", "wishing you a joyful season", "pearl lattice ornament", "gold baubles poster", "christmas luxury design", "boutique christmas poster", "gold eucalyptus christmas", "festive gold greeting", "christmas greeting poster", "holiday luxury card", "gold christmas ornaments", "pearl christmas decor", "elegant holiday poster", "christmas branding design", "gold foil christmas", "christmas card luxury", "joyful season greeting", "christmas print poster", "opulent christmas design", "gold holiday poster"],
    "Christmas",
    "Luxury Gold Pearl Merry Christmas Greeting | Free Download",
    "Pearl garlands and gold baubles frame elegant gold script in this luxurious cream greeting. Use it for premium Christmas cards, boutique posts and refined holiday branding. Visit teamitcenter.com to download this design with a commercial license.",
  ),
  d(
    "nordic-potted-christmas-tree-merry-christmas-poster",
    "Nordic Potted Christmas Tree Merry Christmas Poster",
    "A potted Nordic pine decorated with wooden beads, stars, birds and warm lights stands beneath dark green serif lettering on textured cream paper. Kraft-wrapped gifts at the base make it ideal for Scandinavian cards, cozy prints and natural holiday branding. Download it free with a commercial license at teamitcenter.com.",
    ["nordic christmas tree", "potted christmas tree", "scandinavian christmas poster", "merry christmas nordic", "wooden bead garland", "christmas tree in pot", "kraft gift christmas", "natural christmas poster", "cozy christmas greeting", "watercolor christmas tree", "star topper christmas", "bird ornament christmas", "snowflake ornament tree", "cream christmas poster", "dark green christmas text", "rustic christmas tree", "christmas tree illustration", "scandi christmas card", "hygge christmas poster", "christmas gifts under tree", "pine tree christmas art", "minimal nordic christmas", "christmas greeting poster", "holiday tree poster", "christmas print design", "natural holiday greeting", "christmas tree watercolor", "festive potted pine", "christmas card nordic", "warm christmas lights"],
    "Christmas",
    "Nordic Potted Christmas Tree Greeting | Free Download",
    "A potted pine with wooden beads, stars and tiny birds brings Scandinavian calm to this cream greeting. Kraft gifts at the base complete the cozy natural look. Visit teamitcenter.com to download this design with a commercial license.",
  ),
  d(
    "emerald-green-gold-merry-christmas-luxury-poster",
    "Emerald Green Gold Merry Christmas Luxury Poster",
    "Gold baubles hang from pine branches over a deep emerald background with a fine gold frame and large gold script at the center. The rich contrast suits luxury greeting cards, premium holiday campaigns and elegant Christmas prints. Download it free with a commercial license at teamitcenter.com.",
    ["emerald christmas poster", "green gold christmas", "luxury merry christmas", "gold baubles green", "emerald green christmas", "gold frame christmas", "deep green christmas", "gold script christmas", "pine branches gold", "filigree bauble christmas", "elegant christmas greeting", "premium christmas poster", "dark green holiday", "gold ornaments poster", "christmas luxury card", "festive emerald design", "christmas greeting poster", "gold christmas lettering", "holiday luxury poster", "christmas print design", "ornate gold bauble", "christmas star accents", "green christmas background", "christmas card elegant", "luxury holiday greeting", "christmas wall poster", "gold pine christmas", "merry christmas emerald", "christmas decor poster", "rich christmas design"],
    "Christmas",
    "Emerald Green Gold Merry Christmas Luxury | Free Download",
    "Gold baubles and pine branches glow against deep emerald in this framed luxury greeting. It is made for premium Christmas cards, campaigns and elegant holiday prints. Visit teamitcenter.com to download this design with a commercial license.",
  ),
  d(
    "christmas-sale-snow-globe-village-offer-poster",
    "Christmas Sale Snow Globe Village Offer Poster",
    "A snow globe containing a snowy village and lit Christmas tree sits on an ornate gold base against a deep red sparkling background. Gold lettering announces Christmas Sale and a special holiday offer, making it ideal for retail promotions and seasonal shop campaigns. Download it free with a commercial license at teamitcenter.com.",
    ["christmas sale poster", "snow globe christmas", "christmas sale offer", "special holiday offer", "snow globe village", "christmas promotion poster", "red gold christmas sale", "holiday sale poster", "christmas retail poster", "snowy village globe", "christmas tree snow globe", "gold christmas sale", "christmas shop promotion", "festive sale poster", "christmas discount poster", "holiday offer poster", "christmas marketing poster", "xmas sale poster", "christmas sale design", "ornate snow globe", "christmas village poster", "seasonal sale poster", "christmas advertisement", "holiday shopping poster", "christmas sale banner", "gold lettering sale", "christmas store poster", "winter sale poster", "christmas promo design", "merry christmas sale"],
    "Sale Posters",
    "Christmas Sale Snow Globe Village Offer | Free Download",
    "A village snow globe on an ornate gold base announces a special holiday offer in sparkling red and gold. Use it for Christmas retail promotions, shop posts and seasonal sale campaigns. Visit teamitcenter.com to download this design with a commercial license.",
  ),
  d(
    "merry-christmas-snowy-forest-tree-gifts-poster",
    "Merry Christmas Snowy Forest Tree Gifts Poster",
    "A tall decorated Christmas tree with red and gold ornaments stands in a snowy forest at dusk, surrounded by wrapped gifts and glowing lanterns. Ornate gold lettering and warmest wishes make it perfect for festive cards, posters and holiday social posts. Download it free with a commercial license at teamitcenter.com.",
    ["merry christmas tree poster", "snowy forest christmas", "christmas tree gifts", "night christmas poster", "decorated christmas tree", "red gold ornaments tree", "christmas lanterns snow", "warmest wishes christmas", "christmas forest scene", "snowy christmas night", "christmas gifts snow", "gold lettering christmas", "christmas greeting poster", "winter forest christmas", "christmas tree star topper", "pinecone ornaments christmas", "christmas dusk poster", "festive tree poster", "christmas card design", "holiday forest greeting", "christmas snow scene", "ornate christmas text", "christmas poster design", "snow covered pines", "christmas lights tree", "holiday greeting poster", "christmas print poster", "magical christmas tree", "christmas village lights", "winter holiday poster"],
    "Christmas",
    "Merry Christmas Snowy Forest Tree and Gifts | Free Download",
    "A glowing decorated tree, red gift boxes and lanterns light up a snowy forest at dusk. Ornate gold wishes make this scene perfect for festive cards and holiday posts. Visit teamitcenter.com to download this design with a commercial license.",
  ),
  d(
    "burgundy-velvet-merry-christmas-gift-boxes-poster",
    "Burgundy Velvet Merry Christmas Gift Boxes Poster",
    "Burgundy velvet gift boxes with champagne satin bows frame gold Merry Christmas lettering on a deep red backdrop with pine, baubles and pinecones. The rich presentation suits luxury greetings, gift-shop promotions and elegant holiday campaigns. Download it free with a commercial license at teamitcenter.com.",
    ["burgundy christmas poster", "velvet gift boxes", "merry christmas gifts", "champagne bow christmas", "luxury christmas gifts", "deep red christmas", "gold lettering christmas", "christmas gift poster", "velvet christmas design", "elegant christmas greeting", "christmas presents poster", "gold baubles pinecones", "christmas luxury poster", "gift shop christmas", "holiday gift poster", "burgundy gold christmas", "christmas greeting poster", "satin ribbon gifts", "festive gift boxes", "christmas print poster", "premium holiday poster", "christmas decor gifts", "red velvet christmas", "christmas card luxury", "holiday presents design", "christmas branding poster", "ornate christmas greeting", "christmas gift boxes art", "elegant holiday poster", "merry christmas velvet"],
    "Christmas",
    "Burgundy Velvet Merry Christmas Gift Boxes | Free Download",
    "Velvet burgundy gifts with champagne bows frame glowing gold lettering on deep red. It suits luxury greetings, gift-shop promotions and elegant holiday campaigns. Visit teamitcenter.com to download this design with a commercial license.",
  ),
  d(
    "watercolor-christmas-wreath-red-ribbon-greeting",
    "Watercolor Christmas Wreath Red Ribbon Greeting",
    "A full watercolor wreath of holly, eucalyptus, red berries, pinecones and red ribbon bows circles red Merry Christmas script on cream paper. The classic botanical design suits traditional greeting cards, invitations and elegant holiday prints. Download it free with a commercial license at teamitcenter.com.",
    ["christmas wreath poster", "watercolor christmas wreath", "red ribbon wreath", "holly berry wreath", "merry christmas wreath", "botanical christmas greeting", "eucalyptus christmas wreath", "pinecone wreath christmas", "red bow christmas", "classic christmas card", "christmas wreath greeting", "holly leaves christmas", "red berries christmas", "watercolor holiday poster", "christmas invitation design", "elegant wreath poster", "christmas greeting poster", "festive wreath art", "christmas print poster", "traditional christmas card", "pine wreath christmas", "gold bauble wreath", "christmas botanical art", "holiday wreath greeting", "christmas card design", "cream christmas poster", "wreath christmas decor", "merry christmas script", "christmas floral wreath", "seasonal greeting poster"],
    "Christmas",
    "Watercolor Christmas Wreath Red Ribbon | Free Download",
    "Holly, berries, pinecones and red bows form a classic watercolor wreath around red script. It is perfect for traditional Christmas cards, invitations and elegant prints. Visit teamitcenter.com to download this design with a commercial license.",
  ),
  d(
    "black-gold-merry-christmas-hanging-baubles-poster",
    "Black Gold Merry Christmas Hanging Baubles Poster",
    "Faceted, striped and glittering gold baubles hang around bold 3D gold Merry Christmas lettering on a dramatic black background with a soft spotlight. The glamorous contrast suits luxury cards, party posters and premium holiday social posts. Download it free with a commercial license at teamitcenter.com.",
    ["black gold christmas", "gold baubles black", "merry christmas gold 3d", "luxury christmas poster", "hanging gold ornaments", "black christmas background", "glamorous christmas poster", "gold christmas lettering", "faceted bauble christmas", "striped gold ornament", "glitter bauble christmas", "christmas party poster", "premium holiday greeting", "gold pine christmas", "christmas greeting poster", "elegant black christmas", "christmas print poster", "gold star ornament", "festive gold poster", "christmas card luxury", "holiday glamour poster", "christmas decor poster", "dramatic christmas design", "gold christmas ornaments", "merry christmas black", "christmas social post", "luxury holiday poster", "christmas wall art", "gold spotlight christmas", "ornate christmas greeting"],
    "Christmas",
    "Black Gold Merry Christmas Hanging Baubles | Free Download",
    "Glamorous gold baubles surround bold 3D lettering on dramatic black with a soft spotlight. Use it for luxury Christmas cards, party posters and premium holiday posts. Visit teamitcenter.com to download this design with a commercial license.",
  ),
  d(
    "snowy-christmas-village-merry-christmas-watercolor",
    "Snowy Christmas Village Merry Christmas Watercolor",
    "A watercolor snowy village with half-timbered houses, a church, lamplit lanes and villagers surrounds red and gold Merry Christmas script, with a lit tree and gifts below. The storybook scene suits festive cards, community posters and cozy holiday prints. Download it free with a commercial license at teamitcenter.com.",
    ["snowy christmas village", "christmas village watercolor", "merry christmas village", "half timbered houses christmas", "christmas church village", "storybook christmas poster", "winter village christmas", "christmas tree village", "snowy lanes christmas", "christmas greeting poster", "village christmas card", "festive village poster", "christmas market village", "cozy christmas scene", "christmas print poster", "holiday village art", "red gold christmas script", "christmas gifts village", "snowy rooftops christmas", "christmas community poster", "winter wonderland village", "christmas illustration poster", "holly christmas village", "christmas night village", "traditional christmas scene", "christmas card design", "festive holiday poster", "christmas storybook art", "snowy town christmas", "merry christmas watercolor"],
    "Christmas",
    "Snowy Christmas Village Watercolor Greeting | Free Download",
    "Lamplit lanes, a church and half-timbered houses fill this storybook snowy village around red and gold script. It suits festive cards, community posters and cozy prints. Visit teamitcenter.com to download this design with a commercial license.",
  ),
  d(
    "white-poinsettia-merry-christmas-floral-greeting",
    "White Poinsettia Merry Christmas Floral Greeting",
    "White poinsettias and hellebore flowers with holly, berries and pine frame red and gold Merry Christmas script above a joyful holiday season wish. The soft watercolor floral design suits elegant cards, invitations and refined seasonal branding. Download it free with a commercial license at teamitcenter.com.",
    ["white poinsettia christmas", "merry christmas floral", "poinsettia greeting poster", "hellebore christmas flowers", "christmas floral poster", "red gold christmas script", "watercolor poinsettia", "holly berries christmas", "elegant christmas flowers", "christmas greeting poster", "joyful holiday season", "christmas invitation design", "floral christmas card", "pinecone christmas flowers", "christmas print poster", "botanical christmas poster", "white christmas flowers", "festive floral greeting", "christmas card elegant", "holiday floral poster", "eucalyptus christmas flowers", "gold bauble flowers", "christmas branding design", "seasonal floral poster", "merry christmas poinsettia", "christmas watercolor art", "elegant holiday greeting", "christmas decor poster", "floral holiday card", "christmas flower arrangement"],
    "Christmas",
    "White Poinsettia Merry Christmas Floral | Free Download",
    "White poinsettias, hellebore and holly frame red and gold script in this soft watercolor greeting. It is ideal for elegant Christmas cards, invitations and refined branding. Visit teamitcenter.com to download this design with a commercial license.",
  ),
  d(
    "champagne-glass-baubles-merry-christmas-poster",
    "Champagne Glass Baubles Merry Christmas Poster",
    "Champagne and pearl glass baubles hang from pine branches inside a fine gold frame above gold Merry Christmas script on cream. The delicate styling suits elegant greeting cards, wedding-season holiday notes and premium Christmas prints. Download it free with a commercial license at teamitcenter.com.",
    ["champagne christmas baubles", "glass baubles christmas", "merry christmas gold frame", "pearl christmas ornaments", "cream gold christmas", "elegant christmas poster", "pine branches baubles", "gold script christmas", "christmas greeting poster", "delicate christmas design", "ornate glass ornament", "christmas finial bauble", "premium christmas card", "gold frame christmas", "christmas print poster", "festive champagne poster", "christmas decor elegant", "holiday greeting poster", "christmas card design", "gold star christmas", "christmas luxury poster", "soft gold christmas", "christmas ornament poster", "elegant holiday poster", "christmas wall art", "merry christmas champagne", "christmas branding poster", "refined christmas greeting", "christmas baubles art", "gold christmas poster"],
    "Christmas",
    "Champagne Glass Baubles Merry Christmas | Free Download",
    "Delicate champagne glass baubles hang inside a fine gold frame above gold script on cream. It suits elegant Christmas cards, premium prints and refined holiday notes. Visit teamitcenter.com to download this design with a commercial license.",
  ),
  d(
    "red-damask-merry-christmas-garland-frame-poster",
    "Red Damask Merry Christmas Garland Frame Poster",
    "Pine garlands with gold bows, ribbons, baubles and snowflakes frame vintage white and gold Merry Christmas lettering on a deep red damask background. The opulent border suits grand greeting posters, festive invitations and luxury holiday campaigns. Download it free with a commercial license at teamitcenter.com.",
    ["red damask christmas", "merry christmas garland", "christmas garland frame", "gold bow christmas", "vintage christmas lettering", "deep red christmas poster", "pine garland christmas", "gold snowflake ornaments", "christmas frame poster", "luxury christmas greeting", "ornate christmas poster", "christmas greeting poster", "festive garland design", "gold ribbon christmas", "christmas baubles garland", "christmas print poster", "grand christmas poster", "holiday invitation design", "christmas decor poster", "white gold christmas text", "christmas card vintage", "elegant red christmas", "christmas pinecones garland", "festive frame poster", "merry christmas damask", "christmas luxury design", "holiday poster design", "christmas ornament frame", "traditional christmas poster", "opulent christmas greeting"],
    "Christmas",
    "Red Damask Merry Christmas Garland Frame | Free Download",
    "Gold bows, ribbons and snowflake ornaments frame vintage lettering on deep red damask. It is made for grand Christmas posters, invitations and luxury holiday campaigns. Visit teamitcenter.com to download this design with a commercial license.",
  ),
  d(
    "botanical-holly-corner-frame-merry-christmas-poster",
    "Botanical Holly Corner Frame Merry Christmas Poster",
    "A watercolor botanical arrangement of holly, pine, berries and pinecones sweeps down the left side with red ribbon bows, balanced by a smaller corner cluster at bottom right. Burgundy script sits in open cream space, ideal for elegant cards and invitations. Download it free with a commercial license at teamitcenter.com.",
    ["botanical christmas frame", "holly corner christmas", "merry christmas botanical", "watercolor holly poster", "red ribbon holly", "pinecone botanical christmas", "christmas corner frame", "elegant christmas card", "burgundy script christmas", "holly berries poster", "christmas invitation frame", "botanical greeting poster", "pine branches watercolor", "christmas greeting poster", "festive botanical art", "christmas print poster", "red bow holly christmas", "eucalyptus christmas frame", "christmas card design", "natural christmas poster", "holiday botanical greeting", "christmas decor poster", "cream christmas background", "asymmetric christmas frame", "christmas floral frame", "merry christmas watercolor", "elegant holiday poster", "christmas wreath corner", "seasonal botanical poster", "christmas art print"],
    "Christmas",
    "Botanical Holly Corner Frame Merry Christmas | Free Download",
    "Holly, pinecones and red bows sweep down one side in this asymmetric watercolor corner frame. Burgundy script rests in open cream space for elegant cards and invitations. Visit teamitcenter.com to download this design with a commercial license.",
  ),
  d(
    "botanical-oval-wreath-frame-merry-christmas-poster",
    "Botanical Oval Wreath Frame Merry Christmas Poster",
    "A near-full oval watercolor frame of holly, pine, berries and pinecones with three red bows surrounds burgundy Merry Christmas script with an infinity flourish. The balanced botanical border suits classic greeting cards, invitations and elegant holiday prints. Download it free with a commercial license at teamitcenter.com.",
    ["botanical oval frame", "christmas wreath frame", "merry christmas botanical", "holly pinecone wreath", "watercolor christmas frame", "red bow wreath christmas", "oval christmas frame", "burgundy christmas script", "christmas greeting poster", "botanical holiday poster", "holly berries wreath", "pine branches christmas", "christmas invitation design", "elegant wreath poster", "christmas print poster", "festive botanical frame", "christmas card design", "infinity flourish christmas", "natural christmas greeting", "christmas decor wreath", "cream christmas poster", "eucalyptus wreath christmas", "christmas floral frame", "traditional christmas card", "holiday wreath poster", "merry christmas watercolor", "christmas art print", "seasonal greeting poster", "botanical christmas art", "elegant holiday frame"],
    "Christmas",
    "Botanical Oval Wreath Frame Merry Christmas | Free Download",
    "An oval holly and pinecone frame with three red bows surrounds burgundy script and an infinity flourish. It suits classic Christmas cards, invitations and elegant prints. Visit teamitcenter.com to download this design with a commercial license.",
  ),
  d(
    "winter-log-cabin-snowy-forest-merry-christmas-poster",
    "Winter Log Cabin Snowy Forest Merry Christmas Poster",
    "A cozy log cabin with a smoking chimney, glowing windows and a door wreath sits in deep snow among pine trees and snowy mountains. White script floats in the winter sky, making it perfect for cabin cards, winter prints and peaceful holiday posts. Download it free with a commercial license at teamitcenter.com.",
    ["winter cabin christmas", "log cabin snow christmas", "merry christmas cabin", "snowy forest cabin", "christmas cabin poster", "mountain christmas scene", "cozy cabin christmas", "snowy pine forest", "christmas greeting poster", "winter wonderland poster", "cabin wreath christmas", "smoking chimney cabin", "christmas print poster", "peaceful christmas scene", "snowy mountains christmas", "christmas card cabin", "holiday cabin poster", "winter holiday greeting", "christmas snow scene", "log cabin winter art", "festive cabin poster", "christmas nature poster", "snow covered cabin", "christmas wall art", "cozy winter christmas", "christmas landscape poster", "merry christmas snow", "holiday forest poster", "christmas cabin lights", "winter christmas illustration"],
    "Christmas",
    "Winter Log Cabin Snowy Forest Merry Christmas | Free Download",
    "A glowing log cabin with a smoking chimney rests in deep snow beneath snowy mountains. White script in the winter sky makes it perfect for peaceful Christmas cards and prints. Visit teamitcenter.com to download this design with a commercial license.",
  ),
  d(
    "scandinavian-christmas-arch-bells-stars-greeting",
    "Scandinavian Christmas Arch Bells Stars Greeting",
    "A Scandinavian watercolor arch of pine, eucalyptus and holly berries holds hanging gold bells, stars and baubles with tiny red bows above two-tone Merry Christmas lettering. A matching garland below completes this light, elegant greeting for cards and prints. Download it free with a commercial license at teamitcenter.com.",
    ["scandinavian christmas greeting", "christmas arch poster", "gold bells christmas", "christmas star ornaments", "merry christmas scandinavian", "watercolor christmas arch", "eucalyptus christmas garland", "holly berries christmas", "two tone christmas text", "gold red christmas", "christmas greeting poster", "scandi christmas card", "hanging bells christmas", "christmas baubles arch", "elegant christmas poster", "christmas print poster", "festive arch design", "christmas invitation poster", "light christmas greeting", "nordic christmas poster", "christmas decor arch", "holiday greeting poster", "christmas card design", "gold star christmas", "christmas garland poster", "merry christmas bells", "seasonal scandinavian art", "christmas floral arch", "elegant holiday poster", "christmas watercolor greeting"],
    "Christmas",
    "Scandinavian Christmas Arch Bells and Stars | Free Download",
    "Gold bells, stars and baubles hang from a Scandinavian pine and eucalyptus arch above two-tone lettering. The light watercolor style suits elegant cards and holiday prints. Visit teamitcenter.com to download this design with a commercial license.",
  ),
  d(
    "santa-claus-snowman-merry-christmas-village-poster",
    "Santa Claus Snowman Merry Christmas Village Poster",
    "Santa Claus waves beside a smiling snowman in a top hat and striped scarf, with a decorated tree, gift boxes and snowy village houses under a crescent moon. The joyful 3D-style scene suits family cards, kids holiday posts and festive posters. Download it free with a commercial license at teamitcenter.com.",
    ["santa claus snowman", "merry christmas santa", "snowman christmas poster", "santa village christmas", "christmas family poster", "cute snowman christmas", "santa waving christmas", "christmas tree gifts", "snowy village santa", "christmas greeting poster", "kids christmas poster", "festive santa poster", "christmas print poster", "snowman top hat", "christmas night village", "holiday family greeting", "christmas card design", "santa claus poster", "christmas gifts snow", "crescent moon christmas", "joyful christmas poster", "christmas illustration", "merry christmas 3d text", "christmas decor poster", "winter santa scene", "christmas social post", "family holiday poster", "snowman scarf christmas", "christmas village houses", "festive holiday poster"],
    "Christmas",
    "Santa Claus and Snowman Merry Christmas Village | Free Download",
    "Santa waves beside a smiling snowman with a decorated tree, gifts and snowy village houses. The joyful scene is perfect for family Christmas cards and festive holiday posts. Visit teamitcenter.com to download this design with a commercial license.",
  ),
  d(
    "happy-new-year-2027-gold-fireworks-black-poster",
    "Happy New Year 2027 Gold Fireworks Black Poster",
    "Giant gold 3D 2027 numerals shine against a black background with golden fireworks, hanging baubles and a prosperous New Year wish. The glamorous design suits New Year cards, party posters and premium social media greetings. Download it free with a commercial license at teamitcenter.com.",
    ["happy new year 2027", "new year 2027 poster", "gold 2027 numerals", "black gold new year", "new year fireworks poster", "2027 celebration poster", "gold fireworks new year", "prosperous new year wish", "new year greeting poster", "luxury new year poster", "2027 party poster", "gold baubles new year", "new year card design", "festive 2027 poster", "new year social post", "elegant new year greeting", "2027 gold lettering", "new year print poster", "holiday new year poster", "new year celebration art", "gold sparkle new year", "2027 countdown poster", "new year decor poster", "glamorous new year", "new year wishes poster", "2027 fireworks design", "black new year background", "new year branding poster", "joyful new year 2027", "premium new year greeting"],
    "New Year 2027",
    "Happy New Year 2027 Gold Fireworks Black | Free Download",
    "Giant gold 2027 numerals, fireworks and hanging baubles shine on black with a prosperous wish. Use it for New Year cards, party posters and premium social greetings. Visit teamitcenter.com to download this design with a commercial license.",
  ),
  d(
    "minimalist-gold-merry-christmas-pine-baubles-poster",
    "Minimalist Gold Merry Christmas Pine Baubles Poster",
    "Three matte gold baubles hang from pine branches in the top corners above gold serif MERRY CHRISTMAS lettering on a clean cream background. The spacious minimalist design suits modern greeting cards, corporate holiday notes and calm Christmas prints. Download it free with a commercial license at teamitcenter.com.",
    ["minimalist merry christmas", "gold serif christmas", "matte gold baubles", "pine branches christmas", "cream christmas poster", "modern christmas greeting", "minimal christmas card", "gold christmas lettering", "christmas baubles poster", "simple christmas poster", "corporate christmas greeting", "elegant minimalist christmas", "christmas greeting poster", "clean christmas design", "gold ornaments pine", "christmas print poster", "neutral christmas poster", "christmas card modern", "holiday minimalist poster", "christmas wall art", "gold stars christmas", "festive minimal design", "christmas branding poster", "merry christmas caps", "christmas decor minimal", "elegant holiday greeting", "christmas social post", "calm christmas poster", "gold christmas poster", "modern holiday card"],
    "Christmas",
    "Minimalist Gold Merry Christmas Pine Baubles | Free Download",
    "Three matte gold baubles and pine corners frame gold serif lettering on clean cream. The spacious minimalist layout suits modern cards, corporate notes and calm prints. Visit teamitcenter.com to download this design with a commercial license.",
  ),
  d(
    "christmas-pine-garland-candy-canes-red-background",
    "Christmas Pine Garland Candy Canes Red Background",
    "A lush pine garland with red and gold baubles, candy canes and holly berries frames the top of a bold red background with wide copy space below. It suits Christmas sale banners, greeting headers and festive social posts. Download it free with a commercial license at teamitcenter.com.",
    ["christmas red background", "pine garland christmas", "candy cane christmas", "red gold baubles", "christmas banner background", "christmas copy space", "festive red background", "christmas top border", "holly berries christmas", "christmas sale background", "merry christmas background", "christmas header design", "red christmas poster", "christmas garland border", "gold christmas ornaments", "christmas greeting background", "holiday red background", "christmas social post", "christmas marketing background", "pine branches baubles", "christmas frame top", "festive banner design", "christmas wallpaper red", "christmas promotion background", "red holiday background", "christmas decoration border", "christmas event background", "christmas design background", "christmas offer background", "christmas backdrop"],
    "Christmas",
    "Christmas Pine Garland Candy Canes Red Background | Free Download",
    "Pine branches, candy canes and red-gold baubles crown this bold red Christmas background with generous copy space. Perfect for sale banners, greeting headers and festive posts. Visit teamitcenter.com to download this design with a commercial license.",
  ),
  d(
    "christmas-pine-garland-fairy-lights-white-background",
    "Christmas Pine Garland Fairy Lights White Background",
    "Fresh green pine branches strung with warm glowing fairy lights hang across the top of a clean white background. The bright, airy layout suits minimalist Christmas cards, invitations and elegant holiday headers. Download it free with a commercial license at teamitcenter.com.",
    ["christmas white background", "pine garland lights", "fairy lights christmas", "christmas top border", "white christmas background", "pine branches lights", "minimalist christmas background", "christmas copy space white", "christmas garland border", "warm lights pine", "christmas card background", "elegant christmas background", "christmas invitation background", "green pine christmas", "christmas header white", "festive white background", "christmas lights border", "holiday white background", "christmas greeting background", "simple christmas background", "christmas banner white", "pine needle garland", "christmas social background", "bright christmas background", "christmas frame top", "christmas design white", "glowing fairy lights", "christmas poster background", "clean christmas design", "christmas backdrop white"],
    "Christmas",
    "Christmas Pine Garland Fairy Lights White Background | Free Download",
    "Glowing fairy lights woven through fresh pine branches top this clean white Christmas background. Ideal for minimalist cards, invitations and elegant holiday headers. Visit teamitcenter.com to download this design with a commercial license.",
  ),
  d(
    "golden-christmas-fairy-lights-curtain-bokeh-background",
    "Golden Christmas Fairy Lights Curtain Bokeh Background",
    "Cascading strands of warm golden fairy lights glow against a deep blue night, dissolving into soft bokeh below. This magical backdrop suits Christmas greetings, festive invitations and holiday celebration graphics. Download it free with a commercial license at teamitcenter.com.",
    ["christmas lights background", "golden fairy lights", "christmas bokeh background", "fairy light curtain", "christmas night lights", "golden bokeh christmas", "festive lights background", "christmas glow background", "holiday lights bokeh", "christmas celebration background", "warm golden lights", "christmas sparkle background", "christmas greeting background", "magical christmas lights", "christmas party background", "gold christmas bokeh", "christmas invitation background", "twinkling lights christmas", "christmas banner background", "festive night background", "christmas wallpaper lights", "glowing christmas background", "christmas event backdrop", "holiday sparkle background", "christmas light strands", "christmas design background", "golden christmas glow", "christmas social background", "christmas poster background", "christmas lights curtain"],
    "Christmas",
    "Golden Christmas Fairy Lights Curtain Bokeh | Free Download",
    "Waterfalls of warm golden fairy lights melt into dreamy bokeh in this magical Christmas night backdrop. Use it for greetings, invitations and festive celebration graphics. Visit teamitcenter.com to download this design with a commercial license.",
  ),
  d(
    "snowflake-bauble-silver-star-navy-christmas-background",
    "Snowflake Bauble Silver Star Navy Christmas Background",
    "A glossy red snowflake bauble and a glittering silver star hang from snowy pine branches with pinecones and holly berries, leaving deep navy bokeh copy space on the left. It suits premium Christmas greetings, banners and holiday campaigns. Download it free with a commercial license at teamitcenter.com.",
    ["christmas navy background", "red snowflake bauble", "silver star ornament", "christmas copy space", "snowy pine christmas", "christmas bokeh background", "pinecones berries christmas", "premium christmas background", "christmas greeting background", "navy christmas poster", "christmas banner background", "red bauble christmas", "christmas tree close up", "festive navy background", "christmas marketing background", "elegant christmas background", "christmas social post", "snowflake ornament red", "christmas header design", "holiday navy background", "christmas sale background", "christmas design background", "glitter star christmas", "christmas wallpaper navy", "christmas invitation background", "christmas promotion design", "winter christmas background", "christmas backdrop", "merry christmas background", "christmas poster design"],
    "Christmas",
    "Snowflake Bauble Silver Star Navy Christmas Background | Free Download",
    "A red snowflake bauble and silver star shine on snowy pine against deep navy bokeh with copy space for your message. Perfect for premium greetings, banners and holiday campaigns. Visit teamitcenter.com to download this design with a commercial license.",
  ),
  d(
    "snowflake-bauble-filigree-star-christmas-background",
    "Snowflake Bauble Filigree Star Christmas Background",
    "A ribbon-hung red snowflake bauble and an ornate silver filigree star decorate snow-dusted pine branches with pinecones and berries over a navy bokeh backdrop. The rich close-up suits elegant Christmas cards, banners and seasonal branding. Download it free with a commercial license at teamitcenter.com.",
    ["christmas background navy", "filigree star ornament", "red snowflake bauble", "christmas close up background", "snowy pine branches", "christmas bokeh navy", "elegant christmas background", "christmas card background", "pinecones christmas", "holly berries christmas", "christmas copy space", "premium christmas design", "christmas banner background", "silver star christmas", "christmas greeting background", "festive navy background", "christmas branding background", "christmas social background", "snowflake bauble red", "christmas header design", "holiday background navy", "christmas sale background", "christmas design background", "ornate star ornament", "christmas wallpaper", "winter holiday background", "christmas poster background", "merry christmas design", "christmas backdrop navy", "christmas marketing design"],
    "Christmas",
    "Snowflake Bauble Filigree Star Christmas Background | Free Download",
    "An ornate silver filigree star and ribbon-hung snowflake bauble glow on snowy pine over navy bokeh. A rich close-up for elegant Christmas cards, banners and seasonal branding. Visit teamitcenter.com to download this design with a commercial license.",
  ),
  d(
    "snowy-pine-branches-fairy-lights-bokeh-background",
    "Snowy Pine Branches Fairy Lights Bokeh Background",
    "Frosted pine branches wrapped in delicate copper fairy lights fill the frame, with warm golden bokeh glowing softly on the left. This cozy close-up suits Christmas greetings, winter invitations and festive social graphics. Download it free with a commercial license at teamitcenter.com.",
    ["snowy pine branches", "christmas fairy lights", "golden bokeh christmas", "christmas close up", "frosted pine christmas", "cozy christmas background", "christmas lights pine", "winter christmas background", "christmas greeting background", "warm bokeh christmas", "christmas tree branches", "festive pine background", "christmas invitation background", "christmas social background", "glowing pine lights", "christmas banner background", "holiday pine background", "christmas wallpaper", "christmas design background", "pine needles snow", "christmas header design", "christmas poster background", "winter bokeh background", "christmas backdrop", "merry christmas background", "christmas marketing background", "snow pine closeup", "christmas lights close up", "festive winter background", "christmas greeting design"],
    "Christmas",
    "Snowy Pine Branches Fairy Lights Bokeh Background | Free Download",
    "Delicate fairy lights twinkle through frosted pine branches with golden bokeh behind. A cozy close-up for Christmas greetings, winter invitations and festive graphics. Visit teamitcenter.com to download this design with a commercial license.",
  ),
  d(
    "sage-green-pinecone-christmas-background-copy-space",
    "Sage Green Pinecone Christmas Background Copy Space",
    "Pine branches and natural pinecones rest in the corners of a calm sage green background ringed with soft glowing light bokeh, leaving generous copy space in the center. It suits minimalist Christmas cards, invitations and gentle holiday branding. Download it free with a commercial license at teamitcenter.com.",
    ["sage green christmas", "christmas copy space", "pinecones christmas background", "minimalist christmas background", "christmas background green", "pine branches christmas", "christmas card background", "calm christmas design", "christmas invitation background", "natural christmas background", "christmas flat lay", "soft bokeh christmas", "christmas greeting background", "elegant christmas background", "christmas banner background", "green christmas poster", "christmas branding background", "christmas social background", "pinecone christmas design", "christmas header design", "holiday green background", "christmas poster background", "simple christmas background", "christmas wallpaper green", "christmas design background", "festive copy space", "christmas marketing background", "winter green background", "christmas backdrop", "merry christmas background"],
    "Christmas",
    "Sage Green Pinecone Christmas Background Copy Space | Free Download",
    "Pinecones and pine branches frame a calm sage green Christmas background with soft light bokeh and wide copy space. Perfect for minimalist cards, invitations and gentle holiday branding. Visit teamitcenter.com to download this design with a commercial license.",
  ),
  d(
    "blue-glitter-bokeh-sparkles-new-year-2027-background",
    "Blue Glitter Bokeh Sparkles New Year 2027 Background",
    "Deep blue glitter and shimmering bokeh orbs sparkle across a starry midnight backdrop, brightest along the right edge. This glamorous background suits Happy New Year 2027 greetings, party invitations and celebration banners. Download it free with a commercial license at teamitcenter.com.",
    ["new year 2027 background", "blue glitter background", "new year bokeh", "sparkles background blue", "happy new year background", "new year celebration background", "glitter bokeh background", "new year party background", "midnight blue sparkles", "new year greeting background", "festive glitter background", "new year banner background", "blue bokeh sparkles", "new year invitation background", "celebration background", "new year social post", "glamorous new year", "new year wallpaper blue", "sparkling new year", "new year design background", "holiday glitter background", "new year poster background", "blue celebration background", "new year marketing background", "festive sparkles background", "new year header design", "shimmering bokeh", "new year backdrop", "party glitter background", "happy new year 2027"],
    "New Year 2027",
    "Blue Glitter Bokeh Sparkles New Year 2027 Background | Free Download",
    "Midnight-blue glitter and shimmering bokeh orbs make this glamorous New Year 2027 backdrop sparkle. Use it for greetings, party invitations and celebration banners. Visit teamitcenter.com to download this design with a commercial license.",
  ),
  d(
    "frosty-snowy-pine-branches-glowing-winter-background",
    "Frosty Snowy Pine Branches Glowing Winter Background",
    "Snow-laden pine branches frame a soft glowing winter light with dreamy pastel bokeh and gently falling snow. This serene backdrop suits Christmas greetings, winter invitations and peaceful holiday graphics. Download it free with a commercial license at teamitcenter.com.",
    ["snowy pine branches", "winter christmas background", "frosty pine christmas", "glowing winter background", "christmas snow background", "pastel bokeh winter", "christmas greeting background", "snow falling christmas", "winter invitation background", "serene christmas background", "christmas banner background", "snowy branches close up", "christmas social background", "winter wonderland background", "christmas header design", "soft winter bokeh", "christmas poster background", "holiday winter background", "christmas design background", "frost pine branches", "christmas wallpaper snow", "winter greeting background", "christmas backdrop", "merry christmas background", "christmas marketing background", "snowy christmas design", "winter light bokeh", "christmas card background", "peaceful winter background", "christmas snow scene"],
    "Christmas",
    "Frosty Snowy Pine Branches Glowing Winter Background | Free Download",
    "Snowy pine branches glow in soft winter light with dreamy pastel bokeh and falling snow. A serene backdrop for Christmas greetings, invitations and peaceful holiday graphics. Visit teamitcenter.com to download this design with a commercial license.",
  ),
  d(
    "colorful-hanging-christmas-ornaments-illustration",
    "Colorful Hanging Christmas Ornaments Illustration",
    "Eight cheerful flat-style ornaments — patterned baubles, a gold pinecone, a snowflake drop and a red star — hang from dotted garlands on a white background with snowflakes. It suits playful Christmas cards, kids' holiday designs and festive banners. Download it free with a commercial license at teamitcenter.com.",
    ["hanging christmas ornaments", "christmas ornaments illustration", "colorful christmas baubles", "christmas flat design", "christmas ornaments white background", "christmas banner illustration", "cute christmas ornaments", "christmas garland illustration", "christmas baubles vector style", "christmas card illustration", "festive ornaments row", "christmas snowflakes illustration", "kids christmas design", "christmas decoration illustration", "christmas header design", "playful christmas background", "christmas social post", "christmas greeting illustration", "holiday ornaments design", "christmas poster illustration", "christmas party banner", "colorful holiday design", "christmas star ornament", "christmas design background", "christmas marketing illustration", "christmas wallpaper cute", "festive illustration christmas", "christmas backdrop white", "merry christmas illustration", "christmas ornament garland"],
    "Christmas",
    "Colorful Hanging Christmas Ornaments Illustration | Free Download",
    "Patterned baubles, a gold pinecone and a red star hang in a cheerful flat-style row on white. Perfect for playful Christmas cards, kids' designs and festive banners. Visit teamitcenter.com to download this design with a commercial license.",
  ),
  d(
    "friends-toasting-champagne-new-year-2027-celebration",
    "Friends Toasting Champagne New Year 2027 Celebration",
    "Happy friends raise champagne flutes and wine glasses in a joyful toast at a warmly lit restaurant celebration. This lively photo suits New Year 2027 party invitations, celebration posts and festive event graphics. Download it free with a commercial license at teamitcenter.com.",
    ["new year toast", "friends toasting champagne", "new year celebration", "champagne glasses toast", "new year party photo", "happy new year celebration", "friends celebrating new year", "new year 2027 party", "champagne toast friends", "new year dinner party", "celebration toast photo", "new year social post", "party toast celebration", "new year invitation photo", "friends cheers glasses", "new year festive photo", "restaurant celebration toast", "new year greeting photo", "cheers new year", "new year event photo", "holiday party toast", "new year marketing photo", "celebrating together friends", "new year poster photo", "festive dinner celebration", "new year banner photo", "joyful celebration toast", "new year design photo", "party friends cheers", "happy new year 2027"],
    "New Year 2027",
    "Friends Toasting Champagne New Year 2027 Celebration | Free Download",
    "Friends clink champagne and wine glasses in a joyful restaurant toast full of laughter and warm light. Ideal for New Year 2027 invitations, celebration posts and event graphics. Visit teamitcenter.com to download this design with a commercial license.",
  ),
  d(
    "red-bauble-snowy-wooden-table-christmas-background",
    "Red Bauble Snowy Wooden Table Christmas Background",
    "A red snowflake bauble rests among pinecones and snowy pine branches on a rustic wooden table under a sparkling blue bokeh sky. The wide copy space suits Christmas greetings, banners and festive marketing designs. Download it free with a commercial license at teamitcenter.com.",
    ["christmas wooden table", "red snowflake bauble", "christmas background copy space", "snowy pinecones christmas", "christmas blue bokeh", "rustic christmas background", "christmas banner background", "christmas greeting background", "snow christmas table", "christmas marketing background", "festive wooden background", "christmas poster background", "christmas social background", "winter christmas background", "christmas header design", "blue christmas background", "christmas sale background", "christmas design background", "snowy christmas scene", "christmas invitation background", "pine branches snow", "christmas backdrop blue", "merry christmas background", "christmas wallpaper", "holiday table christmas", "christmas promotion background", "christmas event background", "christmas greeting design", "festive winter background", "christmas bauble snow"],
    "Christmas",
    "Red Bauble Snowy Wooden Table Christmas Background | Free Download",
    "A red snowflake bauble and pinecones rest in snow on a rustic wooden table beneath sparkling blue bokeh. Wide copy space makes it perfect for greetings, banners and festive marketing. Visit teamitcenter.com to download this design with a commercial license.",
  ),
  d(
    "new-year-2027-wooden-blocks-turning-2026-to-2027",
    "New Year 2027 Wooden Blocks Turning 2026 to 2027",
    "A hand turns the final white wooden block from 6 to 7, changing the year from 2026 to 2027 against a bright yellow background. This clean concept suits New Year greetings, goal-setting posts and fresh-start business graphics. Download it free with a commercial license at teamitcenter.com.",
    ["new year 2027 blocks", "2026 to 2027", "wooden blocks new year", "happy new year 2027", "new year concept", "turning year blocks", "new year goals", "fresh start 2027", "new year yellow background", "2027 calendar concept", "new year greeting design", "new beginnings 2027", "new year planning", "year change concept", "new year business post", "2027 goals poster", "new year social post", "happy new year design", "new year banner", "2027 motivation", "new year marketing", "wooden cubes year", "new year poster design", "future 2027 concept", "new year resolution", "2027 fresh start", "new year header design", "new year celebration concept", "year 2027 design", "new year backdrop"],
    "New Year 2027",
    "New Year 2027 Wooden Blocks Turning 2026 to 2027 | Free Download",
    "A hand flips the last wooden block from 2026 to 2027 on a bright yellow background. A clean concept for New Year greetings, goal-setting posts and fresh-start business graphics. Visit teamitcenter.com to download this design with a commercial license.",
  ),
];

export function getDesign(slug: string): Design | undefined {
  return DESIGNS.find((x) => x.slug === slug);
}

export function relatedDesigns(design: Design, all: Design[] = DESIGNS, count = 4): Design[] {
  const same = all.filter((x) => x.slug !== design.slug && x.category === design.category && !x.hidden);
  if (same.length >= count) return same.slice(0, count);
  const rest = all.filter((x) => x.slug !== design.slug && x.category !== design.category && !x.hidden);
  return [...same, ...rest].slice(0, count);
}

/** Keyword/category match between a design and blog posts, for
 *  the "Related guides" cross-links (owner, 2026-12-12 ~16:54:
 *  connect the section with the blog's SEO, no separate blog). */
export function designSearchTerms(design: Design): string[] {
  const terms = new Set<string>();
  for (const k of design.keywords.slice(0, 12)) terms.add(k.toLowerCase());
  terms.add(design.category.toLowerCase());
  if (design.category === "Christmas" || design.category === "Sale Posters") {
    terms.add("christmas");
    terms.add("poster");
    terms.add("design");
  }
  if (design.category === "New Year 2027" || design.category === "Calendar") {
    terms.add("new year");
    terms.add("poster");
    terms.add("design");
  }
  if (design.category === "Cybersecurity & Technology") {
    // Technology/AI contributor guides suit these best.
    terms.add("ai");
    terms.add("technology");
    terms.add("digital skills");
    terms.add("stock");
    terms.add("image");
    terms.add("metadata");
    terms.add("poster");
    terms.add("design");
  }
  if (design.category === "Medical & Anatomy") {
    // No medical guides exist; match the contributor guides
    // about preparing, keywording and selling stock visuals.
    terms.add("stock");
    terms.add("image");
    terms.add("metadata");
    terms.add("keyword");
    terms.add("poster");
    terms.add("design");
  }
  return [...terms];
}
