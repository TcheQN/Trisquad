// Skill levels in the engine, traces from both imports, and the upgrade list.
// All characters and gear here are made up.
import assert from "node:assert/strict";
import * as engine from "../vendor/fribbels/engine.js";
import { CHARACTERS } from "../src/games/hsr/people.js";
import { cones, estimateSquad, load, upgradeBench } from "../src/games/hsr/formulas.js";
import { gearFromEnka, gearFromHoyolab, levelsIncludeEidolons } from "../src/games/hsr/gear.js";
import { findUpgrades, sourceOf } from "../src/games/hsr/upgrades.js";
import { capture } from "../src/hoyolab-capture.js";

const near = (a, b, what, by = 1e-6) => assert.ok(Math.abs(a - b) <= Math.abs(b) * by, `${what}: ${a}, expected ${b}`);
await load();

/* Skill levels: the game's own numbers for Acheron's Basic ATK, Skill and Ultimate */
const relics = [["Head", ["HP", 705.6]], ["Hands", ["ATK", 352.8]], ["Body", ["CRIT DMG", 0.648]], ["Feet", ["ATK%", 0.432]], ["PlanarSphere", ["Lightning DMG Boost", 0.388]], ["LinkRope", ["ATK%", 0.432]]].map(([part, main]) => ({ part, set: "", stats: [main] }));
const who = (more) => ({ id: "1308", cone: "23024", rank: 1, eidolon: 0, ...more });
const acts = (m, mates) => engine.run(engine.prepare(who(m), mates), relics).actions;
const max = acts(), at = (kind, level, eidolon = 0) => acts({ eidolon, skills: { [kind]: level } });
for (const [level, scale] of [[1, 0.8], [6, 1.2], [8, 1.4], [9, 1.5], [10, 1.6]]) near(at("skill", level).SKILL / max.SKILL, scale / 1.6, `Skill ${level}`);
for (const [level, scale] of [[1, 0.5], [4, 0.8], [6, 1]]) near(at("basic", level).BASIC / max.BASIC, scale, `Basic ATK ${level}`);
assert.equal(at("skill", 5).ULT, max.ULT, "one skill's level leaves the others alone");
assert.deepEqual(acts({ skills: { basic: 6, skill: 10, ult: 10, talent: 10 } }), max, "highest levels change nothing");
near(at("skill", 8, 5).SKILL / acts({ eidolon: 5 }).SKILL, 1.6 / 1.76, "eidolon 5 adds two levels to Skill");
near(at("basic", 5, 3).BASIC / acts({ eidolon: 3 }).BASIC, 1 / 1.1, "eidolon 3 adds one level to Basic ATK");
// A number that follows its own curve: Hook's burn, 25% at level 1 and 65% at level 10
{ const hook = (skills) => engine.run(engine.prepare({ id: "1109", eidolon: 0, skills }), relics).actions; near(hook({ skill: 1 }).DOT / hook().DOT, 0.25 / 0.65, "Hook's burn", 1e-3); }
// A teammate's levels, and no leftovers in the next fight
{ const robin = { id: "1309", eidolon: 0, relics: [] }, full = acts({}, [robin]).ULT; assert.ok(acts({}, [{ ...robin, skills: { ult: 1, skill: 1, talent: 1 } }]).ULT < full); assert.equal(acts({}, [robin]).ULT, full); }

/* Character level, light cone level and stat traces */
const basic = (m) => engine.run(engine.prepare(who(m)), []).basic, top = basic();
near(basic({ level: 1, cone: null }).HP / basic({ cone: null }).HP, 1 / 7.35, "level 1", 1e-3);
near(basic({ level: 70 }).HP - top.HP, 1125.432 * ((1 + 2 + 0.05 * 69) / 7.35 - 1), "level 70, before the last promotion", 1e-3);
assert.ok(basic({ coneLevel: 60 }).ATK < top.ATK);
near(top["CRIT DMG"] - basic({ missing: ["202"] })["CRIT DMG"], 0.053, "a locked stat trace", 1e-3);
assert.deepEqual(basic(), top, "nothing stays changed");

/* Traces from the imports */
assert.deepEqual(gearFromEnka({ equipment: { tid: 23024 }, skillTreeList: [{ pointId: 1308001, level: 5 }, { pointId: 1308101, level: 1 }] }).traces, { "001": 5, 101: 1 });
assert.equal("traces" in gearFromEnka({ equipment: { tid: 23024 } }), false, "unknown stays unknown");
const point = (point_id, level, is_rank_work = false, is_activated = true) => ({ point_id, level, is_rank_work, is_activated });
const lab = (rank, skills, more) => ({ rank, equip: { id: 23024 }, skills, ...more });
const raised = lab(5, [point("1308001", 7, true), point("1308002", 11, true), point("1308003", 8), point("1308101", 1, false, false)]);
assert.equal(levelsIncludeEidolons([raised]), true);
assert.deepEqual(gearFromHoyolab(raised, true).traces, { "001": 6, "002": 9, "003": 8, 101: 0 });
assert.equal(gearFromHoyolab(lab(5, [point("1308002", 9, true)]), true).traces["002"], 7, "another character settled it");
assert.equal(gearFromHoyolab(lab(5, [point("1308002", 10, true)]), false).traces["002"], 10);
assert.equal(gearFromHoyolab(lab(3, [point("1501420", 11, true)]), true).traces["420"], 10, "Elation skills get one level at eidolon 3");
assert.equal(gearFromHoyolab(lab(0, [point("1402001", 6)], { servant_detail: { servant_skills: [point("1402301", 4)] } })).traces["301"], 4);
assert.equal("traces" in gearFromHoyolab(lab(0, undefined)), false, "an old bookmark");
assert.ok(/is_rank_work/.test(capture.toString()) && /servant_skills/.test(capture.toString()));

/* The upgrade list */
const saved = [["HP", "705"], ["ATK", "352"], ["CRIT DMG", "64.8%"], ["ATK", "43.2%"], ["Lightning DMG", "38.8%"], ["ATK", "43.2%"]]
  .map((main, i) => ({ set: i < 4 ? 117 : 314, slot: i + 1, rarity: 5, level: 15, main, subs: [["CRIT Rate", "8.1%", 2], ["CRIT DMG", "11.6%", 2]] }));
const maxed = { "001": 6, "002": 10, "003": 10, "004": 10, 101: 1, 102: 1, 103: 1, ...Object.fromEntries(Array.from({ length: 10 }, (_, i) => [String(201 + i), 1])) };
const person = (name, gear, more) => ({ ...CHARACTERS.find((c) => c.name === name), level: 80, eidolon: 0, gear: { cone: { id: 23024, name: "Along the Passing Shore", rank: 1, level: 80 }, relics: saved, traces: maxed, ...gear }, ...more });
const target = { level: 95, weaknesses: ["Lightning"], count: 1 };
const run = (m, others = [], more = {}) => { const bench = upgradeBench(m, others, target); return findUpgrades({ bench, eidolon: m.eidolon, cone: m.gear.cone, relics: m.gear.relics, cones: cones(), ...more }); };
{
  const r = await run(person("Acheron"));
  assert.deepEqual([r.have, r.nothing, r.locked, r.unknownSkills], [[], [], 0, false], "nothing left to level");
  assert.ok(r.pulls.some((u) => u.name === "Eidolon 1") && r.pulls.some((u) => u.kind === "rank"));
  near(upgradeBench(person("Acheron"), [], target).score(), estimateSquad([person("Acheron")], target).total, "the same damage as the squad table");
}
{
  const cone = { id: 21001, name: "Good Night and Sleep Well", rank: 5, level: 60 };
  const m = person("Acheron", { cone, traces: { ...maxed, "001": 1, "002": 6, "003": 8, 103: 0, 210: 0 }, relics: saved.with(2, { ...saved[2], level: 0, main: ["CRIT DMG", "10.3%"] }) }, { level: 70 });
  const r = await run(m, [], { worn: [{ id: "23024", rank: 1, level: 80, owner: "kafka" }, { id: "23024", rank: 2, level: 50, owner: "welt" }, { id: "24001", rank: 5, level: 80, owner: "seele" }] });
  assert.deepEqual(r.have.map((u) => u.name).sort(), ["Character level", "Light cone level", "Relic levels", "Skill", "Stat traces", "Ultimate"]);
  assert.deepEqual(r.nothing, ["Basic ATK"], "Acheron's rotation has no Basic ATK");
  assert.equal(r.locked, 1);
  assert.ok(r.all > r.have[0].gain && r.have.every((u, i) => !i || u.gain <= r.have[i - 1].gain));
  assert.deepEqual(r.swap.map((u) => [u.id, u.rank, u.owner]), [["23024", 2, "welt"]], "the best copy, and only the right path");
  const done = { ...m, level: 80, gear: { ...m.gear, cone: { ...cone, level: 80 }, traces: { ...maxed, 103: 0 }, relics: m.gear.relics.with(2, { ...saved[2], main: ["CRIT DMG", "64.375%"] }) } };
  near(1 + r.all, estimateSquad([done], target).total / estimateSquad([m], target).total, "together is what you get after doing it all", 2e-3);
  for (const u of [...r.free, ...r.check, ...r.pulls]) assert.notEqual(u.id, "23024", "owned ones aren't suggested again");
  assert.ok(r.free.every((u) => ["store", "common"].includes(u.source)) && r.check.every((u) => u.rarity === 4 || u.kind === "rank"));
}
{ const r = await run(person("Acheron", { traces: undefined })); assert.equal(r.unknownSkills, true); assert.deepEqual(r.have, []); }
// The game's sheet already shows missing levels, so they must not count twice
{
  const low = person("Acheron", { traces: { ...maxed, 210: 0, 209: 0 } }, { level: 60 }), was = estimateSquad([low], target).total;
  const b = engine.run(engine.prepare({ id: "1308", eidolon: 0, cone: "23024", rank: 1, level: 60, missing: ["210", "209"] }), upgradeBench(low, [], target).input.relics).basic;
  const sheet = { HP: String(Math.floor(b.HP)), ATK: String(Math.floor(b.ATK)), "CRIT DMG": `${(b["CRIT DMG"] * 100).toFixed(1)}%` };
  near(estimateSquad([{ ...low, gear: { ...low.gear, sheet } }], target).total, was, "same with the sheet");
}
// Supports count through the squad's damage dealers
{
  const robin = person("Robin", { cone: { id: 21003, rank: 1, level: 80 }, traces: { ...maxed, "003": 4 } });
  assert.equal(upgradeBench(robin, [], target).through.length, 0);
  const bench = upgradeBench(robin, [person("Acheron")], target);
  assert.deepEqual([bench.own, bench.through.map((m) => m.name)], [false, ["Acheron"]]);
  const r = await run(robin, [person("Acheron")]);
  assert.ok(r.have.some((u) => u.name === "Ultimate" && u.gain > 0.001));
}
// Every character: levels never raise damage when they go down
for (const c of CHARACTERS) {
  const m = person(c.name, { cone: null }), b = upgradeBench({ ...m, ...c }, [], target);
  if (!b.own) continue;
  const full = b.score(), low = b.score({ skills: Object.fromEntries(["basic", "skill", "ult", "talent", "memoSkill", "memoTalent", "elationSkill"].map((k) => [k, 1])) });
  assert.ok(low < full && low > full * 0.1, `${c.name}: ${low / full}`);
}
assert.deepEqual(["24001", "22008", "21001", "23024"].map((id) => sourceOf({ id, rarity: id[1] === "3" || id[1] === "4" ? 5 : 4 })), ["store", "event", "four", "warp"]);
console.log("all upgrade checks passed");
