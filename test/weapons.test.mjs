// The light cone comparison, with made-up characters and gear.
import assert from "node:assert/strict";
import { CHARACTERS } from "../src/games/hsr/people.js";
import { estimateSquad, load } from "../src/games/hsr/formulas.js";
import { compare, sourceOf } from "../src/games/hsr/weapons.js";
import { ownedBy, signed } from "../src/weapons-ui.js";

await load();
const near = (a, b, what) => assert.ok(Math.abs(a - b) < 1e-6, `${what}: ${a}, expected ${b}`);
const relics = [["HP", "705"], ["ATK", "352"], ["CRIT DMG", "64.8%"], ["ATK", "43.2%"], ["Lightning DMG", "38.8%"], ["ATK", "43.2%"]]
  .map((main, i) => ({ set: i < 4 ? 117 : 314, slot: i + 1, rarity: 5, level: 15, main, subs: [["CRIT Rate", "8.1%", 2], ["CRIT DMG", "11.6%", 2]] }));
const person = (name, cone, more) => ({ ...CHARACTERS.find((c) => c.name === name), level: 80, eidolon: 0, gear: { cone, relics }, ...more });
const SHORE = { id: 23024, name: "Along the Passing Shore", rank: 1, level: 80 }, NIGHT = { id: 21001, name: "Good Night and Sleep Well", rank: 3, level: 60 };
const target = { level: 95, weaknesses: ["Lightning"], count: 1 };
const fight = (member, others = []) => ({ member, others, target, targetName: "A boss", team: {}, bonuses: [] });
const damage = (m, others = []) => estimateSquad([m, ...others], target).rows[0].total;
const wear = (m, cone) => ({ ...m, gear: { ...m.gear, cone: { ...cone, level: 80 } } });

const acheron = person("Acheron", NIGHT), r = await compare({ fight: fight(acheron), owned: new Map([["23024", { rank: 2, level: 50, owner: "kafka" }], ["24003", { rank: 4 }], ["24001", { rank: 5 }]]) });
const row = (id) => r.rows.find((x) => x.id === id);
assert.deepEqual([r.equipped.name, r.equipped.rank, r.equipped.level, r.equipped.next.rank], ["Good Night and Sleep Well", 3, 60, 4]);
// Each number is what the squad table would show after the swap, at the real superimposition
const base = damage(wear(acheron, NIGHT));
near(row("23024").change, damage(wear(acheron, { ...SHORE, rank: 2 })) / base - 1, "a light cone worn by someone else, at its own rank");
near(row("24003").change, damage(wear(acheron, { id: 24003, rank: 4 })) / base - 1, "one ticked as owned");
near(row("24003").top.change, damage(wear(acheron, { id: 24003, rank: 5 })) / base - 1, "at S5");
near(r.equipped.next.change, damage(wear(acheron, { ...NIGHT, rank: 4 })) / base - 1, "another copy of the equipped one");
assert.deepEqual([row("23024").group, row("23024").owner, row("23024").level, row("24003").group, row("23007").group, row("22000").group], ["owned", "kafka", 50, "owned", "pull", "check"]);
assert.ok(!row("21001"), "the equipped one isn't offered again");
assert.ok(!row("24001"), "only the right path");
assert.ok(row("23024").idle < row("23024").change && r.rows.every((x) => x.idle <= x.change + 1e-9), "effects never lower the damage");
assert.ok(r.rows.some((x) => x.change < 0) && r.rows.every((x, i) => !i || x.change <= r.rows[i - 1].change), "losses stay in the list, best first");
assert.ok(!row("23007").top && row("22000").top.rank === 5, "S5 only where copies are easy to get");
assert.ok(/Acheron's damage in one rotation against A boss, without teammates\./.test(r.basis));
assert.ok(r.rows.length > 15 && !r.rows.some((x) => !Number.isFinite(x.change) || !Number.isFinite(x.idle)));
// A better copy of the equipped one
{ const x = await compare({ fight: fight(acheron), owned: new Map([["21001", { rank: 5 }]]) }); assert.equal(x.rows.find((y) => y.id === "21001").rank, 5); }
// No light cone on
{ const x = await compare({ fight: fight(person("Acheron", null)) }); assert.equal(x.equipped, null); assert.ok(x.rows.every((y) => y.change > 0)); }
// Supports count through the damage dealers
{
  const robin = person("Robin", { id: 21003, name: "Only Silence Remains", rank: 1, level: 80 }), boss = person("Acheron", SHORE);
  assert.ok((await compare({ fight: fight(robin) })).reason.includes("damage dealer"));
  const x = await compare({ fight: fight(robin, [boss]) });
  assert.ok(x.basis.startsWith("The damage of Acheron, because Robin") && x.rows[0].change > 0);
  assert.ok(x.rows.some((y) => y.notes.some((n) => /^(SPD|Energy Regen)/.test(n))), "SPD and energy are named");
}
assert.ok((await compare({ fight: fight({ ...acheron, gear: null }) })).reason);
// Every path has something to compare
for (const c of CHARACTERS.filter((c, i) => CHARACTERS.findIndex((x) => x.path === c.path && x.role === "dps") === i)) assert.ok((await compare({ fight: fight(person(c.name, null)) })).rows?.length > 5, c.name);

/* What the player has */
const state = { roster: { "hsr:me": { gear: { cone: { id: 1, rank: 5 } } }, "hsr:a": { gear: { cone: { id: 2, rank: 1, level: 80 } } }, "hsr:b": { gear: { cone: { id: 2, rank: 3, level: 70 } } }, "genshin:x": { gear: { weapon: { id: 9, rank: 1 } } }, "hsr:none": {} }, bag: { "hsr:7": 2, "hsr:2": 1, "genshin:8": 1 } };
assert.deepEqual([...ownedBy({ state, gameId: "hsr", id: "me" })], [["2", { rank: 3, level: 70, owner: "b" }], ["7", { rank: 2 }]]);
assert.deepEqual([...ownedBy({ state, gameId: "genshin", id: "y" }).keys()], ["9", "8"]);
assert.deepEqual([signed(0.1234), signed(-0.05), signed(0.0001), signed(-0.0001)], ["+12.3%", "−5.0%", "0%", "0%"]);
assert.deepEqual(["24001", "22008", "21001", "23024", "20001"].map((id) => sourceOf({ id, rarity: { 0: 3, 1: 4, 2: 4 }[id[1]] || 5 })), ["store", "event", "four", "warp", "common"]);
console.log("all weapon checks passed");
