// The gain per copy of a character or light cone, with made-up characters.
import assert from "node:assert/strict";
import { CHARACTERS } from "../src/games/hsr/people.js";
import { estimateSquad } from "../src/games/hsr/formulas.js";
import { EIDOLONS } from "../src/games/hsr/eidolons.js";
import { copyGains } from "../src/games/hsr/copy-gains.js";
import { copyGains as zenless } from "../src/games/zzz/w-engines.js";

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
// What the number leaves out, by Eidolon: Kafka's E4 gives energy, and nothing is said for a pure damage one
{ const k = (await gains("1005", 1)).rows; assert.match(k.find((x) => x.copies === 5).notes.join(), /energy/); assert.deepEqual(n.rows[0].notes, []); assert.ok(CHARACTERS.every((c) => EIDOLONS[c.avatar]?.split(" ").length === 6), "every character is in eidolons.js"); }
// Light cones, through the character who wears them
const cone = await gains("23024", 1, { acheron: saved(0) }, "weapon");
assert.deepEqual(cone.rows.map((x) => x.copies), [2, 3, 4, 5]);
near(cone.rows[3].change, damage(0, 5) / damage(0) - 1, "S5");
assert.ok((await gains("23024", 1, {}, "weapon")).reason);
// The first copy, against what the featured character wears
const first = (id, wearer, roster = {}) => copyGains({ kind: "weapon", id, owned: 0, wearer, roster, pause });
{
  const on = saved(0); on.gear.cone = { id: 21001, name: "Good Night and Sleep Well", rank: 5, level: 60 };
  const x = await first("23024", "1308", { acheron: on }), other = { ...on, gear: { ...on.gear, cone: { ...on.gear.cone, level: 80 } } };
  const was = estimateSquad([{ ...CHARACTERS.find((c) => c.id === "acheron"), ...other }], { level: 95, weaknesses: ["Lightning"], count: 1 }).total;
  assert.deepEqual([x.over, x.rows.map((y) => y.copies)], ["Good Night and Sleep Well S5", [1, 2, 3, 4, 5]]);
  near(x.rows[0].change, damage(0) / was - 1, "S1 over the equipped one"); near(x.rows[4].change, damage(0, 5) / was - 1, "S5 over the equipped one");
  const none = await first("23024", "1308");
  assert.ok(/ S1$/.test(none.over) && none.assumes[0].includes(none.over) && /don't have this character yet/.test(none.assumes[0]) && none.rows[0].change > 0);
  const bare = saved(0); bare.gear.cone = null;
  assert.ok((await first("23024", "1308", { acheron: bare })).assumes[1].includes("No other light cone is saved"));
  assert.ok((await first("23024", "1309", { acheron: saved(0) })).reason.includes("can't use"));
  assert.ok((await first("23024", null)).reason);
  assert.ok(!("over" in cone) && (await copyGains({ kind: "weapon", id: "23024", owned: 1, wearer: "1308", roster: {}, pause })).rows.length === 4, "owned but worn by nobody");
  // The light cones on banners now
  for (const [lc, who] of [["23066", "1514"], ["23067", "1515"], ["23063", "1512"], ["23064", "1513"]]) { const y = await first(lc, who, { acheron: saved(0) }); assert.ok(y.over && y.rows.every((r) => Number.isFinite(r.change ?? r.teamChange)) && (y.rows[4].change ?? y.rows[4].teamChange) > 0, `${lc}: ${JSON.stringify(y)}`); if (process.env.SHOW) console.log(lc, y.over, y.rows.map((r) => ((r.change ?? r.teamChange) * 100).toFixed(1)).join(" "), y.basis, y.assumes); }
}
// Zenless W-Engines have no numbers yet, only a link to a guide
{
  for (const owned of [0, 1]) {
    const x = await zenless({ kind: "weapon", id: "14160", owned });
    assert.ok(x.reason && !x.rows && x.source.url.endsWith("/sunbringer"));
  }
  assert.deepEqual(await zenless({ kind: "weapon", id: "14165", owned: 0 }), { reason: "No estimate yet." });
  assert.equal(await zenless({ kind: "character", id: "1601", owned: 1 }), null);
}
// Supports count through the player's damage dealers
assert.ok((await gains("1309", 1)).reason.includes("mainly helps others"));
const robin = await gains("1309", 1, { acheron: saved(0) });
assert.ok(robin.basis.includes("Acheron") && robin.rows[0].teamChange > 0.01 && robin.rows[0].change === undefined);
{ const yao = await gains("1515", 1, { acheron: saved(0) }); assert.ok(yao.rows[0].teamChange >= 0 && /Astra Yao and Acheron/.test(yao.basis), yao.basis); assert.ok(/without what they add/.test((await gains("1515", 1)).basis)); }
// Every character gives numbers that make sense, or a reason
for (const c of CHARACTERS) {
  const x = await gains(c.avatar, 1, c.id === "acheron" ? {} : { acheron: saved(0) });
  assert.ok(x.reason || (x.rows.length === 6 && x.rows.every((y) => (y.change ?? y.teamChange) > -0.02 && (y.change ?? y.teamChange) < 20)), `${c.name}: ${JSON.stringify(x.rows)}`);
}
assert.ok((await gains("9999", 1)).reason);
console.log("all copy checks passed");
