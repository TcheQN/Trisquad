// The Drive Disc search against trying every combination, on small made-up collections,
// and its fast way of working out damage against the one the squad table uses.
import assert from "node:assert/strict";
import { findBest } from "../src/games/zzz/best-discs.js";
import { bench, load, relicBench, relicsFor } from "../src/games/zzz/formulas.js";
import { SETS } from "../src/games/zzz/gear-names.js";
import { ZENLESS } from "../src/games/zzz/index.js";
import { CHARACTERS } from "../src/games/zzz/people.js";
import { dressed, teammates, usual } from "../src/games/zzz/teammates.js";

// Repeatable random numbers.
let seed = 7;
const random = () => ((seed = (seed * 48271) % 2147483647) / 2147483647), pick = (list) => list[Math.floor(random() * list.length)];
const SUBS = { HP: ["3%", "9%"], ATK: ["3%", "9%"], DEF: ["4.8%"], "CRIT Rate": ["2.4%", "7.2%"], "CRIT DMG": ["4.8%", "14.4%"], PEN: ["9", "27"], "Anomaly Proficiency": ["9", "27"] };
const MAINS = [, [["HP", "2200"]], [["ATK", "316"]], [["DEF", "184"]], [["CRIT Rate", "24%"], ["CRIT DMG", "48%"], ["Anomaly Proficiency", "92"]], [["Ice DMG", "30%"], ["Physical DMG", "30%"], ["PEN Ratio", "24%"], ["ATK", "30%"]], [["ATK", "30%"], ["Energy Regen", "60%"], ["Anomaly Mastery", "30%"]]];
const idOf = (name) => Number(Object.keys(SETS).find((id) => SETS[id].name === name)), NAMES = ["Woodpecker Electro", "Polar Metal", "Fanged Metal", "Swing Jazz", "White Water Ballad"].map(idOf);
function disc(slot, sets = NAMES) {
  const r = { slot, set: pick(sets), level: 15, rarity: 5, main: pick(MAINS[slot]), subs: Object.keys(SUBS).sort(() => random() - 0.5).slice(0, 4).map((k) => [k, pick(SUBS[k]), 1]) };
  return { ...r, engine: relicsFor([r])[0] };
}
const six = (sets) => [1, 2, 3, 4, 5, 6].map((s) => disc(s, sets)), engines = (list) => list.map((r) => r.engine);

await load();
const person = (id, slot = 0, relics = []) => ({ ...CHARACTERS.find((c) => c.id === id), level: 60, eidolon: 0, slot, gear: { weapon: null, relics } }), target = { level: 70, weaknesses: ["Ice"] };
const near = (a, b, what) => assert.ok(Math.abs(a - b) <= Math.abs(b) * 1e-9, `${what}: ${a}, expected ${b}`);

// The same damage as the squad table, with effects that come and go, anomalies and teammates
for (const ids of [["ellen", "soukaku"], ["jane", "burnice"], ["yixuan"]]) {
  const mates = ids.slice(1).map((id, i) => person(id, i + 1, six())), fast = relicBench(person(ids[0]), mates, target);
  for (const sets of [[NAMES[0]], [NAMES[4]], NAMES, Object.keys(SETS).map(Number)]) {
    const discs = six(sets), r = fast.score(engines(discs)), all = bench(person(ids[0], 0, discs), mates, target), slow = all.score();
    near(r.own, slow.own, ids[0]); near(r.combo, ids[0] === "jane" ? slow.squad : slow.own, `${ids[0]}'s damage to rank by`); near(r.squad, slow.squad, `${ids[0]}'s squad`); near(r.energy, all.stats().enerRegen, "Energy Regen");
  }
}

for (const id of ["ellen", "jane", "yixuan"]) {
  const fast = relicBench(person(id), [], target);
  assert.ok(fast.ranks, id);
  for (let round = 0; round < 4; round++) {
    const slots = [1, 2, 3, 4, 5, 6].map((s) => Array.from({ length: 4 }, () => disc(s))), worn = slots.map((l) => l[0]), now = fast.score(engines(worn)), floor = round % 2 ? { energy: now.energy } : {};
    let best = 0;
    for (let i = 0; i < 4 ** 6; i++) { const r = fast.score(slots.map((l, s) => l[(i >> (2 * s)) & 3].engine)); if (r.combo > best && r.energy >= (floor.energy || 0) - 0.0005) best = r.combo; }
    const got = await findBest({ bench: fast, pool: slots.flat(), worn, floor });
    assert.ok(got.combo >= best * 0.99 && got.combo <= best * 1.000001, `${id}, round ${round}: ${got.combo} of ${best}`);
    assert.deepEqual(got.relics.map((r) => r.slot), [1, 2, 3, 4, 5, 6]);
    assert.ok(fast.score(engines(got.relics)).energy >= (floor.energy || 0) - 0.0005 && got.combo >= now.combo * 0.999999, "keeps the floor, never worse than now");
  }
}
assert.equal(relicBench(person("lycaon"), [], target).ranks, false, "a Stun agent isn't there for damage");
assert.equal(relicBench(person("robin"), [], target), null);
assert.equal(await findBest({ bench: relicBench(person("ellen"), [], target), pool: [] }), null);
// Remielle strengthens the squad's anomalies, so the guides' discs win with teammates, and there is no ranking alone
{
  const as = (id, slot = 0) => ({ ...CHARACTERS.find((c) => c.id === id), level: 60, eidolon: 0, slot }), { member, others } = teammates("remielle", as);
  assert.deepEqual(others.map((m) => [m.id, m.gear.weapon.name]), [["promeia", "Frostfall Sickle"], ["velina", "Joyau Dore"]]);
  const fast = relicBench(dressed(member), others, target), P = ["Anomaly Proficiency", "92"], A = ["ATK", "30%"], C = ["CRIT DMG", "48%"];
  const mix = (four, two, fourth) => fast.score(relicsFor([["HP", "2200"], ["ATK", "316"], ["DEF", "184"], fourth, A, A].map((main, i) => ({ slot: i + 1, set: idOf(i < 4 ? four : two), main, subs: [["ATK", "6%"], ["CRIT Rate", "4.8%"]] })))).combo;
  const guide = mix("Feathered Fate", "Chaos Jazz", P);
  for (const four of Object.values(SETS).map((s) => s.name).filter((n) => n !== "Feathered Fate" && n !== "Monument of the Star" && n !== "Bloodwing Nocturne")) assert.ok(guide > mix(four, "Feathered Fate", P), `Feathered Fate beats ${four}`);
  assert.ok(guide > mix("Woodpecker Electro", "Branch & Blade Song", C) * 1.05);
  assert.ok(fast.whole && !fast.alone && relicBench(as("remielle"), [], target).alone && !relicBench(as("vivian"), [], target).alone);
}
// Everyone's usual squad is three people the game has, with them in it
for (const c of CHARACTERS) { const ids = usual(c.id); if (c.id !== "kafka") assert.ok(ids.includes(c.id) && new Set(ids).size === 3 && ids.every((id) => CHARACTERS.some((x) => x.id === id)), c.id); }
// The strongest discs are just below the floor, and only the worn ones keep it
{
  const weak = [1, 2, 3, 4, 5, 6].map((slot) => ({ slot, engine: { set: null, stats: { enerRegen: 0.01 } } })), good = weak.map((r) => ({ slot: r.slot, engine: { set: null, stats: { atk: 200 } } }));
  const made = { score: (list) => ({ combo: 1000 + list.reduce((n, r) => n + (r.stats.atk || 0), 0), energy: list.reduce((n, r) => n + (r.stats.enerRegen || 0), 1.2) }) };
  const got = await findBest({ bench: made, pool: good, worn: weak, floor: { energy: 1.26 } });
  assert.ok(got && got.combo === 1000 && got.relics.every((r) => r.engine.stats.enerRegen), "keeps the worn ones");
}
// Only some slots filled, and a set the formulas don't have
{ const some = [disc(1), disc(4), disc(5, [idOf("Monument of the Star")])], got = await findBest({ bench: relicBench(person("ellen"), [], target), pool: some }); assert.equal(some[2].engine.set, null); assert.equal(got.relics.length, 3); }
// The stats on the card
{ const s = relicBench(person("ellen"), [], target).stats(engines(six())); assert.ok(s.HP > 9000 && !("Sheer Force" in s)); assert.deepEqual(["CRIT Rate", "Energy Regen", "ATK"].map((k) => ZENLESS.best.text(k, { "CRIT Rate": 0.052, "Energy Regen": 1.2, ATK: 2345.6 }[k])), ["5.2%", "1.20/s", "2,346"]); }
console.log("all Drive Disc search checks passed");
