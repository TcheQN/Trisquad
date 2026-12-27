// A character's weapon and artifacts in one compact shape, from either import:
//   { weapon: { id, name, rarity, level, rank }, relics: [{ set, slot, name, level, rarity, main, subs }], talents, raised, sheet }
// The planner's shared parts call artifacts `relics`. `main` is [stat, value]
// and each sub is [stat, value, rolls]. Values are text, as the game shows them.
// `talents` is [Normal Attack, Skill, Burst], and `raised` is true when it
// includes the levels that Constellations add. `sheet` holds final stats, from
// HoYoLAB only. An import may lack all but the weapon.
import { CHARACTERS } from "./people.js";
import { SETS, WEAPONS } from "./gear-names.js";

export const SLOTS = [null, "Flower", "Plume", "Sands", "Goblet", "Circlet"];
/** Both sites use the game's numbers for stats: [name, whether it is a percentage]. */
const STATS = {
  2: ["HP", false], 3: ["HP", true], 5: ["ATK", false], 6: ["ATK", true], 8: ["DEF", false], 9: ["DEF", true],
  20: ["CRIT Rate", true], 22: ["CRIT DMG", true], 23: ["Energy Recharge", true], 26: ["Healing Bonus", true], 28: ["Elemental Mastery", false],
  30: ["Physical DMG", true], 40: ["Pyro DMG", true], 41: ["Electro DMG", true], 42: ["Hydro DMG", true], 43: ["Dendro DMG", true], 44: ["Anemo DMG", true], 45: ["Geo DMG", true], 46: ["Cryo DMG", true],
  2000: ["HP", false], 2001: ["ATK", false], 2002: ["DEF", false],
};
/** Enka names artifact stats instead. */
const NAMES = {
  HP: 2, HP_PERCENT: 3, ATTACK: 5, ATTACK_PERCENT: 6, DEFENSE: 8, DEFENSE_PERCENT: 9, CRITICAL: 20, CRITICAL_HURT: 22, CHARGE_EFFICIENCY: 23, HEAL_ADD: 26, ELEMENT_MASTERY: 28,
  PHYSICAL_ADD_HURT: 30, FIRE_ADD_HURT: 40, ELEC_ADD_HURT: 41, WATER_ADD_HURT: 42, GRASS_ADD_HURT: 43, WIND_ADD_HURT: 44, ROCK_ADD_HURT: 45, ICE_ADD_HURT: 46,
};
const PIECES = { EQUIP_BRACER: 1, EQUIP_NECKLACE: 2, EQUIP_SHOES: 3, EQUIP_RING: 4, EQUIP_DRESS: 5 };

export const setName = (id) => SETS[id]?.name || `Set ${id}`;
const weaponOf = (id, level, rank, more = {}) => ({ id: Number(id), name: WEAPONS[id]?.name || more.name || "Weapon", rarity: WEAPONS[id]?.rarity || Number(more.rarity) || 0, level: Number(level) || 0, rank: Number(rank) || 1 });

/** The planner's character for a game number. The Traveler's depends on the element. */
export function characterOf(avatar, { element, skills = [] } = {}) {
  const n = Number(avatar) === 10000007 ? 10000005 : Number(avatar), all = CHARACTERS.filter((c) => c.avatar === n);
  if (all.length < 2) return all[0] || null;
  return all.find((c) => c.element === element) || all.find((c) => skills.some((id) => c.skills[0] === id || c.skills[3] === id)) || null;
}

/** Characters the planner leaves out on purpose. They fight with any element, and the damage formulas don't have them. */
const LEFT_OUT = { 10000117: "Manekin", 10000118: "Manekina" };
/** What an import says about characters it couldn't add, by their numbers. Empty when there are none. */
export function missing(numbers) {
  const join = (a) => (a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} and ${a.at(-1)}`), on = numbers.map((n) => LEFT_OUT[n]).filter(Boolean), odd = numbers.filter((n) => !LEFT_OUT[n]);
  return [on.length && `${join(on)} ${on.length === 1 ? "was" : "were"} left out on purpose, because the planner has no damage formulas for ${on.length === 1 ? "this character" : "them"}.`,
    odd.length && `The planner doesn't know ${odd.length === 1 ? "the character with number" : "the characters with numbers"} ${join(odd)} yet, probably because ${odd.length === 1 ? "it's" : "they're"} newer than this version.`].filter(Boolean).join(" ");
}

/** Complete set effects, such as ["4-piece Gladiator's Finale"]. */
export function activeSets(relics = []) {
  const count = {};
  for (const r of relics) count[r.set] = (count[r.set] || 0) + 1;
  return Object.entries(count).filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).map(([id, n]) => `${n >= 4 ? 4 : 2}-piece ${setName(id)}`);
}

/* ---------- HoYoLAB ---------- */

// HoYoLAB's set numbers put a 2 before and a 1 after the game's, such as 2150011 for 15001.
const setOf = (set) => { const n = Number(/^2(\d{5})\d$/.exec(String(set?.id))?.[1] || set?.id); return SETS[n] ? n : Number(Object.keys(SETS).find((k) => SETS[k].name === set?.name)) || n || 0; };
const text = (v) => String(v ?? "").replace(/,/g, "");
const fromProp = (p) => { const s = STATS[p?.property_type]; return s && p.value !== undefined ? [s[0], text(p.value)] : null; };

/** The weapon alone, from the character list. */
export const weaponFromHoyolab = (w) => (w?.id ? weaponOf(w.id, w.level, w.affix_level, w) : null);

/** One entry of a character's details, which has everything. */
export function gearFromHoyolab(d, character, raised = false) {
  const relics = (d.relics || []).filter((r) => r.pos >= 1 && r.pos <= 5).map((r) => ({
    set: setOf(r.set), slot: Number(r.pos), name: r.name || "", level: Number(r.level) || 0, rarity: Number(r.rarity) || 0, main: fromProp(r.main_property),
    subs: (r.sub_property_list || []).map((p) => { const s = fromProp(p); return s && [...s, Number(p.times) + 1 || 1]; }).filter(Boolean),
  }));
  const level = (id) => Number((d.skills || []).find((s) => Number(s.skill_id) === id)?.level) || 0;
  const talents = [Math.max(level(character.skills[0]), level(character.skills[3])), level(character.skills[1]), level(character.skills[2])];
  const sheet = Object.fromEntries((d.properties || []).map((p) => [STATS[p.property_type]?.[0], text(p.final)]).filter(([k, v]) => k && v && !/^0(\.0+)?%?$/.test(v)));
  return { weapon: weaponFromHoyolab(d.weapon), relics, ...(talents.every(Boolean) ? { talents, raised } : {}), ...(Object.keys(sheet).length ? { sheet } : {}) };
}

/** Whether HoYoLAB's talent levels include what Constellations add. Only then can one be above 10. */
export const levelsRaised = (details = []) => details.some((d) => { const c = characterOf(d.id, d); return c && (d.skills || []).some((s) => c.skills.slice(1, 3).includes(Number(s.skill_id)) && Number(s.level) > 10); });

/* ---------- Enka.Network ---------- */

const write = (name, value) => { const s = STATS[NAMES[String(name).replace("FIGHT_PROP_", "")]]; return s ? [s[0], s[1] ? `${Math.round(value * 10) / 10}%` : String(Math.round(value))] : null; };

/** One entry of a public showcase. */
export function gearFromEnka(a, character) {
  let weapon = null;
  const relics = [];
  for (const e of a.equipList || []) {
    if (e.weapon) { weapon = weaponOf(e.itemId, e.weapon.level, (Object.values(e.weapon.affixMap || {})[0] ?? 0) + 1, { rarity: e.flat?.rankLevel }); continue; }
    const slot = PIECES[e.flat?.equipType], main = e.flat?.reliquaryMainstat;
    if (!e.reliquary || !slot) continue;
    relics.push({ set: Number(e.flat.setId) || 0, slot, name: "", level: (e.reliquary.level || 1) - 1, rarity: e.flat.rankLevel || 0, main: main ? write(main.mainPropId, main.statValue) : null,
      subs: (e.flat.reliquarySubstats || []).map((p) => { const s = write(p.appendPropId, p.statValue); return s && [...s, 1]; }).filter(Boolean) });
  }
  relics.sort((x, y) => x.slot - y.slot);
  const levels = a.skillLevelMap || {}, talents = [levels[character.skills[0]] ?? levels[character.skills[3]], levels[character.skills[1]], levels[character.skills[2]]];
  return { weapon, relics, ...(talents.every(Boolean) ? { talents, raised: false } : {}) };
}
