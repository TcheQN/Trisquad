// Every weapon a character could hold, against the one they have. The shared
// card src/weapons-ui.js shows the result and documents its shape. No page code here.
import * as formulas from "./formulas.js";
import { WEAPONS } from "./gear-names.js";
import { UNSAVED } from "./copy-gains.js";

/** 4-star weapons anyone can forge or get from a quest, by the engine's name. */
const CRAFTED = new Set(["PrototypeRancour", "IronSting", "AmenomaKageuchi", "SapwoodBlade", "FinaleOfTheDeep", "PrototypeArchaic", "Whiteblind", "KatsuragikiriNagamasa", "ForestRegalia", "TidalShadow", "PrototypeStarglitter", "CrescentPike", "KitainCrossSpear", "Moonpiercer", "RightfulReward", "PrototypeCrescent", "CompoundBow", "Hamayumi", "KingsSquire", "SongOfStillness", "PrototypeAmber", "MappaMare", "HakushinRing", "FruitOfFulfillment", "FlowingPurity"]);
export const forged = (w) => CRAFTED.has(w.key);
const sourceOf = (w) => (w.rarity === 5 ? "wish" : w.rarity === 3 ? "common" : forged(w) ? "forge" : "four");
const SOURCE = { wish: "5-star, from wishes", common: "3-star, a common reward", forge: "4-star you can forge", four: "4-star, from wishes, shops or events" };
const GROUP = { wish: "pull", common: "free", forge: "free", four: "check" };
const list = (names) => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`);
const at = (key, refinement) => ({ weapon: { key, level: 90, ascension: 6, refinement } });

/** See src/weapons-ui.js for `fight`, `owned` and the result. */
export async function compare({ fight, owned = new Map(), pause = async () => {} }) {
  const { member, others, target, targetName, team, bonuses, assumed } = fight;
  await formulas.load();
  await pause();
  const bench = formulas.bench(member, others, target, team, bonuses);
  if (!bench) return { reason: "The damage formulas don't cover this character yet." };
  const worn = member.gear?.weapon, info = worn && WEAPONS[worn.id], rank = worn?.rank || 1, mates = others.map((m) => m.name);
  const wearing = info ? at(info.key, rank) : { weapon: bench.input.weapon }, base = bench.score(wearing), had = bench.stats(wearing);
  if (!(base.own > 0)) return { reason: `${member.name} does no damage in this fight, so weapons can't be compared.` };
  const change = (key, r, idle = false) => { const s = bench.score(at(key, r), idle ? key : null); return { change: s.own / base.own - 1, ...(mates.length ? { teamChange: s.squad / base.squad - 1 } : {}) }; };
  const rows = [];
  let runs = 0;
  for (const [id, w] of Object.entries(WEAPONS)) {
    if (w.type !== member.weapon || w.rarity < 3) continue;
    const have = owned.get(id), source = sourceOf(w), group = have ? "owned" : GROUP[source];
    if (String(worn?.id) === id && !(have?.rank > rank)) continue;
    const r = have?.rank || 1, now = change(w.key, r), row = { id, name: w.name, rarity: w.rarity, rank: r, group, source: SOURCE[source], ...now, idle: formulas.situational(w.key) ? change(w.key, r, true).change : now.change };
    if (have?.level) row.level = have.level;
    if (have?.owner) row.owner = have.owner;
    if (r < 5 && source !== "wish") row.top = { rank: 5, change: change(w.key, 5).change };
    const er = bench.stats(at(w.key, r)).enerRech_ - had.enerRech_;
    row.notes = Math.abs(er) > 0.0005 ? [`Energy Recharge ${er > 0 ? "+" : "−"}${(Math.abs(er) * 100).toFixed(1)}%`] : [];
    rows.push(row);
    if (++runs % 2 === 0) await pause();
  }
  const next = info && rank < 5 ? { rank: rank + 1, change: change(info.key, rank + 1).change } : null;
  return {
    equipped: info ? { id: String(worn.id), name: info.name, rarity: info.rarity, rank, level: worn.level || 90, next } : null,
    basis: `${member.name}'s damage in one rotation against ${targetName}${mates.length ? `, with ${list(mates)}` : ", without teammates"}.${mates.length ? " “Squad” is everyone's damage together, which counts what a weapon gives teammates." : ""}${assumed ? ` They are ${member.name}'s usual teammates, because ${member.name} isn't in your squad.` : ""}`,
    assumes: [
      ...(assumed ? [UNSAVED] : []),
      `Every weapon counts at level 90, yours too. ${bench.assumed ? `No artifacts are saved for ${member.name}, so plain ones with suitable main stats and no set effect stand in. Import them for numbers that fit yours.` : "The artifacts stay the ones worn now. A weapon with a lot of CRIT Rate looks worse when your artifacts already have plenty."}`,
      "Situational effects count as active the whole time, with full stacks. In a fight they run out, so weapons with short effects gain less than shown. Royal weapons count at their average, because a CRIT clears their stacks, and Blackcliff weapons without stacks, because those need kills. The small number is without them.",
      "The rotation is a simplified one written for this planner. Energy, healing, shields and damage a weapon deals by itself aren't in the numbers. Swirl, Bloom, Lunar and similar reactions are, with a rough guess of how often they happen.",
    ],
    rows: rows.sort((a, b) => b.change - a.change),
  };
}
