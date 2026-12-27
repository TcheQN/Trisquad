// The damage engine and the planner's adapter for it. The expected numbers of
// the first two checks are the ones in Fribbels' own tests (statSim.test.ts).
import assert from "node:assert/strict";
import * as engine from "../vendor/fribbels/engine.js";
import { CHARACTERS } from "../src/games/hsr/people.js";
import { CONES, SETS } from "../src/games/hsr/gear-names.js";
import { BONUSES } from "../src/games/hsr/bonuses.js";
import { estimateSquad, load, relicsFor, stat } from "../src/games/hsr/formulas.js";

const near = (a, b, what, by = 1e-5) => assert.ok(Math.abs(a - b) <= Math.abs(b) * by, `${what}: ${a}, expected ${b}`);

/* The same numbers as the optimizer */
const subs = [["ATK%", 0.432], ["DEF%", 0.54], ["HP%", 0.432], ["SPD", 26], ["CRIT Rate", 0.324], ["CRIT DMG", 0.648], ["Effect Hit Rate", 0.432], ["Effect RES", 0.432], ["Break Effect", 0.648]];
const relics = (set, planar, body, feet, sphere, rope) => [["Head", set, ["HP", 705.6]], ["Hands", set, ["ATK", 352.8]], ["Body", set, body], ["Feet", set, feet], ["PlanarSphere", planar, sphere], ["LinkRope", planar, rope]]
  .map(([part, name, main], i) => ({ part, set: name, stats: i ? [main] : [main, ...subs] }));
const e6 = (id, cone) => ({ id, cone, eidolon: 6, rank: 5 });
{
  const gear = relics("Scholar Lost in Erudition", "Rutilant Arena", ["CRIT DMG", 0.648], ["SPD", 25.032], ["Wind DMG Boost", 0.388803], ["ATK%", 0.432]);
  const r = engine.run(engine.prepare(e6("1405", "23041"), [e6("1313", "23034"), e6("1309", "23026"), e6("1217b1", "23017")]), gear);
  near(r.basic.ATK, 2848.4648438, "Anaxa's ATK"); near(r.basic["CRIT DMG"], 1.796, "Anaxa's CRIT DMG");
  near(r.actions.SKILL, 1359471.2947962, "Anaxa's Skill"); near(r.combo, 5858482.8126597, "Anaxa's rotation");
}
{
  const gear = relics("Pioneer Diver of Dead Waters", "Izumo Gensei and Takama Divine Realm", ["CRIT DMG", 0.648], ["ATK%", 0.432], ["Lightning DMG Boost", 0.388803], ["ATK%", 0.432]);
  const r = engine.run(engine.prepare(e6("1308", "23024"), [e6("1218", "23029"), e6("1306b1", "23021"), e6("1208", "23011")]), gear);
  near(r.basic.ATK, 3948.1425781, "Acheron's ATK"); near(r.combo, 8603753.7582378, "Acheron's rotation");
}

/* Every name in the planner is one the engine knows */
for (const c of CHARACTERS) assert.ok(engine.currentId(String(c.avatar)), c.name);
for (const name of Object.values(SETS)) assert.ok(engine.setNames.includes(name), name);
for (const id of Object.keys(CONES)) assert.ok(engine.knowsCone(id), CONES[id]);
assert.equal(engine.currentId("1310"), "1310b1", "reworked characters use their current version");

/* The planner's side */
await load();
assert.equal(stat(["ATK", "43.2%"])[0], "ATK%"); near(stat(["ATK", "43.2%"])[1], 0.432, "a percentage");
assert.deepEqual(stat(["HP", "705"]), ["HP", 705]);
assert.equal(stat(["Fire DMG", "38.8%"])[0], "Fire DMG Boost");
const sample = [["HP", "705"], ["ATK", "352"], ["CRIT DMG", "64.8%"], ["ATK", "43.2%"], ["Lightning DMG", "38.8%"], ["ATK", "43.2%"]]
  .map((main, i) => ({ set: i < 4 ? 117 : 314, slot: i + 1, main, subs: [["CRIT Rate", "8.1%", 2], ["CRIT DMG", "11.6%", 2]] }));
for (const r of relicsFor(sample)) for (const [s] of r.stats) assert.ok(engine.statNames.includes(s), s);
const person = (name, more) => ({ ...CHARACTERS.find((c) => c.name === name), level: 80, eidolon: 0, mult: 3, hits: 2, dmgBoost: 0, dmgType: "Skill", ...more });
const plain = engine.run(engine.prepare({ id: "1308", eidolon: 0, cone: "23024", rank: 1 }), relicsFor(sample)).basic;
const own = { atk: plain.ATK, critRate: plain["CRIT Rate"], critDmg: plain["CRIT DMG"], gear: { cone: { id: 23024, rank: 1 }, relics: sample } };
const acheron = person("Acheron", own), pela = person("Pela", { atk: 1500, critRate: 0.1, critDmg: 0.5 });
const target = { level: 95, weaknesses: ["Lightning"], broken: false, count: 1 };
const total = (members, t = target, team, bonuses) => estimateSquad(members, t, team, bonuses).rows[0].total;
const alone = total([acheron]);
{
  const { rows } = estimateSquad([acheron, pela], target);
  assert.ok(!rows[0].rough && rows[0].steps.length && rows[0].pace > 0);
  near(rows[0].steps.reduce((s, x) => s + x.damage, 0), rows[0].total, "steps add up", 1e-3);
  assert.equal(rows[1].rough, true, "no gear, so a rough guess");
  assert.ok(rows[0].total > alone, "a teammate's buffs count even without gear");
}
assert.ok(total([acheron], { ...target, weaknesses: [] }) < alone, "no weakness");
assert.ok(total([acheron], target, { resPen: 0.2 }) > alone, "RES PEN field");
near(total([{ ...acheron, atk: 900, critRate: 0.05 }]), alone, "a UID import's stats leave out set effects, so they correct nothing");
assert.ok(total([{ ...acheron, atk: own.atk - 500, fixed: { atk: true } }]) < alone, "a stat the player typed counts");
const sheet = (atk) => total([{ ...acheron, gear: { ...own.gear, sheet: { ATK: String(Math.floor(atk)) } } }]);
assert.ok(sheet(own.atk - 500) < alone, "a lower ATK on the game's sheet counts");
near(sheet(own.atk), alone, "rounding on the sheet changes nothing");
const on = (id) => [{ bonus: BONUSES.find((b) => b.id === id), conditions: {} }];
const mode = (id) => estimateSquad([acheron], target, {}, on(id)).rows[0];
assert.deepEqual(mode("as-celestial").bonuses, [], "Acheron's rotation has no Basic ATK");
assert.deepEqual(mode("pf-surging-grit").bonuses, ["pf-surging-grit"]);
const skill = (r) => r.steps.find((s) => s.name === "Skill").damage, ult = (r) => r.steps.find((s) => s.name === "Ultimate").damage;
near(ult(mode("as-netherveil")), ult(estimateSquad([acheron], target).rows[0]), "Skill DMG bonus leaves the Ultimate alone");
assert.ok(skill(mode("as-netherveil")) > skill(estimateSquad([acheron], target).rows[0]));
console.log("all formula checks passed");
