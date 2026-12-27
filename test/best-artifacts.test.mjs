// The artifact search against trying every combination, on small made-up collections,
// and its fast way of working out damage against the one the squad table uses.
import assert from "node:assert/strict";
import { findBest } from "../src/games/genshin/best-artifacts.js";
import { bench, load, relicBench, relicsFor } from "../src/games/genshin/formulas.js";
import { SETS, WEAPONS } from "../src/games/genshin/gear-names.js";
import { RULED } from "../src/games/genshin/set-rules.js";
import { GENSHIN } from "../src/games/genshin/index.js";
import { CHARACTERS } from "../src/games/genshin/people.js";

// Repeatable random numbers.
let seed = 7;
const random = () => ((seed = (seed * 48271) % 2147483647) / 2147483647), pick = (list) => list[Math.floor(random() * list.length)];
const SUBS = { HP: ["4.7%", "14%"], ATK: ["5.3%", "15.7%"], DEF: ["6.6%"], "CRIT Rate": ["3.5%", "10.1%"], "CRIT DMG": ["7%", "20.2%"], "Energy Recharge": ["5.8%", "11.7%"], "Elemental Mastery": ["21", "61"] };
const MAINS = [, [["HP", "4780"]], [["ATK", "311"]], [["ATK", "46.6%"], ["HP", "46.6%"], ["Energy Recharge", "51.8%"], ["Elemental Mastery", "187"]], [["Cryo DMG", "46.6%"], ["Pyro DMG", "46.6%"], ["ATK", "46.6%"], ["Elemental Mastery", "187"]], [["CRIT Rate", "31.1%"], ["CRIT DMG", "62.2%"], ["ATK", "46.6%"]]];
const idOf = (list, name) => Number(Object.keys(list).find((id) => list[id].name === name)), ALL = Object.keys(SETS).map(Number);
const NAMES = ["Crimson Witch of Flames", "Marechaussee Hunter", "Blizzard Strayer", "Emblem of Severed Fate", "Gladiator's Finale"].map((n) => idOf(SETS, n));
function artifact(slot, sets = NAMES) {
  const r = { slot, set: pick(sets), level: 20, rarity: 5, main: pick(MAINS[slot]), subs: Object.keys(SUBS).sort(() => random() - 0.5).slice(0, 4).map((k) => [k, pick(SUBS[k]), 1]) };
  return { ...r, engine: relicsFor([r])[0] };
}
const five = (sets) => [1, 2, 3, 4, 5].map((s) => artifact(s, sets)), engines = (list) => list.map((r) => r.engine);

await load();
const person = (id, slot = 0, relics = [], weapon = null) => { const c = CHARACTERS.find((x) => x.id === id); assert.ok(c, id); return { ...c, level: 90, eidolon: 0, slot, gear: { weapon: weapon && { id: idOf(WEAPONS, weapon), level: 90, rank: 1 }, relics } }; };
const target = { level: 100, res: {}, weaknesses: [] };
const near = (a, b, what) => assert.ok(Math.abs(a - b) <= Math.abs(b) * 1e-9, `${what}: ${a}, expected ${b}`);

// The same damage as the squad table: weapons whose effect depends on who holds it or on
// CRIT Rate, passives that differ for others, Swirl and other reactions, and every set.
for (const [ids, weapon] of [[["hu-tao", "xingqiu", "kaedehara-kazuha"], "Royal Spear"], [["anastasya", "odette"], "Calamity Queller"], [["aloy", "sucrose"], "The Viridescent Hunt"], [["flins", "ineffa", "columbina"], null]]) {
  const mates = ids.slice(1).map((id, i) => person(id, i + 1, five(ALL), i ? null : undefined)), fast = relicBench(person(ids[0], 0, [], weapon), mates, target);
  const rounds = ids[0] === "hu-tao" ? ALL.map((s) => [s, s, s, s, ALL[0]]) : [[NAMES[0]], [NAMES[2]], NAMES].map((l) => [0, 1, 2, 3, 4].map(() => pick(l)));
  for (const sets of rounds) {
    const list = sets.map((s, i) => artifact(i + 1, [s])), r = fast.score(engines(list)), all = bench(person(ids[0], 0, list, weapon), mates, target), slow = all.score();
    near(r.combo, slow.own, `${ids[0]} with ${SETS[sets[0]].name}`); near(r.squad, slow.squad, `${ids[0]}'s squad`); near(r.energy, all.stats().enerRech_, "Energy Recharge");
  }
}

for (const id of ["hu-tao", "kamisato-ayaka", "raiden-shogun"]) {
  const fast = relicBench(person(id), [], target);
  assert.ok(fast.ranks, id);
  for (let round = 0; round < 4; round++) {
    const slots = [1, 2, 3, 4, 5].map((s) => Array.from({ length: 5 }, () => artifact(s))), worn = slots.map((l) => l[0]), now = fast.score(engines(worn)), floor = round % 2 ? { energy: now.energy } : {};
    let best = 0;
    for (let i = 0; i < 5 ** 5; i++) { const r = fast.score(slots.map((l, s) => l[Math.floor(i / 5 ** s) % 5].engine)); if (r.combo > best && r.energy >= (floor.energy || 0) - 0.0005) best = r.combo; }
    const got = await findBest({ bench: fast, pool: slots.flat(), worn, floor });
    assert.ok(got.combo >= best * 0.99 && got.combo <= best * 1.000001, `${id}, round ${round}: ${got.combo} of ${best}`);
    assert.deepEqual(got.relics.map((r) => r.slot), [1, 2, 3, 4, 5]);
    assert.ok(fast.score(engines(got.relics)).energy >= (floor.energy || 0) - 0.0005 && got.combo >= now.combo * 0.999999, "keeps the floor, never worse than now");
  }
}
assert.equal(relicBench(person("bennett"), [], target).ranks, false, "someone who heals and buffs isn't there for damage");
assert.equal(relicBench({ ...person("hu-tao"), key: "Nobody" }, [], target), null);
assert.equal(await findBest({ bench: relicBench(person("hu-tao"), [], target), pool: [] }), null);
// Only some slots filled, and a set the formulas don't have
{ const some = [artifact(1), artifact(4), { ...artifact(5), set: 99999 }]; some[2].engine = relicsFor([some[2]])[0]; const got = await findBest({ bench: relicBench(person("hu-tao"), [], target), pool: some }); assert.equal(some[2].engine.set, null); assert.ok(Object.keys(some[2].engine.stats).length > 3); assert.equal(got.relics.length, 3); }
// The stats on the card
{ const s = relicBench(person("hu-tao"), [], target).stats(engines(five())); assert.ok(s.HP > 18000 && s["Energy Recharge"] >= 1); assert.deepEqual(["CRIT Rate", "Energy Recharge", "ATK"].map((k) => GENSHIN.best.text(k, { "CRIT Rate": 0.052, "Energy Recharge": 1.2, ATK: 2345.6 }[k])), ["5.2%", "120.0%", "2,346"]); }

// Only those who can trigger a set get its effect: 4 pieces against 2 of it and 3 others.
{
  const gain = (id, set, mates = []) => {
    const n = idOf(SETS, set), others = ["Resolution of Sojourner", "Tiny Miracle", "Prayers for Destiny"].map((x) => idOf(SETS, x)), stats = { HP: "4780" };
    const wear = (sets) => sets.map((s, i) => ({ slot: i + 1, set: s, level: 20, rarity: 5, main: Object.entries(stats)[0], subs: [] })), b = relicBench(person(id, 0), mates.map((m, i) => person(m, i + 1)), target);
    return b.score(relicsFor(wear([n, n, n, n, others[0]]))).own / b.score(relicsFor(wear([n, n, others[1], others[2], others[0]]))).own - 1;
  };
  for (const [set, can, cannot] of [["Obsidian Codex", ["mavuika"], ["hu-tao"]], ["Fragment of Harmonic Whimsy", ["arlecchino"], ["diluc"]], ["Marechaussee Hunter", ["kamisato-ayaka", ["furina"]], ["kamisato-ayaka", ["shenhe"]]], ["Unfinished Reverie", ["kinich", ["bennett"]], ["kinich", ["xingqiu"]]]]) {
    assert.ok(gain(can[0], set, can[1]) > 0.02, `${can[0]} uses ${set}`); assert.ok(Math.abs(gain(cannot[0], set, cannot[1])) < 1e-9, `${cannot[0]} can't use ${set}`);
  }
  for (const set of RULED) assert.ok(Object.values(SETS).some((s) => s.key === set), `${set} is a set`);
  for (const set of ["Song of Days Past", "Bloodstained Chivalry"]) assert.ok(Math.abs(gain("hu-tao", set)) < 1e-9, set);
}
// The usual squad: the main damage dealer in the first slot, and off-field ones judged by the squad's damage.
{
  const memberOf = (id, slot) => person(id, slot);
  for (const c of CHARACTERS) { const { member, others } = GENSHIN.teammates(c.id, memberOf); assert.equal(member.id, c.id); assert.ok(others.length <= 3 && others.every((m) => m.id !== c.id), c.id); assert.equal(new Set([member, ...others].map((m) => m.slot)).size, others.length + 1); }
  for (const c of CHARACTERS.filter((x) => x.role === "dps" && !["amber", "lisa"].includes(x.id))) assert.equal(GENSHIN.teammates(c.id, memberOf).others.length, 3, c.id);
  const of = (id) => { const { member, others } = GENSHIN.teammates(id, memberOf); return relicBench(member, others, target); }, main = of("hu-tao"), off = of("fischl"), set = engines(five());
  assert.equal(main.whole, false); assert.equal(main.score(set).combo, main.score(set).own); assert.equal(off.whole, true); assert.equal(off.score(set).combo, off.score(set).squad); assert.ok(off.score(set).own < off.score(set).squad);
  assert.match(GENSHIN.best.assumed("A", ["B", "C", "D"]), /B, C and D\./);
}
console.log("all artifact search checks passed");
