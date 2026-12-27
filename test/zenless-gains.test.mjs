// Zenless W-Engines, Mindscapes and City Fund picks, with made-up agents and gear.
import assert from "node:assert/strict";
import * as formulas from "../src/games/zzz/formulas.js";
import { BATTLE_PASS } from "../src/games/zzz/battle-pass.js";
import { copyGains } from "../src/games/zzz/copy-gains.js";
import { W_ENGINES } from "../src/games/zzz/gear-names.js";
import { CHARACTERS } from "../src/games/zzz/people.js";
import { teammates } from "../src/games/zzz/teammates.js";
import { NEEDS } from "../src/games/zzz/rotations.js";
import { CITY_FUND, compare, freeOf } from "../src/games/zzz/w-engines.js";
import { effects, engines, agents } from "../vendor/genshin-optimizer/zenless-engine.js";

// Pages ask who the teammates are before the formulas are there
assert.equal(teammates("ellen", (id, slot) => ({ ...CHARACTERS.find((c) => c.id === id), slot })).others.length, 2);
await formulas.load();
const near = (a, b, what) => assert.ok(Math.abs(a - b) < 1e-9, `${what}: ${a}, expected ${b}`);
const discs = [["HP", "2200"], ["ATK", "316"], ["DEF", "184"], ["CRIT DMG", "48%"], ["Ice DMG", "30%"], ["ATK", "30%"]].map((main, i) => ({ set: 32700, slot: i + 1, rarity: 5, level: 15, main, subs: [["CRIT Rate", "7.2%"]] }));
const saved = (weapon, more) => ({ level: 60, eidolon: 0, gear: { weapon, relics: discs }, ...more });
const person = (id, weapon, slot = 0) => ({ ...CHARACTERS.find((c) => c.id === id), ...saved(weapon), slot });
const target = { level: 70, weaknesses: [] }, fight = (member, others = []) => ({ member, others, target, targetName: "A boss", team: {}, bonuses: [] });
const damage = (m, others = []) => formulas.estimateSquad([m, ...others], target).rows[0].total;
const CANNON = { id: 14001, name: "Cannon Rotor", rank: 2, level: 50 }, VISITOR = "14119";

const idOf = (name) => Object.keys(W_ENGINES).find((id) => W_ENGINES[id].name === name);

/* The comparison on a card */
const ellen = person("ellen", CANNON), r = await compare({ fight: fight(ellen), owned: new Map([[VISITOR, { rank: 2, level: 40, owner: "corin" }], ["13015", { rank: 4 }]]) });
const row = (id) => r.rows.find((x) => x.id === id), wear = (id, rank) => ({ ...ellen, gear: { ...ellen.gear, weapon: { id, name: "x", rank, level: 60 } } });
assert.deepEqual([r.equipped.name, r.equipped.rank, r.equipped.level, r.equipped.next.rank], ["Cannon Rotor", 2, 50, 3]);
// Each number is what the squad table would show after the swap, at the real phase
const base = damage(wear(14001, 2));
near(row(VISITOR).change, damage(wear(14119, 2)) / base - 1, "one worn by someone else");
near(row("13015").change, damage(wear(13015, 4)) / base - 1, "one ticked as owned");
near(row("13015").top.change, damage(wear(13015, 5)) / base - 1, "at phase 5");
near(r.equipped.next.change, damage(wear(14001, 3)) / base - 1, "another copy of the equipped one");
assert.deepEqual([VISITOR, "13015", "13013", "12001", "14155", idOf("Housekeeper"), "14104"].map((id) => row(id).group), ["owned", "owned", "free", "free", "free", "check", "pull"]);
assert.ok(row(VISITOR).owner === "corin" && row(VISITOR).level === 40 && !row(VISITOR).top && !row("14001"));
assert.ok(r.rows.every((x) => W_ENGINES[x.id].specialty === "Attack" && x.idle <= x.change + 1e-9 && Number.isFinite(x.change)) && row(VISITOR).idle < row(VISITOR).change);
assert.ok(r.rows.every((x, i) => !i || x.change <= r.rows[i - 1].change));
assert.ok(/without teammates\./.test(r.basis));
{ const x = await compare({ fight: fight(person("jane", null)) }); assert.ok(/Requiem Araneae/.test(x.assumes.at(-1)) && !x.rows.some((y) => y.id === "14165")); }
// With teammates there is a number for the squad, and with nothing on, everything helps
{ const x = await compare({ fight: fight(person("sunna", null, 1), [person("ye-shunguang", null, 0)]) }); assert.equal(x.equipped, null); assert.ok(x.rows.find((y) => W_ENGINES[y.id].name === "Thoughtbop").teamChange > 0.1); }
// Anomaly agents are compared by the squad's damage, and Remielle not at all alone
{ const mates = [person("promeia", null, 0), person("velina", null, 2)], x = await compare({ fight: { ...fight(person("remielle", null, 1), mates), assumed: true } }); assert.ok(x.basis.startsWith("The squad's damage") && x.basis.includes("usual teammates") && x.rows.every((y) => Number.isFinite(y.ownChange) && y.teamChange === undefined)); assert.equal(x.rows[0].name, "Ode of Resurrected Wings"); }
assert.ok((await compare({ fight: fight(person("remielle", null)) })).reason);
// What the formulas don't have gives a reason
assert.ok((await compare({ fight: fight(person("ellen", { id: 14160, name: "Dragonfire Mirage", rank: 1, level: 60 })) })).reason.includes("Dragonfire Mirage"));
assert.ok((await compare({ fight: fight(person("robin", null)) })).reason);

/* Effects that only some agents can set off */
for (const [weapon, list] of Object.entries(NEEDS)) for (const [name, needs] of Object.entries(list)) {
  assert.ok(engines.includes(weapon) && effects(weapon)[name], `${weapon} has ${name}`);
  assert.ok(needs.flat().every((x) => agents.includes(x) || ["fire", "ice", "electric", "ether", "physical", "wind"].includes(x)), `${weapon} ${name}`);
}
{ const id = idOf("Cloudcleave Radiance"), gain = (who) => { const b = formulas.bench(person(who, null), [], target), x = formulas.holding(id, 1); return b.score(x).own / b.score(x, true).own - 1; }; assert.ok(gain("ye-shunguang") > 0.05); near(gain("ellen"), 0, "no Ether Veil, no effect"); }

/* Copies */
const gains = (kind, id, owned, roster = {}, wearer) => copyGains({ kind, id, owned, roster, wearer, pause: async () => {} }), number = (id) => CHARACTERS.find((c) => c.id === id).avatar;
const m = await gains("character", number("ellen"), 2, { ellen: saved(CANNON, { eidolon: 1 }) });
assert.deepEqual(m.rows.map((x) => x.copies), [3, 4, 5, 6, 7]);
// Without a squad, the usual teammates join, with their own W-Engines
{ const { others } = teammates("ellen", (id, slot) => ({ ...CHARACTERS.find((c) => c.id === id), level: 60, eidolon: 0, slot })), at = (eidolon) => damage({ ...ellen, eidolon }, others); assert.ok(m.basis.includes("with Dialyn and Astra Yao") && others.every((o) => o.gear.weapon.id)); near(m.rows[4].change, at(6) / at(1) - 1, "M6 over M1"); }
assert.ok(m.rows.every((x) => !("step" in x) || x.notes.length === 1));
assert.equal(await gains("character", number("ellen"), 7), null);
assert.ok((await gains("character", number("robin"), 1)).reason && (await gains("character", 9999, 1)).reason);
// A support is measured with the player's damage dealer
{ const x = await gains("character", number("soukaku"), 1, { ellen: saved(CANNON) }); assert.ok(x.basis.includes("with Ellen") && x.rows.some((y) => y.teamChange > 0)); }
{ const x = await gains("weapon", VISITOR, 1, { ellen: saved({ id: 14119, name: "Deep Sea Visitor", rank: 1, level: 60 }) }, number("ellen")); assert.deepEqual(x.rows.map((y) => y.copies), [2, 3, 4, 5]); assert.ok(x.equipped && x.rows[3].change > x.rows[0].change); }
{ const x = await gains("weapon", VISITOR, 0, { ellen: saved(CANNON) }, number("ellen")); assert.equal(x.over, "Cannon Rotor P2"); assert.ok(x.rows.length === 1 && x.rows[0].change > 0.1); }
{ const x = await gains("weapon", VISITOR, 0, {}, number("ellen")); assert.ok(!x.rows && x.others.length === 5 && x.others.every((o) => / P5$/.test(o.over) && o.change > 0)); }
assert.ok((await gains("weapon", VISITOR, 0, {}, number("jane"))).reason.includes("can't use"));
assert.ok((await gains("weapon", VISITOR, 1)).reason);

/* The City Fund */
assert.deepEqual(CITY_FUND.map((id) => W_ENGINES[id].specialty).sort(), ["Anomaly", "Armorer", "Attack", "Defense", "Rupture", "Stun", "Support"]);
assert.ok(CITY_FUND.every((id) => W_ENGINES[id].rarity === 4 && !freeOf(id) && formulas.covers(id)));
const measure = (id, bag = {}, weapon = CANNON) => BATTLE_PASS.measure({ id, weapons: CITY_FUND, bag, roster: { [id]: saved(weapon) }, pause: async () => {} });
{
  const x = await measure("ellen", {}, { id: 12001, name: "[Lunar] Pleniluna", rank: 5, level: 60 });
  assert.deepEqual(x.rows.map((y) => [y.name, y.rank]), [["Cannon Rotor", 1]]);
  assert.ok(x.rows[0].gain > 0 && x.free.name && !x.rough);
  assert.deepEqual((await measure("ellen")).rows.map((y) => y.rank), [3]);
  // A better one in the bag is what a pick has to beat
  const y = await measure("ellen", { [VISITOR]: 1 });
  assert.ok(y.equipped.name === "Deep Sea Visitor" && y.rows[0].gain < 0);
  assert.equal(await measure("ellen", { 14001: 5 }), null);
  assert.ok((await measure("robin", {}, null)).reason);
}
console.log("all Zenless gain checks passed");
