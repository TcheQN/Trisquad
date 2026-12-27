// The Genshin squad planner's data and showcase import, with made-up characters.
import assert from "node:assert/strict";
import { GAMES } from "../src/games/index.js";
import { conditionValues } from "../src/bonuses.js";
import { readShowcase } from "../src/games/genshin/enka.js";

const g = GAMES.genshin, ids = new Set(g.characters.map((c) => c.id)), names = new Set(g.characters.map((c) => c.name));
assert.deepEqual(Object.keys(g.words).filter((k) => !(k in GAMES.hsr.words)), [], "both games have the same words");

// Every day has a stage and an enemy to show, also in cycles that aren't written down yet
for (const day of ["2026-12-27", "2027-01-05", "2027-01-20", "2027-06-01"]) for (const m of g.cyclesFor(day)) {
  assert.ok(m.stages.length, `${m.id} ${day}`);
  assert.ok(g.icons.mode(m.id).length, `${m.id} has a badge`);
  for (const s of m.stages) {
    assert.ok(s.name && s.buff && s.enemies.length);
    for (const e of s.enemies) assert.ok(e.weaknesses.every((x) => g.elements.includes(x)), e.id);
    for (const e of s.enemies) assert.ok(e.id === "unknown" || g.icons.enemy(e).length, `${e.id} needs a picture in icons.js`);
    for (const n of s.only?.guests || []) assert.ok(names.has(n), n);
  }
}
// Listed squads fit the stages and use characters the planner knows
for (const id of ["spiral-abyss", "stygian-onslaught"]) {
  const d = await g.fetchSquads(id), m = g.cyclesFor("2026-12-27").find((x) => x.id === id);
  assert.equal(d.cycle, m.cycle); assert.equal(d.start, m.window.start);
  assert.deepEqual(Object.keys(d.stages), m.stages.map((s) => s.id));
  for (const [team] of Object.values(d.stages).flat()) assert.ok(new Set(team).size === 4 && team.every((x) => ids.has(x)), team.join());
}
await assert.rejects(g.fetchSquads("imaginarium-theater"), /no listed squads/);

// A public showcase
const r = readShowcase({ playerInfo: { nickname: "Someone" }, avatarInfoList: [
  { avatarId: 10000149, talentIdList: [1, 2], propMap: { 4001: { val: "80" } }, skillLevelMap: { 11491: 6, 11492: 9, 11495: 8 }, equipList: [
    { itemId: 15517, weapon: { level: 90, affixMap: { 115517: 1 } }, flat: { rankLevel: 5 } },
    { itemId: 1, reliquary: { level: 21 }, flat: { equipType: "EQUIP_BRACER", setId: 15049, rankLevel: 5, reliquaryMainstat: { mainPropId: "FIGHT_PROP_HP", statValue: 4780 }, reliquarySubstats: [{ appendPropId: "FIGHT_PROP_CRITICAL", statValue: 3.9 }] } }] },
  { avatarId: 19999999 }] });
const [f] = r.found;
assert.deepEqual([f.character.id, f.level, f.eidolon, f.gear.weapon.name, f.gear.weapon.rank, r.player, r.unmapped], ["anastasya", 80, 2, "Silverdawn", 2, "Someone", [19999999]]);
assert.deepEqual([f.gear.talents, f.gear.relics[0].level, f.gear.relics[0].subs], [[6, 9, 8], 20, [["CRIT Rate", "3.9%", 1]]]);

// Endgame bonuses reach only the damage they name
await g.formulas.load();
const by = (id, slot) => ({ ...g.defaults, ...g.characters.find((c) => c.id === id), slot }), target = { level: 100, weaknesses: [] };
const squad = "xiao durin xianyun faruzan".split(" ").map(by), b = (id) => [{ bonus: g.bonuses.find((x) => x.id === id), conditions: {} }];
const plain = g.estimateSquad(squad, target), anemo = g.estimateSquad(squad, target, {}, b("abyss-active-anemo"));
assert.ok(anemo.rows[0].total > plain.rows[0].total * 1.1 && anemo.rows[3].total === plain.rows[3].total);
assert.equal(g.estimateSquad(squad, target, {}, b("abyss-stellar-glimmer")).total, plain.total);
assert.ok(g.estimateSquad(squad, { ...target, res: { anemo: 50 } }).total < plain.total);
assert.equal(conditionValues(g.bonuses[0], {}).here, true);

// The weapon comparison lists every bow, and the equipped one's numbers are the baseline
const c = { ...by("anastasya", 0), gear: { weapon: { id: 15402, rank: 3, level: 90 } } };
const w = await g.weapons.compare({ fight: { member: c, others: [], target, targetName: "a boss", team: {}, bonuses: [] }, owned: new Map([["15517", { rank: 1, level: 90, owner: "ganyu" }]]) });
assert.deepEqual([w.equipped.rank, w.equipped.next.rank], [3, 4]);
assert.equal(w.rows.find((x) => x.id === "15517").group, "owned");
assert.ok(w.rows.length > 30 && w.rows.every((x) => Number.isFinite(x.change) && x.id !== "15402"));
console.log("Genshin planner: ok");
