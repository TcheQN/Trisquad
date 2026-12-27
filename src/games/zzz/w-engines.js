// Every W-Engine an agent could hold, against the one they have. The shared card
// src/weapons-ui.js shows the result and documents its shape. No page code here.
import * as formulas from "./formulas.js";
import { W_ENGINES } from "./gear-names.js";
import { DRESSED } from "./teammates.js";

/** A-Rank ones that need no Signal Search, by the game's number. Read 2026-12-27 at https://github.com/ldallacqua/zzz-companion/pull/23, which names the wiki. */
const FREE = { 13001: "Box Galaxy", 13003: "Box Galaxy", 13004: "Box Galaxy", 13010: "Box Galaxy", 13012: "Box Galaxy", 13013: "the Logistics Shop", 13015: "the Logistics Shop", 13016: "the Logistics Shop", 13101: "the Rookie on the Road event" };
/** The ones to pick from the paid New Eridu City Fund. */
export const CITY_FUND = ["14001", "14002", "14003", "13009", "13011", "13014", "13021"];
/** S-Rank reward for Interboo level 10. */
const INTERBOO = "14155";
/** Whether a W-Engine comes without searches or payment. */
export const freeOf = (id) => W_ENGINES[id].rarity === 3 || !!FREE[id] || String(id) === INTERBOO;
function sourceOf(id) {
  const { rarity } = W_ENGINES[id];
  if (rarity === 3) return "B-Rank, from Box Galaxy";
  if (String(id) === INTERBOO) return "S-Rank, for Interboo level 10";
  if (rarity === 5) return "S-Rank, from searches";
  return FREE[id] ? `A-Rank, from ${FREE[id]}` : CITY_FUND.includes(String(id)) ? "A-Rank, from the paid City Fund" : "A-Rank, from searches or events";
}
const list = (names) => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`);
/** The ones an agent can use fully that the formulas don't have yet, by name. */
export const uncovered = (specialty) => Object.entries(W_ENGINES).filter(([id, w]) => w.specialty === specialty && !formulas.covers(id)).map(([, w]) => w.name);

/** See src/weapons-ui.js for `fight`, `owned` and the result. */
export async function compare({ fight, owned = new Map(), pause = async () => {} }) {
  const { member, others, target, targetName, team, bonuses, assumed } = fight;
  await formulas.load();
  await pause();
  const bench = formulas.bench(member, others, target, team, bonuses), worn = member.gear?.weapon, info = worn && W_ENGINES[worn.id];
  if (!bench) return { reason: "The damage formulas don't cover this agent yet." };
  if (worn && !formulas.covers(worn.id)) return { reason: `The damage formulas don't cover ${worn.name} yet, so nothing can be compared with it.` };
  const rank = worn?.rank || 1, mates = others.map((m) => m.name), wearing = info ? formulas.holding(worn.id, rank) : { weapon: null }, base = bench.score(wearing), had = bench.stats(wearing).enerRegen;
  if (formulas.needsSquad(member, others)) return { reason: `${member.name} makes the anomalies of others stronger, so W-Engines can't be compared without teammates.` };
  if (!(base.own > 0)) return { reason: `${member.name} does no damage in this fight, so W-Engines can't be compared.` };
  const whole = formulas.forSquad(member, others);
  const change = (id, r, idle = false) => { const s = bench.score(formulas.holding(id, r), idle), own = s.own / base.own - 1, squad = s.squad / base.squad - 1; return whole ? { change: squad, ownChange: own } : { change: own, ...(mates.length ? { teamChange: squad } : {}) }; };
  const rows = [];
  for (const [id, w] of Object.entries(W_ENGINES)) {
    if (w.specialty !== member.specialty || !formulas.covers(id)) continue;
    const have = owned.get(id), free = freeOf(id), group = have ? "owned" : free ? "free" : w.rarity === 5 ? "pull" : "check";
    if (String(worn?.id) === id && !(have?.rank > rank)) continue;
    const r = have?.rank || 1, now = change(id, r), row = { id, name: w.name, rarity: w.rarity, rank: r, group, source: sourceOf(id), ...now, idle: formulas.situational(id) ? change(id, r, true).change : now.change };
    if (have?.level) row.level = have.level;
    if (have?.owner) row.owner = have.owner;
    if (r < 5 && w.rarity < 5) row.top = { rank: 5, change: change(id, 5).change };
    const energy = bench.stats(formulas.holding(id, r)).enerRegen - had;
    row.notes = Math.abs(energy) >= 0.005 ? [`Energy Regen ${energy > 0 ? "+" : "−"}${Math.abs(energy).toFixed(2)}/s`] : [];
    rows.push(row);
    await pause();
  }
  const next = info && rank < 5 ? { rank: rank + 1, change: change(worn.id, rank + 1).change } : null, missing = uncovered(member.specialty);
  return {
    equipped: info ? { id: String(worn.id), name: info.name, rarity: info.rarity, rank, level: worn.level || 60, next } : null,
    basis: `${whole ? "The squad's" : `${member.name}'s`} damage in one rotation against ${targetName}${mates.length ? `, with ${list(mates)}` : ", without teammates"}.${assumed ? ` They are ${member.name}'s usual teammates, because ${member.name} isn't in your squad.` : ""}${whole ? ` “Own” is what ${member.name} deals.` : mates.length ? " “Squad” is everyone's damage together, which counts what a W-Engine gives teammates." : ""}`,
    assumes: [
      ...(assumed ? [DRESSED] : []),
      `Every W-Engine counts at level 60, yours too. Only ones for ${member.name}'s specialty are listed, because others give no effect. ${bench.assumed ? `No Drive Discs are saved for ${member.name}, so plain ones stand in. Import them for numbers that fit yours.` : "The Drive Discs stay the ones worn now. A W-Engine with a lot of CRIT Rate looks worse when your discs already have plenty."}`,
      "Situational effects count as active the whole time, with full stacks, if the agent can trigger them. In a fight they run out, so W-Engines with short effects gain less than shown. Effects that need a Shield, a hit from behind or an enemy at low HP don't count. The small number is without any of them.",
      "The rotation is a simplified one written for this planner. Energy and Daze aren't in the numbers, so W-Engines for Stun and Support agents can be worth more than they show.",
      ...(missing.length ? [`Not in the list, because the formulas don't have ${missing.length > 1 ? "them" : "it"} yet: ${list(missing)}.`] : []),
    ],
    rows: rows.sort((a, b) => b.change - a.change),
  };
}
