// Zenless Zone Zero banners, signal rules and income. Same shape and time rules as hsr.js.
// Sources, read 2026-12-27:
//   https://timesaver.gg/blog/zzz-3-5 (quotes the 3.4 notices) and https://zenlesscodes.com/banners/
//   https://www.zzz-build.com/banners (attributes, 3.5 agents)
//   https://www.u7buy.com/blog/zenless-zone-zero-3-4-polychrome-count/ (income, a community estimate)
//   https://senseos.gg/guides/zenless-zone-zero/zenless-zone-zero-signal-search-rules/ (shared counters)
//   https://github.com/juliuskreutz/stardb-api (standard items and their featured dates)

const S_RANK = 4;

export const ZZZ = {
  asOf: "2026-12-27",
  roll: "signal",
  rolls: "signals",
  money: "polychrome",
  jadePerRoll: 160,
  where: "the signal search history in game",
  top: "S-Rank",
  refund: "Residual Signal",
  wallet: [
    { id: "polychrome", label: "Polychrome", jade: true },
    { id: "monochrome", label: "Monochrome", jade: true },
    { id: "tapes", label: "Encrypted Master Tapes", per: 1 },
    { id: "residual", label: "Residual Signals", per: 20 },
  ],
  pass: ["tape", "tapes"],
  pools: {
    character: { label: "Agent", hard: 90, base: 0.006, soft: 74, step: 0.06, share: 0.5, max: 7, level: "M", copy: "Mindscape", from: 0, contest: "50/50" },
    wEngine: { label: "W-Engine", hard: 80, base: 0.01, soft: 65, step: 0.07, share: 0.75, max: 5, level: "W", from: 1, contest: "75/25" },
  },
  banners: [
    { id: "sunbringer", version: "3.4", title: "Burning Night Into Day", start: "2026-12-02T03:00Z", end: "2027-01-12T14:59", items: [
      { id: "sunbringer", pic: "1601", name: "Sunbringer", pool: "character" },
      { id: "dragonfire-mirage", pic: "14160", name: "Dragonfire Mirage", pool: "wEngine" }] },
    { id: "robin", version: "3.4, collaboration", title: "Radiant Timbre", start: "2026-12-02T03:00Z", end: "2027-01-12T14:59",
      note: "Everyone can claim one Robin free by logging in during version 3.4.", items: [
      { id: "robin", pic: "1661", name: "Robin", pool: "character", about: "Ether, Defense" },
      { id: "iridescent-starsong", pic: "14166", name: "Iridescent Starsong", pool: "wEngine" }] },
    { id: "kafka", version: "3.4, phase 2", title: "Final Act's Nocturne", start: "2027-01-01T12:00", end: "2027-01-21T14:59", items: [
      { id: "kafka", pic: "1651", name: "Kafka", pool: "character", about: "Electric, Anomaly" },
      { id: "requiem-araneae", pic: "14165", name: "Requiem Araneae", pool: "wEngine" }] },
    { id: "alice", version: "3.4, phase 2", title: "Sworn to Noble Courage", start: "2027-01-01T12:00", end: "2027-01-12T14:59", items: [
      { id: "alice", pic: "1401", name: "Alice Thymefield", rerun: "2.1", pool: "character", about: "Physical, Anomaly" },
      { id: "practiced-perfection", pic: "14140", name: "Practiced Perfection", rerun: "2.1", pool: "wEngine" }] },
    ...[["cecilia", "Cecilia Lorei", "Wind, Support"], ["hugie", "Hugie Hermond", "Ice, Rupture"]].map(([id, name, about]) => (
      { id, version: "3.5", start: "2027-01-13T03:00Z", end: "2027-02-23T14:59", estimated: true,
        note: "The agent is official. The rank, phase and dates aren't announced.", items: [{ id, name, pool: "character", about }] })),
  ],
  // Where each income number was read. `src` below names one of these.
  sources: {
    u7buy: ["U7BUY, a community estimate", "https://www.u7buy.com/blog/zenless-zone-zero-3-4-polychrome-count/"],
    farming: ["TimeSaver", "https://timesaver.gg/blog/zzz-polychrome-farming"],
    timesaver: ["TimeSaver, quoting the 3.4 notices", "https://timesaver.gg/blog/zzz-3-5"],
  },
  income: {
    versionEnd: "2027-01-12T22:00Z",
    versionDays: 42,
    recurring: [
      { id: "daily", label: "Daily Errands", src: "u7buy", jade: 60, every: "day", on: true },
      { id: "weekly", label: "Hollow Zero bounties", src: "farming", jade: 160, every: "week", on: true },
      { id: "ridu", label: "Ridu Weekly", src: "farming", jade: 60, every: "week", on: true },
      { id: "shop", label: "Signal Shop tapes", src: "u7buy", passes: 5, every: "month", on: true },
      { id: "membership", label: "Inter-Knot Membership (paid)", src: "u7buy", jade: 90, every: "day", on: false },
    ],
    modesWere: 3240,
    modes: [
      { id: "shiyu", record: "shiyu-defense", name: "Shiyu Defense", src: "farming", reset: "2026-09-18", every: 14, jade: 780 },
      { id: "assault", record: "deadly-assault", name: "Deadly Assault", src: "farming", reset: "2026-09-11", every: 14, jade: 300 },
    ],
    version: "3.4",
    // `event`: goes once the player's own events are imported, see events.js.
    oneOff: [
      { id: "34-tapes", label: "Login tapes", src: "timesaver", passes: 10 },
      { id: "34-gifts", label: "Thank-you gifts and check-ins", src: "u7buy", jade: 2320 },
      { id: "34-dreamscape", label: "Dreamscape: No Return event", src: "u7buy", event: true, jade: 800 },
      { id: "34-hotspot", label: "Hotspot Chase event", src: "u7buy", event: true, jade: 360 },
      { id: "34-small", label: "Four smaller events", src: "u7buy", event: true, note: "Four events at 300 each.", jade: 1200 },
      { id: "34-mail", label: "Maintenance and bug-fix mail", src: "timesaver", jade: 600 },
      { id: "34-trials", label: "Agent trials and training", src: "u7buy", jade: 100 },
      { id: "34-codes", label: "3.5 livestream codes, from Dec 30", src: "u7buy", note: "The source gives 300 for the last codes. The new ones aren't out yet.", jade: 300, from: "2026-12-30T11:30Z", on: true },
      { id: "34-fund", label: "New Eridu City Fund (paid)", src: "u7buy", jade: 1480 },
    ],
    later: { jade: 3500, passes: 10 },
  },
  history: {
    stardb: { path: "zzz/signals", page: "https://stardb.gg/en/zzz/signal-import", top: S_RANK,
      pools: { character: "character", w_engine: "wEngine", exclusive_rescreening: "rescreening", w_engine_reverberation: "reverberation", standard: "standard" } },
    official: {
      short: "signal", title: "Zenless Zone Zero",
      biz: "nap_global", param: "real_gacha_type", types: ["2", "3", "102", "103", "1"], reach: "about the last 6 months",
      log: "miHoYo\\ZenlessZoneZero\\Player*.log", folder: "ZenlessZoneZero_Data", open: "the records page in Signal Search",
      url: "https://public-operation-nap-sg.hoyoverse.com/common/gacha_record/api/getGachaLog",
    },
    shared: {
      game: "nap", top: S_RANK,
      pools: { 2: "character", 3: "wEngine", 102: "rescreening", 103: "reverberation", 1: "standard",
        2001: "character", 3001: "wEngine", 12001: "rescreening", 13001: "reverberation", 1001: "standard" },
      // The second digit of a W-Engine's number is its rank: 4 for S, 3 for A, 2 for B.
      stars: (id) => (/^1[2-4]\d{3}$/.test(id) ? Number(id[1]) : 0),
    },
    // Rescreening channels have their own guarantee rules, so only counts are shown.
    noContest: ["standard", "rescreening", "reverberation"],
    extra: { standard: "Stable Channel", rescreening: "Exclusive Rescreening", reverberation: "W-Engine Reverberation" },
    standard: [
      ...["1021", "1041", "1101", "1141", "1181", "1211", "14102", "14104", "14110", "14114", "14118", "14121"].map((id) => ({ id })),
      ...[["1071", "14107", ["2024-09-24", "2024-10-17"], ["2025-06-05", "2025-07-16"]],
        ["1221", "14122", ["2024-11-05", "2024-11-28"], ["2025-08-05", "2025-09-04"]],
        ["1241", "14124", ["2024-07-23", "2024-08-14"], ["2025-04-01", "2025-04-23"]],
      ].flatMap(([agent, engine, ...featured]) => [{ id: agent, featured }, { id: engine, featured }]),
    ],
  },
};
