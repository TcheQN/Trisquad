// The HoYoLAB pages the planner uses, for each game. The addresses are the site's own and hold
// nothing about an account: whoever is signed in sees their own records.
export const RECORDS = "https://act.hoyolab.com/app/community-game-records-sea/rpg/index.html";

/** `key` is what the bookmark files the page's answer under. `mode` is the planner's id for it. */
export const PAGES = [
  { key: "avatars", name: "Characters", hash: "#/hsr/role/all" },
  { key: "challenge", name: "Memory of Chaos", hash: "#/hsr/forgotten_hall", mode: "memory-of-chaos" },
  { key: "challenge_story", name: "Pure Fiction", hash: "#/hsr/forgotten_hall/story", mode: "pure-fiction" },
  { key: "challenge_boss", name: "Apocalyptic Shadow", hash: "#/hsr/forgotten_hall/boss", mode: "apocalyptic-shadow" },
  { key: "challenge_peak", name: "Anomaly Arbitration", hash: "#/hsr/arbitration/current", mode: "anomaly-arbitration" },
];

const GENSHIN = "https://act.hoyolab.com/app/community-game-records-sea/index.html";
/** The list has no artifacts. `each` shows one character's, with everyone's picture above to press (the site's own code, read 2026-12-27). */
export const GENSHIN_PAGES = [
  { key: "avatars", name: "Characters", hash: "#/ys/role/all", each: "#/ys" },
  { key: "spiral_abyss", name: "Spiral Abyss", hash: "#/ys/abyss", mode: "spiral-abyss" },
  { key: "role_combat", name: "Imaginarium Theater", hash: "#/ys/role-combat", mode: "imaginarium-theater" },
  { key: "hard_challenge", name: "Stygian Onslaught", hash: "#/ys/challenge", mode: "stygian-onslaught" },
];
const ZENLESS = "https://act.hoyolab.com/app/zzz-game-record/index.html";
/**
 * The list has no gear, so the bookmark also opens each agent's own page, `each`. Both
 * addresses are in the site's own code, read 2026-12-27, and both need `?role_id=…&server=…`
 * after them, which the bookmark adds from the page itself.
 */
export const ZENLESS_PAGES = [
  { key: "avatars", name: "Agents", hash: "#/zzz/roles/all", each: "#/zzz/roles/{id}/detail" },
  { key: "shiyu", name: "Shiyu Defense", hash: "#/zzz/challenge/all", mode: "shiyu-defense" },
  { key: "assault", name: "Deadly Assault", hash: "#/zzz/memory", mode: "deadly-assault" },
  // On the page the records open on, which loads them before the bookmark is pressed. So it comes last.
  { key: "events", name: "Events", hash: "#/zzz" },
];
/** Every game the bookmark reads. `first` is the page its records open on. */
export const SITES = [
  { id: "hsr", name: "Star Rail", records: RECORDS, first: "#/hsr", pages: PAGES },
  { id: "genshin", name: "Genshin", records: GENSHIN, first: "#/ys", pages: GENSHIN_PAGES },
  { id: "zzz", name: "Zenless", records: ZENLESS, first: "#/zzz", pages: ZENLESS_PAGES },
];
export const pageUrl = (page) => SITES.find((s) => s.pages.includes(page)).records + page.hash;

/** Each game's records on HoYoLAB. */
export const HOME = {
  hsr: `${RECORDS}#/hsr`,
  zzz: `${ZENLESS}#/zzz`,
  genshin: `${GENSHIN}#/ys`,
};

/** Raised when the bookmark changes enough that people need to make it again. */
export const BOOKMARK = 8;
