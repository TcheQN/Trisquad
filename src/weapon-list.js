// Weapons by the game's own number, for every game, and the ones a scanner's file holds. No page code here.
// A saved weapon is { id, name, level, rank, rarity, worn, n }, where `n` counts equal ones.
import { CONES } from "./games/hsr/gear-names.js";
import { WEAPONS } from "./games/genshin/gear-names.js";
import { W_ENGINES } from "./games/zzz/gear-names.js";
import { norm } from "./scan-text.js";

/** Star Rail numbers light cones by rarity. */
const CONE_STARS = { 20: 3, 21: 4, 22: 4, 23: 5, 24: 5 };
const byKey = (list, name) => new Map(Object.entries(list).map(([id, w]) => [norm(w[name]), id]));
const GENSHIN_KEYS = byKey(WEAPONS, "key"), ZENLESS_KEYS = byKey(W_ENGINES, "name");

/** What is known about a weapon from its number: { name, rarity, type }. Unknown parts are missing. */
export function aboutWeapon(gameId, id) {
  if (gameId === "hsr") return CONES[id] ? { name: CONES[id], rarity: CONE_STARS[String(id).slice(0, 2)] } : { rarity: CONE_STARS[String(id).slice(0, 2)] };
  const w = (gameId === "zzz" ? W_ENGINES : WEAPONS)[id];
  return w ? { name: w.name, rarity: w.rarity, type: w.type || w.specialty } : {};
}

const READ = {
  hsr: (w) => [CONES[w.id] ? w.id : null, w.superimposition],
  genshin: (w) => [GENSHIN_KEYS.get(norm(w.key)), w.refinement],
  zzz: (w) => [ZENLESS_KEYS.get(norm(w.key)), w.phase],
};
/** The weapons of a scanner's file, with equal ones counted together: { weapons, unknown: [name] }. */
export function readWeapons(gameId, items = []) {
  const found = new Map(), unknown = [];
  for (const item of Array.isArray(items) ? items : []) {
    if (!item || typeof item !== "object") continue;
    const [id, rank] = READ[gameId](item), level = Number(item.level);
    if (!id || !(level >= 1)) { unknown.push(String(item.name || item.key || "A weapon").slice(0, 60)); continue; }
    const w = { id: Number(id), name: aboutWeapon(gameId, id).name, level, rank: Math.min(5, Math.max(1, Number(rank) || 1)), rarity: aboutWeapon(gameId, id).rarity, worn: !!item.location };
    const key = [w.id, w.level, w.rank, w.worn].join(), same = found.get(key);
    if (same) same.n++; else found.set(key, { ...w, n: 1 });
  }
  return { weapons: [...found.values()], unknown };
}
/** The weapons the player ticked as theirs, plus the ones from a scanner's file: { "game:id": rank }, as `state.bag`. */
export function bagOf(state) {
  const bag = {};
  for (const [gameId, list] of Object.entries(state.weapons || {})) for (const w of list) { const k = `${gameId}:${w.id}`; bag[k] = Math.max(bag[k] || 0, w.rank); }
  for (const [k, rank] of Object.entries(state.bag || {})) bag[k] = Math.max(bag[k] || 0, Number(rank) || 0);
  return bag;
}
export const countWeapons = (list) => list.reduce((n, w) => n + (w.n || 1), 0);
