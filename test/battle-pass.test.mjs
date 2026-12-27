// The battle pass pick, with made-up characters.
import assert from "node:assert/strict";
import { rankPass, usedIn } from "../src/battle-pass.js";
import { GAMES } from "../src/games/index.js";
import { WEAPONS } from "../src/games/genshin/gear-names.js";
import * as formulas from "../src/games/hsr/formulas.js";

// The ranking alone: measured gains are given
const people = ["a", "b", "c", "d"].map((id) => ({ id, name: id.toUpperCase() }));
const free = (gain) => ({ name: "Free", rank: 1, gain });
const answers = {
  a: { rows: [{ id: "1", name: "One", rank: 1, gain: 0.1 }, { id: "2", name: "Two", rank: 1, gain: 0.02 }], free: free(0.01) },
  b: { rows: [{ id: "2", name: "Two", rank: 3, gain: 0.15 }], free: free(-0.2) },
  c: { rows: [{ id: "3", name: "Three", rank: 1, gain: 0.5 }], free: free(0.6) },
  d: { rows: [{ id: "3", name: "Three", rank: 1, gain: 0.9 }], free: null },
};
const pass = { weapons: ["1", "2", "3"], measure: async ({ id }) => answers[id] };
const saved = { squads: { "x:m:1:s": ["a", null], "y:m:1:s": ["d"] }, last: { "x:m:1": { s: ["c"] } }, roster: { "x:a": { level: 20 }, "x:b": { level: 80 }, "x:c": { level: 80 }, "x:d": { level: 20 } } };
assert.deepEqual([...usedIn(saved, "x")].sort(), ["a", "c"], "squads and records of this game only");
const r = await rankPass({ pass, characters: people, gameId: "x", saved });
assert.deepEqual(r.ranked.map((w) => [w.name, w.by[0].character.id]), [["One", "a"], ["Two", "b"]], "someone in a squad comes before a bigger gain outside it");
assert.deepEqual(r.none, ["Three"], "a free weapon does as much, and level 20 doesn't count unless used");
assert.equal(r.measured, 3);

// The lists name real weapons, for every path and type
await formulas.load();
const cones = GAMES.hsr.battlePass.weapons.map((id) => formulas.cones().find((c) => c.id === id)), count = (list, key) => list.reduce((n, x) => ({ ...n, [x[key]]: (n[x[key]] || 0) + 1 }), {});
assert.ok(cones.every((c) => c.rarity === 4));
assert.deepEqual(count(cones, "path"), { Destruction: 2, Hunt: 2, Erudition: 2, Harmony: 2, Nihility: 2, Preservation: 2, Abundance: 2, Remembrance: 2, Elation: 1 });
assert.deepEqual(count(GAMES.genshin.battlePass.weapons.map((id) => WEAPONS[id]), "type"), { Sword: 3, Claymore: 3, Polearm: 3, Catalyst: 3, Bow: 3 });
assert.ok(!GAMES.zzz.battlePass.reason && GAMES.zzz.battlePass.weapons.length === 7);

// Star Rail, through the engine
const relics = [["HP", "705"], ["ATK", "352"], ["CRIT DMG", "64.8%"], ["ATK", "43.2%"], ["Lightning DMG", "38.8%"], ["ATK", "43.2%"]].map((main, i) => ({ set: i < 4 ? 117 : 314, slot: i + 1, rarity: 5, level: 15, main, subs: [["CRIT Rate", "8.1%", 2]] }));
const wears = (id, rank) => ({ level: 80, eidolon: 0, gear: { cone: { id, rank, level: 80, name: "Worn" }, relics } });
const hsr = (roster, bag = {}, id = "acheron") => GAMES.hsr.battlePass.measure({ id, weapons: GAMES.hsr.battlePass.weapons, bag, roster, pause: async () => {} });
const plain = await hsr({ acheron: wears(21029, 2) });
assert.deepEqual(plain.rows.map((x) => [x.id, x.rank]).sort(), [["21029", 3], ["21061", 1]], "the one worn goes up a rank");
assert.ok(plain.rows.every((x) => Number.isFinite(x.gain)) && plain.rows.find((x) => x.id === "21029").gain > 0);
assert.ok((await hsr({ acheron: wears(23024, 5) })).rows.every((x) => x.gain < 0), "a signature at S5 beats the pass");
const bag = await hsr({ acheron: wears(21029, 1) }, { 23024: 1 });
assert.ok(bag.rows.every((x) => x.gain < 0) && bag.equipped.rank === 1 && bag.equipped.name !== "Worn", "one ticked as in the bag counts as owned");
assert.ok((await hsr({ acheron: { level: 80 } })).reason);

// Genshin, through the engine
const genshin = (roster, id) => GAMES.genshin.battlePass.measure({ id, weapons: GAMES.genshin.battlePass.weapons, bag: {}, roster, pause: async () => {} });
const holds = (id, rank) => ({ level: 90, eidolon: 0, gear: { weapon: { id, rank, level: 90 } } });
const bow = await genshin({ anastasya: holds(15435, 1) }, "anastasya");
assert.deepEqual(bow.rows.map((x) => [x.id, x.rank]).sort(), [["15409", 1], ["15424", 1], ["15435", 2]]);
assert.ok(bow.rough && bow.squad && bow.rows.find((x) => x.id === "15435").gain > 0);
