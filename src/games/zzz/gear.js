// An agent's W-Engine and Drive Discs in the compact shape the other games use:
//   { weapon: { id, name, rarity, level, rank }, relics: [{ set, slot, name, level, rarity, main, subs }], skills, core }
// The planner's shared parts call Drive Discs `relics`. `main` is [stat, value]
// and each sub is [stat, value, rolls]. Values are text, as the game shows them.
// `rank` is the W-Engine's phase. `skills` holds levels as the showcase gives them,
// without the 2 that Mindscapes 3 and 5 each add. `core` is 0 to 6, for none to F.
import { SETS, W_ENGINES } from "./gear-names.js";

export const SLOTS = [null, "Disc 1", "Disc 2", "Disc 3", "Disc 4", "Disc 5", "Disc 6"];
/** The game's stat numbers without their last two digits. The rest says whether it is base, a percentage or flat. */
const STATS = {
  111: "HP", 121: "ATK", 122: "Impact", 131: "DEF", 201: "CRIT Rate", 211: "CRIT DMG", 231: "PEN Ratio", 232: "PEN", 305: "Energy Regen", 312: "Anomaly Proficiency", 314: "Anomaly Mastery",
  315: "Physical DMG", 316: "Fire DMG", 317: "Ice DMG", 318: "Electric DMG", 319: "Ether DMG", 323: "Wind DMG",
};
/** These are percentages whatever the ending. */
const SHARES = new Set([201, 211, 231, 315, 316, 317, 318, 319, 323]);
/** What a disc's main stat gains with each level, by rarity. */
const GROWTH = { 5: 0.2, 4: 0.25, 3: 0.3 };
const SKILLS = { 0: "basic", 1: "special", 2: "dodge", 3: "chain", 6: "assist" };

export const setName = (id) => SETS[id]?.name || `Set ${id}`;

/** Complete set effects, such as ["4-piece Woodpecker Electro"]. */
export function activeSets(relics = []) {
  const count = {};
  for (const r of relics) count[r.set] = (count[r.set] || 0) + 1;
  return Object.entries(count).filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).map(([id, n]) => `${n >= 4 ? 4 : 2}-piece ${setName(id)}`);
}

/** Enka sends percentages in hundredths, such as 480 for 4.8%. */
function write(id, value) {
  const kind = Math.floor(id / 100), share = SHARES.has(kind) || id % 10 === 2;
  return STATS[kind] ? [STATS[kind], share ? `${Math.round(value / 10) / 10}%` : String(Math.floor(value))] : null;
}

/** A disc's number holds its set, rarity and slot: 32544 is set 32500, S-Rank, slot 4. */
function disc({ Slot: slot, Equipment: e }) {
  const rarity = Math.floor(e.Id / 10) % 10 + 1, level = Number(e.Level) || 0, main = e.MainPropertyList?.[0];
  return {
    set: Math.floor(e.Id / 100) * 100, slot: Number(slot), name: "", level, rarity,
    // Rounded first, because 0.2 × 15 isn't exact in a computer.
    main: main ? write(main.PropertyId, Math.floor(Number((main.PropertyValue * (1 + level * (GROWTH[rarity] || 0))).toFixed(4)))) : null,
    subs: (e.RandomPropertyList || []).map((p) => { const s = write(p.PropertyId, p.PropertyValue * p.PropertyLevel); return s && [...s, p.PropertyLevel]; }).filter(Boolean),
  };
}

/** One agent of a public showcase. */
export function gearFromEnka(a) {
  const w = a.Weapon, known = W_ENGINES[w?.Id];
  return {
    weapon: w?.Id ? { id: w.Id, name: known?.name || "W-Engine", rarity: known?.rarity || 0, level: Number(w.Level) || 0, rank: Number(w.UpgradeLevel) || 1 } : null,
    relics: (a.EquippedList || []).filter((x) => x.Slot >= 1 && x.Slot <= 6 && x.Equipment?.Id).map(disc).sort((x, y) => x.slot - y.slot),
    skills: Object.fromEntries((a.SkillLevelList || []).filter((s) => SKILLS[s.Index]).map((s) => [SKILLS[s.Index], Number(s.Level) || 1])),
    core: Number(a.CoreSkillEnhancement) || 0,
  };
}

/* ---------- HoYoLAB ---------- */

const LETTERS = { S: 5, A: 4, B: 3 }, text = (v) => String(v ?? "").replaceAll(",", "");
/** HoYoLAB writes values out, such as { property_id: 12102, base: "9%", level: 3 }. */
const named = (p) => { const name = STATS[Math.floor(Number(p?.property_id) / 100)]; return name && text(p.base) ? [name, text(p.base)] : null; };
/** Skills other than the Core Skill, which has the type 5 and levels 1 to 7. */
const skillsOf = (a) => (a.skills || []).filter((s) => SKILLS[s.skill_type]);
/** Mindscapes 3 and 5 raise skills by 2 each. HoYoLAB doesn't say if it counts that, but no skill passes 12 without it. */
export const levelsRaised = (agents = []) => agents.some((a) => skillsOf(a).some((s) => Number(s.level) > 12));

/** One agent's own page on HoYoLAB. `raised`: levelsRaised() of the whole import. */
export function gearFromHoyolab(a, raised = levelsRaised([a])) {
  const w = a.weapon, extra = raised ? 2 * (Number(a.rank) >= 3) + 2 * (Number(a.rank) >= 5) : 0;
  return {
    weapon: w?.id ? { id: Number(w.id), name: w.name || W_ENGINES[w.id]?.name || "W-Engine", rarity: W_ENGINES[w.id]?.rarity || LETTERS[w.rarity] || 0, level: Number(w.level) || 0, rank: Number(w.star) || 1 } : null,
    relics: (a.equip || []).filter((e) => e?.id).map((e) => ({
      set: Number(e.equip_suit?.suit_id) || Math.floor(Number(e.id) / 100) * 100, slot: Number(e.equipment_type) || Number(e.id) % 10, name: "", level: Number(e.level) || 0, rarity: LETTERS[e.rarity] || 0,
      main: named(e.main_properties?.[0]), subs: (e.properties || []).map((p) => { const s = named(p); return s && [...s, Number(p.level) || 1]; }).filter(Boolean),
    })).sort((x, y) => x.slot - y.slot),
    skills: Object.fromEntries(skillsOf(a).map((s) => [SKILLS[s.skill_type], Math.max(1, (Number(s.level) || 1) - extra)])),
    core: Math.max(0, (Number((a.skills || []).find((s) => Number(s.skill_type) === 5)?.level) || 1) - 1),
  };
}
