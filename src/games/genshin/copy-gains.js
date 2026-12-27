// What a banner weapon adds to its character, for the gacha planner. The first
// copy is compared with what they wear now, and later ones with the copies owned.
// Constellations have their own numbers in constellations.js. No page code here.
import { CHARACTERS } from "./people.js";
import { WEAPONS } from "./gear-names.js";
import { forged } from "./weapons.js";
import * as formulas from "./formulas.js";

const ENEMY = { level: 100, res: {}, weaknesses: [] };
/** Usual teammates, because reactions and team buffs decide how much a weapon does. */
const TEAMS = { anastasya: ["odette", "danica", "mitya"], danica: ["anastasya", "odette", "mitya"], varka: ["durin", "nicole", "prune"], nicole: ["varka", "durin", "prune"] };

/**
 * Published estimates, by the banner weapon's number. `over` maps the weapon it is
 * compared with to { rank, own: [low, high], team }. Worked out from the tables in
 * `sources`, read 2026-12-27. Neither names the artifacts it assumed.
 */
const PUBLISHED = {
  15517: {
    wearer: "anastasya",
    sources: [{ name: "HoYoLAB", url: "https://www.hoyolab.com/article/47801667" }, { name: "Genshin-Build", url: "https://genshin-build.com/characters/tsaritsa/build" }, { name: "Mobalytics", url: "https://mobalytics.gg/genshin-impact/characters/anastasya-build-guide" }],
    notes: ["This is for Anastasya on-field as the main damage dealer. Off-field, Mobalytics says Breezeborne Refrain or Elegy for the End usually gives 5% to 10% more squad damage than Silverdawn."],
    over: { JadeVista: { rank: 5, own: [0.12], team: 0.06 }, BreezeborneRefrain: { rank: 5, own: [0.26], team: 0.06 }, KingsSquire: { rank: 5, own: [0.39] },
      TheFirstGreatMagic: { rank: 1, own: [0.12, 0.21], team: 0.05 }, PolarStar: { rank: 1, own: [0.15], team: 0.07 }, SkywardHarp: { rank: 1, own: [0.18, 0.28], team: 0.08 } },
  },
};

const percent = (v) => `${v < 0 ? "−" : "+"}${Math.abs(v * 100).toFixed(0)}%`;
const list = (names) => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`);
/** One share, or [low, high] when they differ by more than a point. */
const span = (values) => { const low = Math.min(...values), high = Math.max(...values); return high - low < 0.01 ? values[0] : [low, high]; };
const numberOf = (key) => Object.keys(WEAPONS).find((id) => WEAPONS[id].key === key);
const at = (key, refinement) => ({ weapon: { key, level: 90, ascension: 6, refinement } });

/** This game's saved characters, as { id: entry }. */
function savedRoster() {
  try {
    const all = JSON.parse(localStorage.getItem("squad-planner:v1"))?.roster || {};
    return Object.fromEntries(Object.entries(all).filter(([k]) => k.startsWith("genshin:")).map(([k, v]) => [k.slice(8), v]));
  } catch { return {}; }
}

/**
 * kind: "character" or "weapon". id: the weapon's number. owned: copies the player
 * has. wearer: the number of the character the weapon is meant for.
 * Returns null, { reason }, or { over, equipped, basis, assumes, sources, rows, others }:
 *   rows: [{ copies, change, teamChange, notes }], one for each total above `owned`.
 *   others: [{ over, change, teamChange }] instead of `rows`, when it isn't known what the character wears.
 * Changes are shares, or [low, high] when the engine and published estimates differ.
 */
export async function copyGains({ kind, id, owned = 0, wearer, roster = savedRoster(), pause = () => new Promise((done) => setTimeout(done)) }) {
  const info = WEAPONS[id];
  if (kind !== "weapon" || owned >= 5) return null;
  if (!info) return { reason: "The damage formulas don't cover this weapon yet." };
  const holds = (c) => c && String(roster[c.id]?.gear?.weapon?.id) === String(id), meant = CHARACTERS.find((c) => String(c.avatar) === String(wearer));
  const c = (owned && !holds(meant) && CHARACTERS.find(holds)) || meant;
  if (!c) return owned ? { reason: "None of your characters holds this weapon, so there is nothing to measure it with." } : null;
  if (c.weapon !== info.type) return { reason: `${c.name} can't use this weapon.` };
  await formulas.load();
  await pause();
  const member = (x, slot) => ({ level: 90, eidolon: 0, ...roster[x.id], ...x, slot }), mates = (TEAMS[c.id] || []).map((m) => CHARACTERS.find((x) => x.id === m)).filter(Boolean);
  const bench = formulas.bench(member(c, 0), mates.map((m, i) => member(m, i + 1)), ENEMY);
  if (!bench) return { reason: "The damage formulas don't cover this character yet." };
  const known = PUBLISHED[id]?.wearer === c.id ? PUBLISHED[id] : null, worn = roster[c.id]?.gear?.weapon, now = worn && WEAPONS[worn.id];
  const gain = (to, from) => { const a = bench.score(to), b = bench.score(from); return b.own > 0 ? [a.own / b.own - 1, a.squad / b.squad - 1] : null; };
  const basis = `Change in ${c.name}'s damage in one rotation${mates.length ? `, with ${list(mates.map((m) => m.name))}` : ", without teammates"}.`;
  const assumes = [
    bench.assumed ? `No artifacts are saved for ${c.name}, so plain ones stand in. Your gain will differ.` : "Uses the artifacts and levels you have saved.",
    ...(mates.some((m) => !roster[m.id]) ? ["Teammates you haven't imported count at C0 with a weak weapon and plain artifacts."] : []),
    "Every weapon counts at level 90. Situational effects count as active, with full stacks. The rotation is a simplified one, and energy isn't in the number.",
    ...(known && !owned ? known.notes : []),
  ];
  const engine = { name: "Genshin Optimizer (formulas)", url: "https://github.com/frzyc/genshin-optimizer" }, sources = [engine, ...(known && !owned ? known.sources : [])];

  /** The first copy over one other weapon, with a published estimate where there is one. */
  function first(from) {
    const g = gain(at(info.key, 1), at(from.key, from.rank)), p = known?.over[from.key], fits = p?.rank === from.rank ? p : null;
    if (!g) return null;
    return { over: `${WEAPONS[numberOf(from.key)].name} R${from.rank}`, change: span([g[0], ...(fits?.own || [])]), teamChange: span([g[1], ...(fits?.team ? [fits.team] : [])]),
      notes: fits ? [`The planner's own estimate is ${percent(g[0])} own and ${percent(g[1])} squad damage. Published ones say ${fits.own.map(percent).join(" to ")} own${fits.team ? ` and ${percent(fits.team)} squad` : ""} damage.`] : [] };
  }

  if (owned) {
    const rows = [];
    for (let n = owned + 1; n <= 5; n++) { const g = gain(at(info.key, n), at(info.key, owned)); if (g) rows.push({ copies: n, change: g[0], teamChange: g[1], notes: [] }); await pause(); }
    return rows.length ? { over: `${info.name} R${owned}`, equipped: holds(c), basis, assumes, sources, rows } : { reason: `${c.name} does no damage in this estimate.` };
  }
  if (now) {
    const x = first({ key: now.key, rank: worn.rank || 1 });
    if (!x) return { reason: `${c.name} does no damage in this estimate.` };
    return { over: x.over, equipped: true, basis, assumes, sources, rows: [{ copies: 1, change: x.change, teamChange: x.teamChange, notes: x.notes }] };
  }
  let from = known && Object.entries(known.over).map(([key, x]) => ({ key, rank: x.rank }));
  if (!from) {
    const all = Object.values(WEAPONS).filter((w) => w.type === c.weapon && w.rarity === 4), best = [];
    for (const w of all) { best.push({ key: w.key, rank: 5, own: bench.score(at(w.key, 5)).own, free: forged(w) }); if (best.length % 4 === 0) await pause(); }
    best.sort((a, b) => b.own - a.own);
    from = [...best.filter((w) => w.free).slice(0, 2), ...best.filter((w) => !w.free).slice(0, 3)];
  }
  const others = from.map(first).filter(Boolean).map(({ over, change, teamChange }) => ({ over, change, teamChange }));
  return others.length ? { basis, assumes, sources, others } : { reason: `${c.name} does no damage in this estimate.` };
}
