// The relic search against trying every combination, on small made-up collections.
import assert from "node:assert/strict";
import { CHARACTERS } from "../src/games/hsr/people.js";
import { load, relicBench, relicsFor } from "../src/games/hsr/formulas.js";
import { findBest } from "../src/games/hsr/best-relics.js";
import { relicPool } from "../src/best-relics-ui.js";

// Repeatable random numbers.
let seed = 7;
const random = () => ((seed = (seed * 48271) % 2147483647) / 2147483647), pick = (list) => list[Math.floor(random() * list.length)];
const SUBS = { HP: ["4.3%", "8.6%"], ATK: ["3.8%", "8.2%"], DEF: ["5.4%"], SPD: ["2", "6"], "CRIT Rate": ["3.2%", "9%"], "CRIT DMG": ["5.8%", "18%"], "Break Effect": ["6%"], "Effect Hit Rate": ["4%"] };
const MAINS = [, [["HP", "705"]], [["ATK", "352"]], [["CRIT Rate", "32.4%"], ["CRIT DMG", "64.8%"], ["ATK", "43.2%"]], [["SPD", "25"], ["ATK", "43.2%"]], [["Lightning DMG", "38.8%"], ["ATK", "43.2%"], ["Fire DMG", "38.8%"]], [["ATK", "43.2%"], ["Energy Regen", "19.4%"], ["Break Effect", "64.8%"]]];
function relic(slot) {
  const subs = Object.keys(SUBS).sort(() => random() - 0.5).slice(0, 4).map((k) => [k, pick(SUBS[k]), 1]);
  const r = { slot, set: pick(slot < 5 ? [117, 115, 108] : [314, 306]), main: pick(MAINS[slot]), subs };
  return { ...r, engine: relicsFor([r])[0] };
}

await load();
const person = (name) => ({ ...CHARACTERS.find((c) => c.name === name), level: 80, eidolon: 0 });
const target = { level: 95, weaknesses: ["Lightning", "Fire"], count: 1 };
for (const name of ["Acheron", "Firefly", "Kafka"]) {
  const bench = relicBench(person(name), [person("Pela")], target);
  assert.ok(bench.ranks, name);
  for (let round = 0; round < 4; round++) {
    const slots = [1, 2, 3, 4, 5, 6].map((s) => Array.from({ length: 4 }, () => relic(s)));
    const worn = slots.map((l) => l[0]), now = bench.score(worn.map((r) => r.engine));
    const floor = round % 2 ? { speed: now.speed, energy: now.energy } : {};
    let best = 0;
    for (let i = 0; i < 4 ** 6; i++) {
      const r = bench.score(slots.map((l, s) => l[(i >> (2 * s)) & 3].engine));
      if (r.combo > best && r.speed >= (floor.speed || 0) - 0.05 && r.energy >= (floor.energy || 0) - 0.0005) best = r.combo;
    }
    const got = await findBest({ bench, pool: slots.flat(), worn, floor });
    assert.ok(got.combo >= best * 0.99 && got.combo <= best * 1.000001, `${name}, round ${round}: ${got.combo} of ${best}`);
    assert.deepEqual(got.relics.map((r) => r.slot), [1, 2, 3, 4, 5, 6]);
    const check = bench.score(got.relics.map((r) => r.engine));
    assert.ok(check.speed >= (floor.speed || 0) - 0.05 && check.combo >= now.combo * 0.999999, "keeps the floor, never worse than now");
  }
}
assert.equal(relicBench(person("Robin"), [], target).ranks, false, "a support has no damage rotation to maximise");
assert.equal(await findBest({ bench: relicBench(person("Acheron"), [], target), pool: [] }), null);
// Whose relics may be used
const a = { slot: 1, set: 117, main: ["HP", "705"], subs: [["ATK", "4%", 1], ["SPD", "2", 1]] }, b = { ...a, set: 115 }, c = { ...a, set: 108 }, d = { ...a, slot: 2 };
const own = (who, kept) => relicPool({ id: "me", who, roster: { me: { gear: { relics: [a] } }, squad: { gear: { relics: [b] } }, bench: { gear: { relics: [c] } }, none: {} }, spare: [d, { ...b, subs: [...b.subs].reverse() }, a], busy: new Set(["squad"]), kept }).map((r) => r.owner);
assert.deepEqual(own("all"), ["me", "squad", "bench", null]);
assert.deepEqual(own("free"), ["me", "bench", null], "a picture of a squad member's relic doesn't make it spare");
assert.deepEqual(own("spare"), ["me", null]);
assert.deepEqual([own("all", new Set(["bench", "me"])), own("free", new Set(["bench"]))], [["me", "squad", null], ["me", null]], "protected characters keep theirs, and it doesn't stop them from using their own");
console.log("all relic search checks passed");
