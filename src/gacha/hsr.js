// Honkai: Star Rail banners, warp rules and income. Edit this file when new
// banners are announced. The game files list banners without dates, so the
// "Check for new data" button can't fill these in.
//
// Times: "...Z" is a fixed moment for every server. Without the Z it is the
// server's own clock. `end: null` means no end date was announced.
// `estimated: true` means HoYoverse hasn't announced the dates.
// `rerun` on an item is the version of its first banner. Leave it out for new ones.
// Sources, read 2026-12-27:
//   https://allthings.how/honkai-star-rail-banner-history/ and
//   https://dotesports.com/honkai/guides/honkai-star-rail-4-5-banners (first banners)
//   https://timesaver.gg/blog/hsr-banner-schedule (quotes the 4.8 notices)
//   https://outputlag.com/guides/honkai-star-rail-4-8/
//   https://beebom.com/honkai-star-rail-banners-all-next-and-current/ (5.0 dates)
//   https://x.com/honkaistarrail/status/2073027730107514949 (Fate, long-term)
//   https://github.com/juliuskreutz/stardb-api (standard items and their featured dates)
//   https://hsr-build.com/pull-count and https://hsrpulls.com/jade-count (income)

import { CHARACTERS } from "../games/hsr/people.js";

const character = { hard: 90, base: 0.006, soft: 74, step: 0.06, share: 0.5, measured: 0.5625, max: 7, level: "E", copy: "Eidolon", from: 0, contest: "50/50" };
const byAvatar = Object.fromEntries(CHARACTERS.map((c) => [String(c.avatar), c]));
const lightCone = { hard: 80, base: 0.008, soft: 66, step: 0.07, share: 0.75, measured: 0.78125, max: 5, level: "S", from: 1, contest: "75/25" };

const perStar = Array.from({ length: 12 }, (_, i) => [i + 1, i < 8 ? 60 : 80]);

export const HSR = {
  asOf: "2026-12-27",
  roll: "warp",
  rolls: "warps",
  money: "jade",
  where: "the warp history in game",
  refund: "Starlight",
  pass: ["pass", "passes"],
  measured: "Use the community's measured odds (56% and 78% featured) instead of the published 50% and 75%",
  jadePerRoll: 160,
  // `per` is how much makes one roll. Entries with `jade` are added up first.
  wallet: [
    { id: "jade", label: "Stellar Jade", jade: true },
    { id: "shards", label: "Oneiric Shards", jade: true },
    { id: "passes", label: "Star Rail Special Passes", per: 1 },
    { id: "starlight", label: "Undying Starlight", per: 20 },
  ],
  // Pity carries over between banners in the same pool, never across pools.
  // `soft` and `step` are community measurements. HoYoverse publishes only the
  // base rate, the average rate and the hard limit.
  pools: {
    character: { label: "Character", ...character },
    lightCone: { label: "Light Cone", ...lightCone },
    fateCharacter: { label: "Fate character", ...character },
    fateLightCone: { label: "Fate Light Cone", ...lightCone },
  },
  banners: [
    { id: "ellen", version: "4.8", title: "Let Sleeping Sharks Lie", start: "2026-12-23T03:00Z", end: "2027-01-31T19:59Z", items: [
      { id: "ellen", pic: "1514", name: "Ellen", pool: "character", about: "Ice, Destruction" },
      { id: "ellen-lc", pic: "23066", name: "No Shifts on Rainy Days", pool: "lightCone" }] },
    { id: "astra-yao", version: "4.8", title: "The Greatest Glow", start: "2026-12-23T03:00Z", end: "2027-01-31T19:59Z",
      note: "Everyone can claim one Astra Yao free by logging in before version 5.0 ends.", items: [
      { id: "astra-yao", pic: "1515", name: "Astra Yao", pool: "character", about: "Quantum, Harmony" },
      { id: "astra-yao-lc", pic: "23067", name: "Shine Bright Like Her", pool: "lightCone" }] },
    { id: "robin-summeretto", version: "4.8, phase 1", title: "Summer Chorus", start: "2026-12-23T03:00Z", end: "2027-01-13T11:59", items: [
      { id: "robin-summeretto", pic: "1512", name: "Robin • Summeretto", rerun: "4.5", pool: "character", about: "Wind, Remembrance" },
      { id: "robin-summeretto-lc", pic: "23063", name: "Rise and Sing", rerun: "4.5", pool: "lightCone" }] },
    { id: "aventurine-waveflair", version: "4.8, phase 2", title: "Over the Gilded Tides", start: "2027-01-13T12:00", end: "2027-01-31T19:59Z", items: [
      { id: "aventurine-waveflair", pic: "1513", name: "Aventurine • Waveflair", rerun: "4.5", pool: "character", about: "Quantum, Elation" },
      { id: "aventurine-waveflair-lc", pic: "23064", name: "Summer Rides the Surf", rerun: "4.5", pool: "lightCone" }] },
    { id: "firefly-afterflare", version: "5.0, phase 1", start: "2027-02-01T03:00Z", end: "2027-02-24T11:59", estimated: true,
      note: "The character is official. The dates and phase are not.", items: [
      { id: "firefly-afterflare", name: "Firefly • Afterflare", pool: "character", about: "Fire, Finality" },
      { id: "firefly-afterflare-lc", name: "Firefly • Afterflare's Light Cone", pool: "lightCone" }] },
    { id: "hearthlorn", version: "5.0, phase 2", start: "2027-02-24T12:00", end: "2027-03-16T14:59", estimated: true,
      note: "The character is official. The dates and phase are not.", items: [
      { id: "hearthlorn", name: "Hearthlorn", pool: "character", about: "Physical, Harmony" },
      { id: "hearthlorn-lc", name: "Hearthlorn's Light Cone", pool: "lightCone" }] },
    ...[
      ["saber", "Saber", "Wind, Destruction", "A Thankless Coronation", "2025-07-11T12:00", "1014", "23045"],
      ["archer", "Archer", "Quantum, Hunt", "The Hell Where Ideals Burn", "2025-07-11T12:00", "1015", "23046"],
      ["gilgamesh", "Gilgamesh", "Lightning, Destruction", "I Am As You Behold", "2026-07-24T12:00", "1509", "23062"],
      ["rin-tohsaka", "Rin Tohsaka", "Quantum, Erudition", "Flickering Stars", "2026-07-24T12:00", "1508", "23061"],
    ].map(([id, name, about, cone, start, pic, conePic]) => ({ id, version: "Fate collaboration", start, end: null, group: "Fate collaboration, no end date", items: [
      { id, pic, name, pool: "fateCharacter", about }, { id: `${id}-lc`, pic: conePic, name: cone, pool: "fateLightCone" }] })),
  ],
  // Where each income number was read. `src` below names one of these.
  sources: {
    pulls: ["HSR Pulls", "https://hsrpulls.com/jade-count"],
    build: ["HSR Build", "https://hsr-build.com/pull-count"],
    moc: ["Icy Veins", "https://www.icy-veins.com/honkai-star-rail/memory-of-chaos"],
    fiction: ["Icy Veins", "https://www.icy-veins.com/honkai-star-rail/pure-fiction"],
    shadow: ["Icy Veins", "https://www.icy-veins.com/honkai-star-rail/apocalyptic-shadow"],
    output: ["OutputLag, quoting the 4.8 notices", "https://outputlag.com/guides/honkai-star-rail-4-8/"],
  },
  income: {
    versionEnd: "2027-01-31T19:59Z",
    versionDays: 40,
    // Paid on each server reset. Weekly is Monday, monthly is the 1st.
    recurring: [
      { id: "daily", label: "Daily Training", src: "pulls", jade: 60, every: "day", on: true },
      { id: "weekly", label: "Divergent Universe and Currency Wars", src: "pulls", note: "The source gives 1,350 for six weeks.", jade: 225, every: "week", on: true },
      { id: "shop", label: "Embers Exchange passes", src: "build", passes: 5, every: "month", on: true },
      { id: "supply", label: "Express Supply Pass (paid)", src: "build", jade: 90, every: "day", on: false },
    ],
    // `reset` is one reset date, `every` the days between them. `pays` is the jade
    // for reaching each number of stars, and `starward` the Prismatic Star's jade.
    // Anomaly Arbitration pays no jade or passes (Icy Veins, September 2026).
    modesWere: 2400,
    modes: [
      { id: "memory-of-chaos", name: "Memory of Chaos", src: "moc", reset: "2026-12-14", every: 42, stars: 36, starward: 100,
        pays: Array.from({ length: 12 }, (_, i) => [(i + 1) * 3, i < 8 ? 60 : 80]) },
      { id: "pure-fiction", name: "Pure Fiction", src: "fiction", reset: "2026-11-30", every: 42, stars: 12, starward: 100, pays: perStar },
      { id: "apocalyptic-shadow", name: "Apocalyptic Shadow", src: "shadow", reset: "2026-12-28", every: 42, stars: 12, starward: 100, pays: perStar },
    ],
    noModes: "Anomaly Arbitration isn't counted because it pays no jade or passes.",
    // Rewards of the version that is live now. `from` is when they arrive.
    version: "4.8",
    oneOff: [
      { id: "48-gift", label: "Gift of Odyssey login", src: "output", passes: 10 },
      { id: "48-mail", label: "Maintenance and bug-fix mail", src: "output", jade: 600 },
      { id: "48-arcadia", label: "Arcadia Symphony event", src: "build", jade: 1000 },
      { id: "48-containment", label: "Containment Starts With a Roll", src: "build", jade: 500 },
      { id: "48-feast", label: "Express Feast Party, from Dec 28", src: "pulls", jade: 500, from: "2026-12-28T12:00", on: true },
      { id: "48-trials", label: "Character trials", src: "pulls", jade: 80 },
      { id: "48-codes", label: "5.0 livestream codes, expected late January", src: "pulls", jade: 300, from: "2027-01-24T12:00Z", on: true },
      { id: "48-honor", label: "Nameless Glory (paid)", src: "output", jade: 680, passes: 4 },
    ],
    // A guess for versions after the live one, based on the live one's rewards.
    later: { jade: 3000, passes: 10 },
  },
  history: {
    stardb: { path: "warps", page: "https://stardb.gg/en/warp-import",
      pools: { character: "character", light_cone: "lightCone", collab: "fateCharacter", collab_lc: "fateLightCone", standard: "standard" } },
    official: {
      short: "warp", title: "Honkai: Star Rail",
      biz: "hkrpg_global", sendBiz: true, types: ["11", "12", "21", "22", "1"], reach: "at least the last 6 months, and 24 months for Fate Warps",
      log: "Cognosphere\\Star Rail\\Player*.log", folder: "StarRail_Data", open: "Warp, then View Details, then the Records tab",
      // Collaboration warps have their own address, and so do links from older game versions.
      url: "https://public-operation-hkrpg-sg.hoyoverse.com/common/gacha_record/api/getGachaLog", ld: ["21", "22"],
      oldName: "hkrpg_gacha_record", oldUrl: "https://public-operation-hkrpg-sg.hoyoverse.com/common/hkrpg_gacha_record/api/getGachaLog",
    },
    shared: {
      game: "hkrpg",
      pools: { 11: "character", 12: "lightCone", 21: "fateCharacter", 22: "fateLightCone", 1: "standard" },
      // Light Cone numbers start with 23 or 24 for 5 stars, 21 or 22 for 4 and 20 for 3.
      stars: (id) => (/^2[0-4]\d{3}$/.test(id) ? [3, 4, 4, 5, 5][id[1]] : byAvatar[id]?.rarity || 0),
      nameOf: (id) => byAvatar[id]?.name,
    },
    noContest: ["standard"],
    extra: { standard: "Stellar Warp" },
    standard: [
      ...["1209", "1004", "1101", "1211", "1104", "1107", "1003", "23000", "23002", "23003", "23004", "23005", "23012", "23013"].map((id) => ({ id })),
      { id: "1102", featured: [["2023-04-24", "2023-05-19"], ["2023-10-25", "2023-11-16"]] },
      { id: "1205", featured: [["2023-07-17", "2023-08-11"], ["2023-12-25", "2024-01-19"], ["2025-07-23", "2025-08-14"]] },
      { id: "1208", featured: [["2023-09-18", "2023-10-13"], ["2024-05-27", "2024-06-20"]] },
      { id: "1006", featured: [["2023-06-05", "2023-06-30"], ["2023-12-04", "2023-12-29"], ["2025-02-03", "2025-02-27"], ["2025-09-01", "2025-09-25"]] },
      { id: "1221", featured: [["2024-07-29", "2024-08-23"], ["2025-02-24", "2025-03-21"]] },
      { id: "1302", featured: [["2023-12-04", "2023-12-29"], ["2024-07-08", "2024-08-01"]] },
    ],
  },
};
