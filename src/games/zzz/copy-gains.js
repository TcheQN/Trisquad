// What another copy adds: a banner W-Engine, or a Mindscape. The gacha planner and
// the character pages show it. A W-Engine's first copy is compared with what its
// agent wears now, and everything else with the copies owned. No page code here.
import * as formulas from "./formulas.js";
import { W_ENGINES } from "./gear-names.js";
import { CHARACTERS } from "./people.js";
import { listed } from "./squads.js";
import { freeOf } from "./w-engines.js";

const ENEMY = { level: 70, res: {}, weaknesses: [] };
/** Someone's usual squad with them in it, main damage dealer first: the first listed one, or only them. */
export const squadOf = (id) => listed(id) || [id];
const list = (names) => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`);
const ENGINE = { name: "Genshin Optimizer (formulas)", url: "https://github.com/frzyc/genshin-optimizer" };
// Prydwen's terms give a personal licence only, so its numbers must not be copied here.
const prydwen = (slug) => ({ name: "Prydwen", url: `https://www.prydwen.gg/zenless/characters/${slug}` });
/** Guides to link to for a W-Engine or agent without an estimate: the page of the agent it was made for. */
const GUIDES = { 14160: prydwen("sunbringer"), 14166: prydwen("robin") };
const unknown = (id, reason) => ({ reason, ...(GUIDES[id] && { source: GUIDES[id] }) });

/** This game's saved agents, as { id: entry }. */
function savedRoster() {
  try {
    const all = JSON.parse(localStorage.getItem("squad-planner:v1"))?.roster || {};
    return Object.fromEntries(Object.entries(all).filter(([k]) => k.startsWith("zzz:")).map(([k, v]) => [k.slice(4), v]));
  } catch { return {}; }
}

/** The player's damage dealer with Drive Discs and the highest level, to show what a support adds. */
const dealer = (roster, not) => CHARACTERS.filter((x) => x.id !== not && formulas.leads(x.avatar) && roster[x.id]?.gear?.relics?.length).sort((a, b) => (roster[b.id].level || 0) - (roster[a.id].level || 0))[0]?.id;

/** The agent in their usual squad against a plain enemy, and what to say about it. Call it after formulas.load(). */
export function fight(c, roster) {
  let ids = squadOf(c.id);
  const helper = !formulas.leads(c.avatar), star = helper && ids.length === 1 && dealer(roster, c.id);
  if (star) ids = [star, c.id];
  const members = ids.map((id, slot) => ({ level: 60, eidolon: 0, ...roster[id], ...CHARACTERS.find((x) => x.id === id), slot })), mates = members.filter((m) => m.id !== c.id);
  const bench = formulas.bench(members.find((m) => m.id === c.id), mates, ENEMY), counted = mates.filter((m) => formulas.inputOf(m)), lost = mates.filter((m) => !counted.includes(m));
  return { bench, mates: counted, basis: `Change in ${c.name}'s damage in one rotation${counted.length ? `, with ${list(counted.map((m) => m.name))}` : ", without teammates"}.`, built: [
    bench?.assumed ? `No Drive Discs are saved for ${c.name}, so plain ones stand in. Your gain will differ.` : "Uses the Drive Discs and levels you have saved.",
    ...(counted.some((m) => !roster[m.id]) ? ["Teammates you haven't imported count at M0 with plain Drive Discs and no W-Engine."] : []),
    ...(lost.length ? [`${list(lost.map((m) => m.name))} would be in this squad too, but the formulas don't cover them yet.`] : []),
    ...(helper && !counted.length ? [`${c.name} mainly helps others, and this counts only their own damage. Import a damage dealer with Drive Discs to see what the squad gains.`] : []),
  ] };
}
const NOT_YET = "The damage formulas don't cover this agent yet.";

/** One row for each Mindscape above the one owned. */
async function mindscapes({ id, owned, roster, pause }) {
  const c = CHARACTERS.find((x) => String(x.avatar) === String(id)), now = Math.max(0, owned - 1);
  if (now >= 6) return null;
  if (!c) return { reason: NOT_YET };
  await formulas.load();
  await pause();
  const { bench, mates, basis, built } = fight(c, roster);
  if (!bench) return { reason: NOT_YET };
  const base = bench.score({ mindscape: now }), rows = [], same = (a, b) => Math.abs(a.own / b.own - 1) < 0.0005 && Math.abs(a.squad / b.squad - 1) < 0.0005;
  if (!(base.own > 0)) return { reason: `${c.name} does no damage in this estimate.` };
  let before = base;
  for (let n = now + 1; n <= 6; n++) {
    const s = bench.score({ mindscape: n }), still = same(s, before), nothing = still && same(s, base);
    rows.push({ copies: n + 1, ...(nothing ? {} : { change: s.own / base.own - 1, ...(mates.length ? { teamChange: s.squad / base.squad - 1 } : {}) }), ...(still ? { step: null } : {}),
      notes: still ? [`M${n}'s own effect doesn't show here. It may be energy, Daze, healing, more targets or something this estimate can't count.`] : [] });
    before = s;
    await pause();
  }
  return { basis, rows, sources: [ENGINE], assumes: [...built, "Situational effects count as active, with full stacks. The rotation stays the same at every Mindscape, so extra uses of a skill don't show."] };
}

/** Answers like Genshin's in ../genshin/copy-gains.js. One copy is M0 or phase 1. */
export async function copyGains({ kind, id, owned = 0, wearer, roster = savedRoster(), pause = () => new Promise((done) => setTimeout(done)) }) {
  if (kind === "character") return mindscapes({ id, owned, roster, pause });
  const info = W_ENGINES[id];
  if (kind !== "weapon" || owned >= 5) return null;
  await formulas.load();
  if (!info || !formulas.covers(id)) return unknown(id, "The damage formulas don't cover this W-Engine yet.");
  const holds = (c) => c && String(roster[c.id]?.gear?.weapon?.id) === String(id), meant = CHARACTERS.find((c) => String(c.avatar) === String(wearer));
  const c = (owned && !holds(meant) && CHARACTERS.find(holds)) || meant;
  if (!c) return owned ? { reason: "None of your agents holds this W-Engine, so there is nothing to measure it with." } : null;
  if (c.specialty !== info.specialty) return { reason: `${c.name} can't use this W-Engine's effect.` };
  await pause();
  const { bench, basis, built } = fight(c, roster);
  if (!bench) return { reason: NOT_YET };
  const worn = roster[c.id]?.gear?.weapon, nothing = { reason: `${c.name} does no damage in this estimate.` };
  const gain = (to, from) => { const a = bench.score(to), b = bench.score(from); return b.own > 0 ? { change: a.own / b.own - 1, teamChange: a.squad / b.squad - 1 } : null; };
  const shared = { basis, sources: [ENGINE], assumes: [...built, "Every W-Engine counts at level 60. Situational effects count as active, with full stacks. The rotation is a simplified one, and energy and Daze aren't in the number."] };
  if (owned) {
    const rows = [];
    for (let n = owned + 1; n <= 5; n++) { const g = gain(formulas.holding(id, n), formulas.holding(id, owned)); if (g) rows.push({ copies: n, ...g, notes: [] }); await pause(); }
    return rows.length ? { over: `${info.name} P${owned}`, equipped: holds(c), ...shared, rows } : nothing;
  }
  const first = (from, phase) => { const g = gain(formulas.holding(id, 1), formulas.holding(from, phase)); return g && { over: `${W_ENGINES[from].name} P${phase}`, ...g }; };
  if (worn) {
    if (!formulas.covers(worn.id)) return { reason: `The damage formulas don't cover ${worn.name} yet, which ${c.name} wears now.` };
    const x = first(worn.id, worn.rank || 1);
    return x ? { over: x.over, equipped: true, ...shared, rows: [{ copies: 1, change: x.change, teamChange: x.teamChange, notes: [] }] } : nothing;
  }
  const best = [];
  for (const [n, w] of Object.entries(W_ENGINES)) if (w.specialty === c.specialty && w.rarity === 4 && formulas.covers(n)) { best.push({ id: n, own: bench.score(formulas.holding(n, 5)).own, free: freeOf(n) }); await pause(); }
  best.sort((a, b) => b.own - a.own);
  const others = [...best.filter((w) => w.free).slice(0, 2), ...best.filter((w) => !w.free).slice(0, 3)].map((w) => first(w.id, 5)).filter(Boolean);
  return others.length ? { ...shared, others } : nothing;
}
