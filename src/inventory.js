// What the inventory page lists, and how it filters and orders it. No page code here, so tests can use it.
import { relicPool } from "./best-relics-ui.js";
import { aboutWeapon } from "./weapon-list.js";

const plain = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[^\p{L}\p{N}]/gu, "");
const weaponOf = (r) => r?.gear?.cone || r?.gear?.weapon || null;
/** A stat's name, with a % for the ones that also exist as a plain number. */
export const statKey = ([name, value]) => (["HP", "ATK", "DEF"].includes(name) && /%$/.test(value) ? `${name}%` : name);
const number = (v) => Number.parseFloat(String(v).replaceAll(",", "")) || 0;
/** A piece's substat as a number, or 0. */
export const subOf = (r, key) => { const s = (r.subs || []).find((x) => statKey(x) === key); return s ? number(s[1]) : 0; };
/** CRIT value of the substats: CRIT Rate counts double, as it takes half as much from each upgrade. */
export const critValue = (r) => Math.round((subOf(r, "CRIT Rate") * 2 + subOf(r, "CRIT DMG")) * 10) / 10;

/** Characters the player never takes gear from. Saved as state.kept: { "game:id": true }. */
export const keptIds = (state, gameId) => new Set(Object.keys(state.kept ||= {}).filter((k) => k.startsWith(`${gameId}:`)).map((k) => k.slice(gameId.length + 1)));

/** This game's saved characters, by id. */
export const rosterOf = (state, gameId) => Object.fromEntries(Object.entries(state.roster).filter(([k]) => k.startsWith(`${gameId}:`)).map(([k, v]) => [k.slice(gameId.length + 1), v]));

/** Every character: [{ c, r, weapon, pieces }]. With `others`, also the ones the player doesn't have, without an `r`. */
export const characters = (roster, all, others = false) => [
  ...Object.entries(roster).map(([id, r]) => ({ c: all.find((c) => c.id === id), r, weapon: weaponOf(r), pieces: r.gear?.relics || [] })).filter((x) => x.c),
  ...(others ? all.filter((c) => !roster[c.id]).map((c) => ({ c, r: null, weapon: null, pieces: [] })) : []),
];

/**
 * Every weapon: [{ id, name, level, rank, rarity, type, owner, worn, n }]. Worn ones come from the characters.
 * `saved` are the ones from a scanner's file. The ones worn there are usually the same, so they count only when no character has them.
 */
export function weapons(roster, saved = [], gameId) {
  const full = (w) => { const about = aboutWeapon(gameId, w.id); return { ...w, name: w.name || about.name || "Unknown", rarity: about.rarity || w.rarity || 0, type: about.type, level: Number(w.level) || 0, rank: Number(w.rank) || 1 }; };
  const out = Object.entries(roster).map(([owner, r]) => weaponOf(r) && { ...full(weaponOf(r)), owner, worn: true, n: 1 }).filter(Boolean), left = new Map();
  for (const w of out) left.set(String(w.id), (left.get(String(w.id)) || 0) + 1);
  for (const w of saved) {
    const same = w.worn ? Math.min(w.n || 1, left.get(String(w.id)) || 0) : 0;
    if (same) left.set(String(w.id), left.get(String(w.id)) - same);
    if ((w.n || 1) > same) out.push({ ...full(w), owner: null, n: (w.n || 1) - same });
  }
  return out;
}

/** Every relic, artifact or Drive Disc: [{ ...relic, owner }]. One that is worn and also in a scan counts once. */
export const pieces = (roster, spare = []) => relicPool({ id: null, who: "all", roster, spare, busy: new Set() });

const hasSub = (x, k) => (x.subs || []).some((s) => statKey(s) === k);
const some = (list, v) => !list?.length || list.includes(v);
const whose = (f, x) => (!f.by || x.owner === f.by) && (!f.who || (f.who === "spare" ? !x.owner && !x.worn : !!x.owner || !!x.worn));
/** `f` holds the picked filters. A piece needs every substat in `subs`, and at least one of those in `any`. Empty ones let everything through. */
export const FILTERS = {
  characters: (x, f, g) => (!f.text || plain(x.c.name).includes(plain(f.text))) && some(f.rarity, x.c.rarity) && some(f.element, x.c.element) && some(f.type, g.typeOf(x.c)) && some(f.role, g.roleOf(x.c)) &&
    (!f.gear || (!!x.r && (f.gear === "weapon" ? !x.weapon : f.gear === "pieces" ? x.pieces.length < g.gear.slots.length - 1 : x.weapon && x.pieces.length >= g.gear.slots.length - 1))),
  weapons: (x, f) => (!f.text || plain(x.name).includes(plain(f.text))) && some(f.rarity, x.rarity) && some(f.type, x.type) && whose(f, x),
  gear: (x, f) => (!f.set || String(x.set) === f.set) && some(f.slot, x.slot) && some(f.rarity, x.rarity) && (!f.main || statKey(x.main) === f.main) && (f.subs || []).every((k) => hasSub(x, k)) && (!f.any?.length || f.any.some((k) => hasSub(x, k))) && whose(f, x) &&
    (!f.level || (f.level === "max" ? x.level >= f.max(x) : f.level === "zero" ? !x.level : x.level > 0 && x.level < f.max(x))),
};
/** The value each order goes by. Text goes A to Z, and numbers go from high to low. */
export function orderBy(key, g) {
  const by = {
    name: (x) => x.c?.name || x.name, level: (x) => x.r?.level ?? x.level ?? 0, rank: (x) => x.r?.eidolon ?? x.rank ?? 0, rarity: (x) => x.c?.rarity ?? x.rarity ?? 0,
    set: (x) => g.gear.setName(x.set), crit: critValue, count: (x) => x.n || 1,
  };
  return by[key] || (key.startsWith("sub:") ? (x) => subOf(x, key.slice(4)) : by.level);
}
/** A sorted copy. Equal ones go by rarity, level and name, so the list never jumps around. */
export function sorted(list, key, up, g) {
  const v = orderBy(key, g), name = (x) => x.c?.name || x.name || g.gear.setName(x.set), num = (k) => (a, b) => orderBy(k, g)(b) - orderBy(k, g)(a);
  const main = (a, b) => { const p = v(a), q = v(b); return typeof p === "string" ? p.localeCompare(q) : q - p; };
  return [...list].sort((a, b) => (up ? -1 : 1) * main(a, b) || num("rarity")(a, b) || num("level")(a, b) || name(a).localeCompare(name(b)) || (a.slot || 0) - (b.slot || 0));
}
