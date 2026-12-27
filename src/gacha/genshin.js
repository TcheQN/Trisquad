// Genshin Impact banners, wish rules and income. Same shape and time rules as hsr.js.
// Sources, read 2026-12-27:
//   https://outputlag.com/guides/genshin-impact-7-3/ and https://genshin-build.com/banners
//   https://beebom.com/genshin-impact-7-3-primogem-count/ (income)
//   https://showgamer.com/en/guides/9728-bannery-genshin-impact-7-4-novye-personazhi-rerany-i-slivy (7.4 leaks)
//   https://gachawiki.com/genshin-impact/wiki/wishes (rules)
//   https://github.com/juliuskreutz/stardb-api (standard items and their featured dates)
import { FIVE_STARS, OTHERS } from "./genshin-items.js";

const slugs = Object.fromEntries(Object.entries(FIVE_STARS).map(([slug, n]) => [n.toLowerCase(), slug]));
const lower = Object.fromEntries(Object.values(FIVE_STARS).map((n) => [n.toLowerCase(), 5]));

export const GENSHIN = {
  asOf: "2026-12-27",
  roll: "wish",
  rolls: "wishes",
  money: "primogems",
  jadePerRoll: 160,
  where: "the wish history in game",
  refund: "Starglitter",
  wallet: [
    { id: "primogems", label: "Primogems", jade: true },
    { id: "crystals", label: "Genesis Crystals", jade: true },
    { id: "fates", label: "Intertwined Fates", per: 1 },
    { id: "starglitter", label: "Masterless Starglitter", per: 5 },
  ],
  pass: ["Fate", "Fates"],
  // Character: HoYoverse gives 55% as the average featured rate, counting
  // Capturing Radiance. Weapon: 75% for the two featured weapons together, so
  // 37.5% for the one on your Epitomized Path. A miss guarantees it next, but
  // that Fate Point is lost when the banner changes.
  pools: {
    character: { label: "Character", hard: 90, base: 0.006, soft: 74, step: 0.06, share: 0.55, max: 7, level: "C", copy: "Constellation", from: 0, contest: "50/50" },
    weapon: { label: "Weapon", hard: 80, base: 0.007, soft: 63, step: 0.07, share: 0.375, max: 5, level: "R", from: 1, contest: "75/25",
      resets: true, sureLabel: "I have a Fate Point" },
  },
  banners: [
    { id: "anastasya", version: "7.3, phase 1", start: "2026-12-16T03:00Z", end: "2027-01-05T17:59", items: [
      { id: "anastasya", pic: "10000149", name: "Anastasya", pool: "character", about: "Cryo, Bow" },
      { id: "silverdawn", pic: "15517", name: "Silverdawn", pool: "weapon" }] },
    { id: "danica", version: "7.3, phase 1", start: "2026-12-16T03:00Z", end: "2027-01-05T17:59", items: [
      { id: "danica", pic: "10000147", name: "Danica", pool: "character", about: "Electro, Claymore" },
      { id: "torrents-of-spring", pic: "12517", name: "Torrents of Spring", pool: "weapon" }] },
    { id: "nicole", version: "7.3, phase 2", start: "2027-01-05T18:00", end: "2027-01-26T14:59", estimated: true,
      note: "The character is official. The exact dates and the weapons aren't announced.", items: [
      { id: "nicole", pic: "10000131", name: "Nicole", rerun: "6.6", pool: "character", about: "Pyro, Catalyst" }] },
    { id: "varka", version: "7.3, phase 2", start: "2027-01-05T18:00", end: "2027-01-26T14:59", estimated: true,
      note: "The character is official. The exact dates and the weapons aren't announced.", items: [
      { id: "varka", pic: "10000128", name: "Varka", rerun: "6.4", pool: "character", about: "Anemo, Claymore" }] },
    { id: "pingmo", version: "7.4", start: "2027-01-27T03:00Z", end: "2027-02-16T17:59", estimated: true,
      note: "The character is official. The 5-star rarity, phase and dates come from leaks.", items: [
      { id: "pingmo", name: "Pingmo", pool: "character", about: "Hydro" }] },
  ],
  // Where each income number was read. `src` below names one of these.
  sources: {
    beebom: ["Beebom", "https://beebom.com/genshin-impact-7-3-primogem-count/"],
    abyss: ["How To Play Hub", "https://howtoplayhub.com/genshin-impact/spiral-abyss-guide"],
    theater: ["Gamertag Mythras", "https://gamertagmythras.com/blog/genshin-impact/genshin-imaginarium-theater-guide"],
    stygian: ["Icy Veins", "https://www.icy-veins.com/genshin-impact/stygian-onslaught"],
    output: ["OutputLag, quoting the 7.3 notices", "https://outputlag.com/guides/genshin-impact-7-3/"],
  },
  income: {
    versionEnd: "2027-01-26T22:00Z",
    versionDays: 42,
    recurring: [
      { id: "daily", label: "Daily Commissions", src: "beebom", jade: 60, every: "day", on: true },
      { id: "shop", label: "Stardust Exchange Fates", src: "beebom", passes: 5, every: "month", on: true },
      { id: "welkin", label: "Blessing of the Welkin Moon (paid)", src: "beebom", jade: 90, every: "day", on: false },
    ],
    modesWere: 1800,
    modes: [
      // `record` is the squad planner's name for the mode. `usual` is counted until
      // a record or the player says otherwise. `days` is how long a cycle stays open.
      { id: "abyss", record: "spiral-abyss", name: "Spiral Abyss", src: "abyss", monthly: 16, jade: 800 },
      { id: "theater", record: "imaginarium-theater", name: "Imaginarium Theater", src: "theater", monthly: 1, jade: 1000, usual: 800,
        note: "Hard pays 620, all ten acts pay 800, and the two Arcana Challenges in Lunar Mode make it 1,000." },
      { id: "stygian", record: "stygian-onslaught", name: "Stygian Onslaught", src: "stygian", reset: "2026-12-23", every: 42, days: 34, jade: 450,
        note: "Normal, Advancing and Hard pay 150 each. The next date is a guess." },
    ],
    version: "7.3",
    oneOff: [
      { id: "73-archon", label: "Archon Quest rewards", src: "output", jade: 620 },
      { id: "73-study", label: "A Study in Divergence, until Dec 28", src: "output", jade: 420, until: "2026-12-28T03:59" },
      { id: "73-refrain", label: "The Wind's Refrain, from Dec 31", src: "output", jade: 920, from: "2026-12-31T10:00", on: true },
      { id: "73-planning", label: "Strategic Planning, from Jan 8", src: "output", jade: 420, from: "2027-01-08T10:00", on: true },
      { id: "73-trials", label: "Character trials", src: "beebom", jade: 80 },
      { id: "73-codes", label: "7.4 livestream codes, expected mid January", src: "beebom", jade: 300, from: "2027-01-16T12:00Z", on: true },
      { id: "73-hymn", label: "Gnostic Hymn (paid)", src: "beebom", jade: 680, passes: 4 },
    ],
    later: { jade: 3050, passes: 0 },
  },
  history: {
    stardb: { path: "gi/wishes", page: "https://stardb.gg/en/genshin/wish-import", pools: { character: "character", weapon: "weapon", standard: "standard" } },
    paimon: {
      names: FIVE_STARS, others: OTHERS, hours: { America: -5, Europe: 1, Asia: 8, China: 8, "HK/TW": 8 },
      pools: { "character-event": "character", "weapon-event": "weapon", standard: "standard" },
    },
    official: {
      short: "wish", title: "Genshin Impact",
      biz: "hk4e_global", types: ["301", "302", "200"], reach: "about the last 6 months",
      log: "miHoYo\\Genshin Impact\\output_log*.txt", folder: "GenshinImpact_Data", open: "Wish, then History",
      url: "https://public-operation-hk4e-sg.hoyoverse.com/gacha_info/api/getGachaLog",
      idOf: (name) => slugs[name.toLowerCase()], // Genshin's server sends names without numbers.
    },
    shared: {
      game: "hk4e",
      pools: { 301: "character", 400: "character", 302: "weapon", 200: "standard" },
      // The third digit of a weapon's number is its rarity.
      stars: (id, name) => (/^1[1-5][1-5]\d\d$/.test(id) ? Number(id[2]) : lower[String(name || "").toLowerCase()] || 0),
    },
    noContest: ["standard"],
    extra: { standard: "Standard" },
    standard: [
      { id: "10000042", slug: "keqing", featured: [["2021-02-16", "2021-03-04"]] },
      { id: "10000016", slug: "diluc" }, { id: "10000003", slug: "jean" }, { id: "10000035", slug: "qiqi" }, { id: "10000041", slug: "mona" },
      { id: "10000069", slug: "tighnari", featured: [["2022-08-22", "2022-09-11"]] },
      { id: "10000079", slug: "dehya", featured: [["2023-02-27", "2023-03-23"]] },
      { id: "10000109", slug: "yumemizuki_mizuki", featured: [["2025-02-10", "2025-03-06"]] },
      { id: "15502", slug: "amos_bow", featured: [["2020-09-26", "2020-10-20"], ["2021-01-11", "2021-02-04"], ["2022-01-24", "2022-02-17"], ["2022-09-08", "2022-09-29"], ["2023-05-01", "2023-05-25"]] },
      { id: "11501", slug: "aquila_favonia", featured: [["2020-09-26", "2020-10-20"], ["2021-05-17", "2021-06-10"]] },
      { id: "14502", slug: "lost_prayer_to_the_sacred_winds", featured: [["2020-10-19", "2020-11-12"], ["2021-04-05", "2021-04-29"], ["2021-06-07", "2021-07-01"], ["2022-07-11", "2022-08-04"], ["2023-07-03", "2023-07-27"]] },
      { id: "13505", slug: "primordial_jade_winged-spear", featured: [["2021-02-01", "2021-02-25"], ["2022-01-03", "2022-01-27"], ["2022-05-30", "2022-06-23"], ["2023-01-16", "2023-02-09"], ["2024-02-19", "2024-03-14"]] },
      { id: "14501", slug: "skyward_atlas", featured: [["2020-12-21", "2021-01-14"], ["2021-06-28", "2021-07-22"]] },
      { id: "15501", slug: "skyward_harp", featured: [["2020-11-09", "2020-12-03"], ["2021-04-05", "2021-04-29"], ["2021-12-13", "2022-01-06"]] },
      { id: "12501", slug: "skyward_pride", featured: [["2021-01-11", "2021-02-04"], ["2021-06-07", "2021-07-01"]] },
      { id: "13502", slug: "skyward_spine", featured: [["2021-07-19", "2021-08-12"]] },
      { id: "12502", slug: "wolfs_gravestone", featured: [["2020-10-19", "2020-11-12"], ["2021-02-22", "2021-03-18"]] },
      { id: "11502", slug: "skyward_blade", featured: [["2021-03-15", "2021-04-08"], ["2021-08-09", "2021-09-02"]] },
    ],
  },
};
