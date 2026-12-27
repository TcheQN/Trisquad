import assert from "node:assert/strict";
import { estimateHit, defMultiplier, resMultiplier, estimateSquad } from "../src/games/hsr/damage.js";
import { MODES, CHARACTERS, ELEMENTS } from "../src/games/hsr/data.js";

const near = (a, b, eps = 0.01) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);
const hero = { element: "Fire", atk: 2000, mult: 3, dmgBoost: 0.5, critRate: 0.5, critDmg: 1, level: 80 };

// Hand-computed: 2000*3 = 6000; x1.5 = 9000; DEF 100/210; weak (RES x1); unbroken x0.9
const weakHit = estimateHit(hero, { level: 90, weaknesses: ["Fire"], broken: false });
near(weakHit.nonCrit, 3857.14);
near(weakHit.crit, 7714.29);
near(weakHit.avg, 5785.71);

// Non-weak enemies resist 20%
near(estimateHit(hero, { level: 90, weaknesses: ["Ice"], broken: false }).nonCrit, 3085.71);

// Broken removes the 0.9 factor
near(estimateHit(hero, { level: 90, weaknesses: ["Fire"], broken: true }).nonCrit, 4285.71);

// Team modifiers stack as expected
near(defMultiplier(80, 90, 0.2, 0.1), 100 / (110 * 0.7 + 100));
near(resMultiplier(false, 0.2), 1);
near(estimateHit(hero, { level: 90, weaknesses: ["Fire"], broken: true }, { vulnerability: 0.3 }).nonCrit, 4285.71 * 1.3);

// Squad total sums per-character totals
const sq = estimateSquad([{ ...hero, id: "a", name: "A", hits: 2 }, { ...hero, id: "b", name: "B", hits: 0 }], { level: 90, weaknesses: ["Fire"], broken: false });
near(sq.total, 5785.71 * 2);

// Data sanity
const ids = new Set();
for (const c of CHARACTERS) { assert.ok(!ids.has(c.id), `duplicate ${c.id}`); ids.add(c.id); assert.ok(ELEMENTS.includes(c.element), c.name); }
for (const m of MODES) for (const s of m.stages) for (const e of s.enemies) for (const w of e.weaknesses) assert.ok(ELEMENTS.includes(w), `${e.name}: ${w}`);

console.log("all damage and data checks passed");
