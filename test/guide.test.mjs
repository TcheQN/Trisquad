// The guide's separate storage and its made-up player.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CHARACTERS } from "../src/games/hsr/people.js";
import { CONES, SETS } from "../src/games/hsr/gear-names.js";
import { estimateSquad, load } from "../src/games/hsr/formulas.js";
import { GUIDE, guideIn, temporaryStorage } from "../src/guide-mode.js";
import { DEALERS, sampleStore } from "../src/guide-sample.js";
import { GENSHIN } from "../src/gacha/genshin.js";
import { HSR } from "../src/gacha/hsr.js";
import { ZZZ } from "../src/gacha/zzz.js";

// Addresses
assert.equal(GUIDE, null);
assert.deepEqual(guideIn("?guide=squad&game=zzz"), { page: "squad", gameId: "hsr" });
assert.deepEqual(guideIn("?guide=gacha&game=zzz"), { page: "gacha", gameId: "zzz" });
assert.deepEqual(guideIn("?guide=gacha&game=constructor"), { page: "gacha", gameId: "hsr" });
for (const no of ["", "?guide=", "?guide=other"]) assert.equal(guideIn(no), null);

// Storage
const box = temporaryStorage({ a: { b: 1 } });
assert.equal(box.getItem("a"), '{"b":1}');
box.setItem("n", 5); assert.equal(box.getItem("n"), "5"); assert.equal(box.length, 2);
box.removeItem("a"); assert.equal(box.getItem("a"), null);

// It must be in place before anything else loads.
const app = readFileSync(new URL("../src/app.js", import.meta.url), "utf8");
assert.match(app.split("\n").find((l) => l.startsWith("import")), /guide-mode\.js/);

// The sample player
const store = sampleStore("squad", "hsr"), squad = store["squad-planner:v1"], gacha = store["gacha-planner:v1"];
const people = Object.entries(squad.roster).map(([k, r]) => ({ ...CHARACTERS.find((c) => `hsr:${c.id}` === k), ...r }));
assert.ok(people.length >= 12 && people.every((p) => p.name));
for (const id of DEALERS) assert.ok(people.some((p) => p.id === id && p.role === "dps"), id);
const relics = [...people.flatMap((p) => p.gear.relics), ...squad.relics.hsr];
for (const p of people) assert.equal(CONES[p.gear.cone.id], p.gear.cone.name, p.name);
for (const r of relics) {
  assert.ok(SETS[r.set] && r.set > 300 === r.slot > 4 && r.subs.length === 4, JSON.stringify(r));
  assert.equal(new Set(r.subs.map((s) => s[0])).size, 4);
}
assert.ok(!/uid|hoyolab/i.test(JSON.stringify(store)));
await load();
const { rows } = estimateSquad(people, { level: 95, weaknesses: ["Fire"], count: 3 });
for (const r of rows) assert.ok(!r.rough && r.total > 0, r.name);

// Savings use names each game has.
for (const [id, d] of Object.entries({ hsr: HSR, genshin: GENSHIN, zzz: ZZZ })) {
  for (const k of Object.keys(gacha[id].wallet)) assert.ok(d.wallet.some((w) => w.id === k), k);
  for (const k of [...Object.keys(gacha[id].pity), ...Object.keys(gacha[id].sure)]) assert.ok(d.pools[k], k);
}
console.log("all guide checks passed");
