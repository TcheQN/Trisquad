import assert from "node:assert/strict";
import { bonusesFor, bonusStatus, conditionValues } from "../src/bonuses.js";
import { estimateSquad } from "../src/games/hsr/damage.js";
import { BONUSES, DMG_TYPES } from "../src/games/hsr/bonuses.js";
import { MODES } from "../src/games/hsr/data.js";
import { BONUSES as GENSHIN } from "../src/games/genshin/bonuses.js";
import { stellarField, stellarConductHit, stellarEmBonus, genshinRes } from "../src/games/genshin/stellar.js";

const near = (a, b, eps = 0.01) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);
const get = (list, id) => list.find((b) => b.id === id);
const target = { level: 90, weaknesses: ["Fire"], broken: false };
const hero = { id: "a", name: "A", element: "Fire", atk: 2000, mult: 3, dmgBoost: 0.5, critRate: 0.5, critDmg: 1, level: 80, hits: 1, slot: 0, dmgType: "Skill" };
const run = (id, over = {}, conditions = {}, team = {}) =>
  estimateSquad([{ ...hero, ...over }], target, team, [{ bonus: get(BONUSES, id), conditions }]);
const BASE = 5785.71; // hand-computed in damage.test.mjs

// Vulnerability: only the matching hit type gets it
near(run("as-netherveil").total, BASE * 1.25);
near(run("as-netherveil", { dmgType: "Ultimate" }).total, BASE);
assert.deepEqual(run("as-netherveil", { dmgType: "Ultimate" }).rows[0].bonuses, []);
near(run("as-celestial", { dmgType: "Basic ATK" }).total, BASE * 1.25);

// "Allies deal more" is additive with DMG boost: 1.5 becomes 2.0
near(run("moc-echo", { dmgType: "Basic ATK" }).total, BASE * 2 / 1.5);

// Conditions switch the effect on and off
near(run("pf-surging-grit").total, BASE * 1.5);
near(run("pf-surging-grit", {}, { grit: false }).total, BASE);
near(run("pf-riddle-fanatic").total, BASE);

// RES PEN: weak enemy goes from x1 to x1.6; Oath is Slot 1 only
near(run("aa-cleanup-time", { dmgType: "Basic ATK" }).total, BASE * 1.6);
near(run("aa-navigators-oath").total, BASE * 1.5);
near(run("aa-navigators-oath", { slot: 1 }).total, BASE);
near(run("aa-navigators-oath", {}, { king: false }).total, BASE);

// Adds to hand-entered team buffs of the same kind
near(run("as-netherveil", {}, {}, { vulnerability: 0.25 }).total, BASE * 1.5);

// Offered by mode and date
const ids = (mode, day) => bonusesFor(BONUSES, mode, day).map((b) => b.id);
assert.deepEqual(ids("apocalyptic-shadow", "2026-12-27"), ["as-netherveil", "as-celestial"]);
assert.deepEqual(ids("apocalyptic-shadow", "2026-12-28"), ["as-celestial"]);
assert.equal(bonusStatus(get(BONUSES, "as-celestial"), "2026-12-27"), "soon");

// Definitions are well formed
for (const list of [BONUSES, GENSHIN]) {
  assert.equal(new Set(list.map((b) => b.id)).size, list.length);
  for (const b of list) assert.ok(b.text && (b.unsupported || typeof b.effect === "function"), b.id);
}
for (const b of BONUSES) for (const m of b.modes) assert.ok(MODES.some((x) => x.id === m), `${b.id}: ${m}`);
assert.ok(DMG_TYPES.includes("Skill"));

// Stellar-Conduct field table (published points)
for (const [n, coef, dmg] of [[0, 1, 0.2], [1, 1.45, 0.29], [2, 1.5, 0.3], [6, 1.7, 0.34], [12, 2, 0.4], [99, 2, 0.4]]) {
  near(stellarField(n).coef, coef, 1e-9); near(stellarField(n).dmgBonus, dmg, 1e-9);
}
const sc = get(GENSHIN, "stellar-conduct");
const eff = (c, m) => sc.effect(conditionValues(sc, c), m);
near(eff({ hits: 12 }, { element: "Cryo", dmgType: "Stellar-Conduct" }).stellarCoef, 1);
near(eff({ hits: 12 }, { element: "Electro", dmgType: "Skill" }).dmgBoost, 0.4);
near(eff({}, { element: "Physical" }).resPen, 0.4);
assert.equal(eff({ enabler: false, hits: 12 }, { element: "Cryo" }), null);
assert.equal(eff({ inField: false, hits: 12 }, { element: "Cryo" }), null);
assert.equal(eff({ hits: 12 }, { element: "Pyro" }), null);

// 2000 x 2 = 4000; x2 field; EM 400 gives +1.0, Abyss +0.75, so x2.75; RES 10% x0.9
near(stellarEmBonus(400), 1);
near(genshinRes(-0.2), 1.1);
near(stellarConductHit({ atk: 2000, mult: 2, em: 400, critRate: 0.5, critDmg: 1 }, 0.1, { stellarCoef: 1, stellarBonus: 0.75 }).nonCrit, 19800);

console.log("all bonus checks passed");
