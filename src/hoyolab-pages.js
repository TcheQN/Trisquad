// The HoYoLAB pages the planner uses. The addresses are the site's own and hold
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
export const pageUrl = (page) => RECORDS + page.hash;

/** Each game's records on HoYoLAB. The planner reads only Star Rail's. */
export const HOME = {
  hsr: `${RECORDS}#/hsr`,
  zzz: "https://act.hoyolab.com/app/zzz-game-record/index.html#/zzz",
  genshin: "https://act.hoyolab.com/app/community-game-records-sea/index.html#/ys",
};

/** Raised when the bookmark changes enough that people need to make it again. */
export const BOOKMARK = 2;
