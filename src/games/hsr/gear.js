// Light cones and relics in one compact shape, from either import:
//   { cone: { id, name, level, rank }, relics: [{ set, slot, name, level, rarity, main, subs }], sheet }
// `main` is [stat, value] and each sub is [stat, value, rolls]. Values are text,
// written as the game shows them. `sheet` holds final stats, from HoYoLAB only.
// `ex` is true when the upgrade beyond eidolons is unlocked, also from HoYoLAB only.
import { CONES, SETS } from "./gear-names.js";

export const SLOTS = [null, "Head", "Hands", "Body", "Feet", "Sphere", "Rope"];
const EL = ["Physical", "Fire", "Ice", "Lightning", "Wind", "Quantum", "Imaginary"];

// HoYoLAB numbers each stat.
const BY_NUMBER = {
  1: "HP", 2: "ATK", 3: "DEF", 4: "SPD", 5: "CRIT Rate", 6: "CRIT DMG", 7: "Healing Boost", 9: "Energy Regen", 10: "Effect Hit Rate", 11: "Effect RES",
  27: "HP", 29: "ATK", 31: "DEF", 32: "HP", 33: "ATK", 34: "DEF", 51: "SPD", 52: "CRIT Rate", 53: "CRIT DMG", 54: "Energy Regen",
  55: "Healing Boost", 56: "Effect Hit Rate", 57: "Effect RES", 58: "Break Effect", 59: "Break Effect", 71: "Elation", 72: "Elation",
  ...Object.fromEntries(EL.map((el, i) => [12 + i * 2, `${el} DMG`])),
};
// Enka uses the game's own names.
const BY_NAME = [
  [/^HP/, "HP"], [/^Attack/, "ATK"], [/^Defence/, "DEF"], [/^Speed/, "SPD"], [/^CriticalChance/, "CRIT Rate"], [/^CriticalDamage/, "CRIT DMG"],
  [/^BreakDamage/, "Break Effect"], [/^SPRatio/, "Energy Regen"], [/^HealRatio/, "Healing Boost"], [/^StatusProbability/, "Effect Hit Rate"],
  [/^StatusResistance/, "Effect RES"], [/^(Elation|Joy)/, "Elation"],
  ...EL.map((el) => [new RegExp(`^${el === "Lightning" ? "Thunder" : el}AddedRatio`), `${el} DMG`]),
];

export const setName = (id) => SETS[id] || `Set ${id}`;
/** A relic number such as 61301 is rarity, set and slot. */
function split(id) {
  const m = /^\d(\d{3})(\d)$/.exec(String(id));
  return m && m[2] >= 1 && m[2] <= 6 ? { set: Number(m[1]), slot: Number(m[2]) } : null;
}

export function gearFromHoyolab(a) {
  const stat = (p) => BY_NUMBER[p?.property_type];
  const relics = [...(a.relics || []), ...(a.ornaments || [])].map((r) => {
    const at = split(r.id);
    if (!at) return null;
    return {
      ...at, name: r.name || "", level: Number(r.level) || 0, rarity: Number(r.rarity) || 0, icon: r.icon,
      main: stat(r.main_property) ? [stat(r.main_property), String(r.main_property.value)] : null,
      subs: (r.properties || []).filter(stat).map((p) => [stat(p), String(p.value), Number(p.times) || 1]),
    };
  }).filter(Boolean);
  const e = a.equip;
  const cone = e?.id ? { id: e.id, name: e.name || CONES[e.id] || "Light cone", level: Number(e.level) || 0, rank: Number(e.rank) || 1, icon: e.icon } : null;
  const sheet = Object.fromEntries((a.properties || []).filter((p) => stat(p) && p.final && !/^0(\.0+)?%?$/.test(p.final)).map((p) => [stat(p), String(p.final)]));
  // Some characters have one upgrade beyond their eidolons.
  const ex = (a.ex_ranks || []).some((r) => r?.is_unlocked) || undefined;
  return relics.length || cone || Object.keys(sheet).length ? { cone, relics, sheet, ex } : null;
}

export function gearFromEnka(a) {
  const write = (p) => {
    const name = BY_NAME.find(([re]) => re.test(p.type))?.[1];
    if (!name) return null;
    const flat = /Delta$/.test(p.type);
    return [name, flat ? String(Math.floor(p.value + 1e-6)) : `${(Math.floor(p.value * 1000 + 1e-6) / 10).toFixed(1)}%`];
  };
  const relics = (a.relicList || []).map((r) => {
    const at = split(r.tid);
    if (!at) return null;
    const [main, ...subs] = r._flat?.props || [];
    return {
      ...at, name: "", level: r.level || 0, rarity: Math.max(2, Number(String(r.tid)[0]) - 1), main: main ? write(main) : null,
      subs: subs.map((p, i) => { const s = write(p); return s && [...s, r.subAffixList?.[i]?.cnt || 1]; }).filter(Boolean),
    };
  }).filter(Boolean);
  const e = a.equipment;
  const cone = e?.tid ? { id: e.tid, name: CONES[e.tid] || "Light cone", level: e.level || 0, rank: e.rank || 1 } : null;
  return relics.length || cone ? { cone, relics } : null;
}

/** Complete set effects, such as ["4-piece Musketeer of Wild Wheat"]. */
export function activeSets(relics = []) {
  const count = {};
  for (const r of relics) count[r.set] = (count[r.set] || 0) + 1;
  return Object.entries(count).filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).map(([id, n]) => `${n >= 4 ? 4 : 2}-piece ${setName(id)}`);
}
