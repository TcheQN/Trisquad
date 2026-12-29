// The sets and stats to look for on each character, for the thumbs up in the inventory. A character without
// data gets no marks. tools/update-recommended.mjs says where the data comes from.
import { statKey } from "./inventory.js";
import { RECOMMENDED } from "./recommended-data.js";

/** { sets, mains: { slot: [stats] }, subs } for one character, or null. */
export const recommendedFor = (gameId, id) => RECOMMENDED[gameId]?.[id] || null;
/** What is recommended about a piece: { set, main, subs: [stats] }. Slots with one fixed main stat are never marked for it. */
export const marksOf = (rec, r) => ({
  set: !!rec?.sets.includes(Number(r.set)),
  main: !!r.main && !!rec?.mains[r.slot]?.includes(statKey(r.main)),
  subs: (r.subs || []).map(statKey).filter((k) => rec?.subs.includes(k)),
});
/** Said below the recommendations. */
export const SOURCE = {
  hsr: "These are the game's own recommendations.",
  zzz: "These are the game's own recommendations.",
  genshin: "The sets are from Genshin Builds and Paimon.moe, and the stats from miao-plugin's build weights. Your squad may need something else.",
};
/** The thumbs up. `who` is the character's name. */
export const thumb = (esc, who) => `<i class="rec" role="img" aria-label="Recommended for ${esc(who)}" title="Recommended for ${esc(who)}">👍</i>`;
