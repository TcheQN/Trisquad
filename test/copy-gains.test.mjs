// The gain per copy of a character or light cone, with made-up characters.
import assert from "node:assert/strict";
import { CHARACTERS } from "../src/games/hsr/people.js";
import { estimateSquad } from "../src/games/hsr/formulas.js";
import { copyGains } from "../src/games/hsr/copy-gains.js";

const relics = [["HP", "705"], ["ATK", "352"], ["CRIT DMG", "64.8%"], ["ATK", "43.2%"], ["Lightning DMG", "38.8%"], ["ATK", "43.2%"]]
  .map((main, i) => ({ set: i < 4 ? 117 : 314, slot: i + 1, rarity: 5, level: 15, main, subs: [["CRIT Rate", "8.1%", 2]] }));
const saved = (eidolon) => ({ level: 80, eidolon, gear: { cone: { id: 23024, rank: 1, level: 80 }, relics } });
const pause = async () => {}, gains = (id, owned, roster = {}, kind = "character") => copyGains({ kind, id, owned, roster, pause });

const has = { acheron: saved(2) };
const damage = (eidolon, rank = 1) => { const s = saved(eidolon); s.gear.cone.rank = rank; return estimateSquad([{ ...CHARACTERS.find((c) => c.id === "acheron"), ...s }], { level: 95, weaknesses: ["Lightning"], count: 1 }).total; };
const near = (a, b, what) => assert.ok(Math.abs(a - b) < 1e-6, `${what}: ${a}, expected ${b}`);
// Copies above the ones owned, against today's: 3 copies is E2
const r = await gains("1308", 3, has);
assert.deepEqual(r.rows.map((x) => x.copies), [4, 5, 6, 7]);
near(r.rows[3].change, damage(6) / damage(2) - 1, "the same damage as the squad table");
assert.equal(await gains("1308", 7, has), null);
// Not owned: against E0, with a standard build, and it says so
const n = await gains("1308", 0);
assert.ok(n.rows.length === 6 && /compared with E0/.test(n.basis) && /don't have this character yet/.test(n.assumes[0]));
// Light cones, through the character who wears them
const cone = await gains("23024", 1, { acheron: saved(0) }, "weapon");
assert.deepEqual(cone.rows.map((x) => x.copies), [2, 3, 4, 5]);
near(cone.rows[3].change, damage(0, 5) / damage(0) - 1, "S5");
assert.ok((await gains("23024", 1, {}, "weapon")).reason);
assert.equal(await gains("23024", 0, {}, "weapon"), null);
// Supports count through the player's damage dealers
assert.ok((await gains("1309", 1)).reason.includes("mainly helps others"));
const robin = await gains("1309", 1, { acheron: saved(0) });
assert.ok(robin.basis.includes("Acheron") && robin.rows[0].change > 0.01);
// Every character gives numbers that make sense, or a reason
for (const c of CHARACTERS) {
  const x = await gains(c.avatar, 1, c.id === "acheron" ? {} : { acheron: saved(0) });
  assert.ok(x.reason || (x.rows.length === 6 && x.rows.every((y) => y.change > -0.02 && y.change < 20)), `${c.name}: ${JSON.stringify(x.rows)}`);
}
assert.ok((await gains("9999", 1)).reason);
console.log("all copy checks passed");
