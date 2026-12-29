// The inventory page: what it lists, its filters and orders, spare weapons from a scanner's file, and gear plans.
import assert from "node:assert/strict";
import { GAMES } from "../src/games/index.js";
import { openPlan, wearing } from "../src/gear-swap.js";
import { openGearFile } from "../src/gear-file.js";
import { keptIds, FILTERS, characters, critValue, pieces, rosterOf, sorted, statKey, weapons } from "../src/inventory.js";
import { RECOMMENDED } from "../src/recommended-data.js";
import { marksOf } from "../src/recommended.js";
import { aboutWeapon, bagOf, countWeapons, readWeapons } from "../src/weapon-list.js";

const none = { text: "", rarity: [], element: [], type: [], slot: [], set: "", main: "", subs: [], who: "", level: "", gear: "", max: (r) => r.rarity * 3 };
const relic = (set, slot, main, subs, more = {}) => ({ set, slot, level: 15, rarity: 5, main, subs, ...more });
const A = relic(117, 1, ["HP", "705"], [["CRIT Rate", "5.8%", 2], ["CRIT DMG", "11.6%", 2], ["SPD", "4", 2], ["HP", "3.8%", 1]]);
const B = relic(117, 3, ["CRIT Rate", "32.4%"], [["CRIT DMG", "23.3%", 4], ["HP", "38", 1], ["ATK", "19", 1], ["DEF", "19", 1]], { level: 9 });
const C = relic(101, 1, ["HP", "705"], [["SPD", "9", 4], ["ATK", "3.8%", 1], ["DEF", "19", 1], ["Effect RES", "3.8%", 1]]);
const state = { roster: {
  "hsr:acheron": { level: 80, eidolon: 2, gear: { cone: { id: 23024, name: "Along the Passing Shore", level: 80, rank: 1 }, relics: [A, B] } },
  "hsr:pela": { level: 60, eidolon: 6, gear: { cone: { id: 21001, name: "Good Night and Sleep Well", level: 70, rank: 5 }, relics: [] } },
  "zzz:pela": { level: 1 },
} };
const roster = rosterOf(state, "hsr"), g = GAMES.hsr;
assert.deepEqual(Object.keys(roster), ["acheron", "pela"]);

/* Characters */
const people = characters(roster, g.characters);
assert.deepEqual(people.map((x) => [x.c.id, x.weapon.id, x.pieces.length]), [["acheron", 23024, 2], ["pela", 21001, 0]]);
const who = (f) => people.filter((x) => FILTERS.characters(x, { ...none, ...f }, g)).map((x) => x.c.id);
assert.deepEqual([who({}), who({ text: "PEL" }), who({ rarity: [5] }), who({ gear: "pieces" }), who({ gear: "full" }), who({ gear: "weapon" })], [["acheron", "pela"], ["pela"], ["acheron"], ["acheron", "pela"], [], []]);
assert.deepEqual(sorted(people, "rank", false, g).map((x) => x.c.id), ["pela", "acheron"]);
assert.deepEqual(sorted(people, "name", true, g).map((x) => x.c.id), ["pela", "acheron"]);

/* Gear. A spare one that is the same as a worn one counts once. */
const all = pieces(roster, [{ ...A, key: "a", worn: true, main: ["HP", "705"] }, { ...C, key: "c", worn: false }]);
assert.deepEqual(all.map((r) => r.owner), ["acheron", "acheron", null]);
const gear = (f) => all.filter((r) => FILTERS.gear(r, { ...none, ...f }, g)).map((r) => all.indexOf(r));
assert.deepEqual(gear({ set: "117" }), [0, 1]); assert.deepEqual(gear({ slot: [1] }), [0, 2]); assert.deepEqual(gear({ main: "CRIT Rate" }), [1]);
assert.deepEqual(gear({ who: "spare" }), [2]); assert.deepEqual(gear({ who: "worn" }), [0, 1]); assert.deepEqual(gear({ level: "max" }), [0, 2]); assert.deepEqual(gear({ level: "part" }), [1]);
assert.deepEqual(gear({ subs: ["CRIT DMG", "HP%"] }), [0]); assert.deepEqual(gear({ subs: ["HP"] }), [1]); // A percentage and a plain number are different stats.
assert.deepEqual(gear({ any: ["HP", "Effect RES"] }), [1, 2]); assert.deepEqual(gear({ subs: ["SPD"], any: ["CRIT Rate", "HP"] }), [0]);
assert.equal(statKey(["ATK", "3.8%"]), "ATK%"); assert.equal(statKey(["CRIT DMG", "3.8%"]), "CRIT DMG");
assert.equal(critValue(A), 23.2);
assert.deepEqual(sorted(all, "sub:SPD", false, g).map((r) => all.indexOf(r)), [2, 0, 1]);
assert.deepEqual(sorted(all, "crit", true, g).map((r) => all.indexOf(r))[0], 2);

/* Weapons in scanner files */
const good = openGearFile(JSON.stringify({ format: "GOOD", artifacts: [], weapons: [{ key: "FavoniusSword", level: 90, refinement: 5, location: "" }, { key: "FavoniusSword", level: 90, refinement: 5, location: "" }, { key: "FavoniusSword", level: 90, refinement: 5, location: "Bennett" }, { key: "NewSword", level: 1 }, null] }));
const read = readWeapons("genshin", good.weapons);
assert.deepEqual(read.weapons.map((w) => [w.id, w.name, w.rank, w.worn, w.n]), [[11401, "Favonius Sword", 5, false, 2], [11401, "Favonius Sword", 5, true, 1]]);
assert.deepEqual(read.unknown, ["NewSword"]);
assert.deepEqual(readWeapons("hsr", [{ id: "21001", name: "x", level: 80, superimposition: 3, location: "" }]).weapons[0], { id: 21001, name: "Good Night and Sleep Well", level: 80, rank: 3, rarity: 4, worn: false, n: 1 });
assert.deepEqual(readWeapons("zzz", [{ key: "LunarPleniluna", level: 60, phase: 2, location: "" }]).weapons.map((w) => [w.name, w.rank]), [["[Lunar] Pleniluna", 2]]);
assert.throws(() => openGearFile('{"format":"GOOD","artifacts":[],"weapons":[]}'), /no artifacts/);
assert.deepEqual(aboutWeapon("genshin", 11401), { name: "Favonius Sword", rarity: 4, type: "Sword" });

/* A worn one in the file is the one a character has already. A second copy still counts. */
const saved = [{ id: 21001, name: "Good Night and Sleep Well", level: 70, rank: 5, worn: true, n: 2 }, { id: 21001, level: 1, rank: 1, worn: false, n: 3 }], list = weapons(roster, saved, "hsr");
assert.deepEqual(list.map((w) => [w.id, w.owner, w.worn, w.n]), [[23024, "acheron", true, 1], [21001, "pela", true, 1], [21001, null, true, 1], [21001, null, false, 3]]);
assert.equal(countWeapons(list), 6);
assert.equal(list.filter((w) => FILTERS.weapons(w, { ...none, who: "spare" })).length, 1);

assert.deepEqual(bagOf({ bag: { "hsr:21001": 2 }, weapons: { hsr: [{ id: 21001, rank: 5 }, { id: 21001, rank: 1 }], zzz: [{ id: 1, rank: 2 }] } }), { "hsr:21001": 5, "zzz:1": 2 });

/* Gear plans */
const mine = roster.acheron.gear, plan = { slots: { 1: C } };
assert.deepEqual(wearing(mine, plan).relics, [C, B]);
assert.equal(wearing(mine, { weapon: { id: 21001 }, slots: {} }).weapon.id, 21001);
assert.equal(openPlan(mine, { slots: { 1: { ...A, main: ["HP", "705"] } } }), null); // Worn by now, so nothing is left to swap.
assert.deepEqual(openPlan(mine, { weapon: { id: "23024", level: 80, rank: 1 }, slots: { 1: C } }), { slots: { 1: C } });
assert.deepEqual(state.roster["hsr:acheron"].gear.relics, [A, B]); // Plans never touch what is worn.
/* Every slot and set has a picture, in all three games. */
for (const game of Object.values(GAMES)) {
  game.gear.slots.forEach((name, n) => assert.equal(game.icons.slot(n).length > 0, !!name, `${game.id} ${name}`));
}
assert.ok(g.icons.set(301)[0].endsWith("/301_0.webp") && g.icons.set(117)[0].endsWith("/117_0.webp"));
assert.ok(GAMES.genshin.icons.set(15020).length && GAMES.zzz.icons.set(31000).length);
/* Characters the player doesn't have come last, and only when asked for. */
const everyone = characters(roster, g.characters, true);
assert.equal(everyone.length, g.characters.length); assert.equal(characters(roster, g.characters).every((x) => x.r), true);
assert.ok(sorted(everyone, "level", false, g).slice(0, 2).every((x) => x.r));
assert.equal(everyone.filter((x) => FILTERS.characters(x, { gear: "weapon" }, g)).some((x) => !x.r), false);
assert.ok(everyone.filter((x) => FILTERS.characters(x, { role: ["sustain"] }, g)).every((x) => g.roleOf(x.c) === "sustain"));

/* Whose gear to show, and whose is never taken. */
assert.deepEqual(gear({ by: "acheron" }).length > 0 && gear({ by: "acheron" }).every((i) => all[i].owner === "acheron"), true); assert.deepEqual(gear({ by: "nobody" }), []);
assert.deepEqual([...keptIds({ kept: { "hsr:pela": true, "zzz:ellen": true } }, "hsr")], ["pela"]);

/* Recommendations use the game's own set numbers and the stat names the planner's gear has. */
const KNOWN = new Set(["HP", "ATK", "DEF", "HP%", "ATK%", "DEF%", "SPD", "CRIT Rate", "CRIT DMG", "Effect Hit Rate", "Effect RES", "Break Effect", "Healing Boost", "Energy Regen", "Impact", "PEN", "PEN Ratio", "Anomaly Proficiency", "Anomaly Mastery", "Elemental Mastery", "Energy Recharge", "Healing Bonus"]);
for (const [id, list] of Object.entries(RECOMMENDED)) for (const [who, r] of Object.entries(list)) {
  assert.ok(GAMES[id].characters.some((c) => c.id === who), `${id} ${who}`);
  for (const s of r.sets) assert.doesNotMatch(GAMES[id].gear.setName(s), /^(Set|Relic set) \d+$/, `${who} ${s}`);
  for (const k of [...Object.values(r.mains).flat(), ...r.subs]) assert.ok(KNOWN.has(k) || / DMG$/.test(k), `${who} ${k}`);
}
const rec = { sets: [117], mains: { 3: ["CRIT Rate"], 5: ["ATK%"] }, subs: ["SPD", "ATK%"] };
assert.deepEqual(marksOf(rec, { set: "117", slot: 3, main: ["CRIT Rate", "32.4%"], subs: [["SPD", "4"], ["ATK", "38"], ["ATK%", "4.3%"]].map(([k, v]) => [k.replace("%", ""), v]) }), { set: true, main: true, subs: ["SPD", "ATK%"] });
assert.deepEqual(marksOf(rec, { set: 101, slot: 1, main: ["HP", "705"], subs: [] }), { set: false, main: false, subs: [] });
assert.deepEqual(marksOf(null, A), { set: false, main: false, subs: [] });
console.log("all inventory checks passed");
