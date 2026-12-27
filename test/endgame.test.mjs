import assert from "node:assert/strict";
import { cycleStatus, cycleTimes, doneKey, gameDay, serverOfUid, timeLeft } from "../src/endgame.js";
import { buildCycles, mergeCycles, parseTable } from "../src/games/hsr/feed.js";
import { importRecords, readModes, readStats } from "../src/games/hsr/records.js";
import { capture } from "../src/hoyolab-capture.js";

// Servers switch at 04:00 local time
const mode = { id: "as", cycle: "A", window: { start: "2026-11-16", end: "2026-12-27" } };
assert.equal(new Date(cycleTimes(mode.window, "america").end).toISOString(), "2026-12-28T09:00:00.000Z");
assert.equal(new Date(cycleTimes(mode.window, "europe").end).toISOString(), "2026-12-28T03:00:00.000Z");
assert.equal(new Date(cycleTimes(mode.window, "asia").end).toISOString(), "2026-12-27T20:00:00.000Z");
assert.equal(gameDay("america", Date.parse("2026-12-28T08:59:00Z")), "2026-12-27");
assert.equal(gameDay("america", Date.parse("2026-12-28T09:00:00Z")), "2026-12-28");
assert.equal(serverOfUid("600000001"), "america");
assert.equal(serverOfUid("1800000001"), "asia");
assert.equal(serverOfUid("12"), null);

// Alerts
const at = (iso, rec) => cycleStatus(mode, rec, "america", Date.parse(iso));
assert.equal(at("2026-12-01T00:00Z").alert, "open");
assert.equal(at("2026-12-27T03:42Z").alert, "urgent");
assert.equal(at("2026-12-27T03:42Z", { done: true }).alert, null);
assert.equal(at("2026-12-29T00:00Z").phase, "ended");
assert.notEqual(doneKey("hsr", mode), doneKey("hsr", { ...mode, cycle: "B" }));
assert.equal(timeLeft(29 * 3600000), "29 hours");
assert.equal(timeLeft(72 * 3600000), "3 days");

// Feed: only the live cycle, exact text hashes, scrambled node 3 keys
assert.equal(parseTable('[{"N":{"Hash": 17601975022154735331}}]')[0].N.Hash, "17601975022154735331");
const empty = { ScheduleDataChallengeStory: [], ChallengeStoryGroupConfig: [], ChallengeStoryMazeConfig: [], ChallengeStoryMazeTierce: [],
  ScheduleDataChallengeMaze: [], ChallengeGroupConfig: [], ChallengeMazeConfig: [], ChallengeMazeTierce: [], ChallengePeakConfig: [], ChallengePeakGroupConfig: [], MazeBuff: [] };
const mon = (id, weak) => ({ MonsterID: id, MonsterTemplateID: id, MonsterName: { Hash: `n${id}` }, StanceWeakList: weak });
const tables = { ...empty,
  ScheduleDataChallengeBoss: [{ ID: 1, BeginTime: "2026-11-16 04:00:00", EndTime: "2026-12-28 04:00:00" }, { ID: 2, BeginTime: "2026-12-28 04:00:00", EndTime: "2027-02-08 04:00:00" }],
  ChallengeBossGroupConfig: [{ GroupID: 10, ScheduleDataID: 1, TierceID: 105, GroupName: { Hash: "g1" } }, { GroupID: 11, ScheduleDataID: 2, GroupName: { Hash: "g2" } }],
  ChallengeBossMazeConfig: [{ ID: 104, GroupID: 10, Floor: 4, EventIDList1: [1], EventIDList2: [2], DamageType1: ["Fire"], DamageType2: ["Ice"] }],
  ChallengeBossMazeTierce: [{ QQ: 105, ZZ: 104, XX: [3], YY: ["Thunder"] }],
  StageConfig: [1, 2, 3].map((n) => ({ StageID: n, MonsterList: [{ Monster0: n }] })),
  MonsterConfig: [mon(1, ["Thunder", "Fire"]), mon(2, []), mon(3, ["Wind"])], MonsterTemplateConfig: [] };
const built = buildCycles(tables, { g1: "A", n1: "Kafka", n2: "Two", n3: "Three" }, Date.parse("2026-12-27T00:00Z"));
assert.deepEqual(built.missing, []);
assert.equal(built.cycles.length, 1);
assert.deepEqual(built.cycles[0].window, { start: "2026-11-16", end: "2026-12-27" });
assert.deepEqual(built.cycles[0].stages.map((s) => s.enemies[0].weaknesses), [["Fire", "Lightning"], ["Ice"], ["Wind"]]);
assert.deepEqual(built.cycles[0].stages.map((s) => s.enemies[0].verified), [true, false, true]);

// Hand-written buffs and ids survive a merge
const own = { ...built.cycles[0], conditions: [{ label: "x", note: "y" }], stages: [{ id: "node-1", name: "Node 1", buff: "mine", enemies: [{ id: "kafka", name: "Kafka (boss)", weaknesses: [] }] }] };
const merged = mergeCycles([own], built.cycles)[0];
assert.equal(merged.stages[0].buff, "mine");
assert.equal(merged.stages[0].enemies[0].id, "kafka");
assert.deepEqual(merged.stages[0].enemies[0].weaknesses, ["Fire", "Lightning"]);
assert.equal(mergeCycles([own], [{ ...built.cycles[0], cycle: "New" }]).length, 2);

// HoYoLAB results
const t = (month, d, year = 2026) => ({ year, month, day: d, hour: 4, minute: 0 });
const now = Date.parse("2026-12-26T22:42Z");
const res = readModes({
  challenge: { star_num: 30, has_data: true, groups: [{ begin_time: t(12, 14), end_time: t(1, 25, 2027) }, { begin_time: t(11, 2), end_time: t(12, 14) }] },
  challenge_boss: { star_num: "12", extra_star_num: 3, has_data: true, groups: [{ begin_time: t(11, 16), end_time: t(12, 28) }] },
  challenge_story: { star_num: 12, has_data: true, groups: [{ begin_time: t(10, 19), end_time: t(11, 30) }] },
  challenge_peak: { challenge_peak_records: [{ group: { begin_time: t(12, 23), end_time: t(2, 3, 2027) }, mob_stars: 9, boss_stars: 3 }] },
}, now);
assert.deepEqual(res.map((r) => [r.id, r.stars, r.done]), [["memory-of-chaos", 30, false], ["apocalyptic-shadow", 12, true], ["anomaly-arbitration", 12, true]]);
assert.deepEqual(res[0].window, { start: "2026-12-14", end: "2027-01-24" });
assert.deepEqual(readStats([{ property_type: 2, final: "3120" }, { property_type: 5, final: "72.4%" }, { property_type: 6, final: "150.1%" }, { property_type: 18, final: "38.8%" }], "Lightning"),
  { atk: 3120, critRate: 0.724, critDmg: 1.501, dmgBoost: 0.388 });

// One answer saved by hand works too
const raw = (data) => importRecords(JSON.stringify({ retcode: 0, data }), [], () => now);
const boss = await raw({ star_num: 12, has_data: true, groups: [{ begin_time: t(11, 16), end_time: t(12, 28), upper_boss: {} }] });
assert.equal(boss.modes[0].id, "apocalyptic-shadow");
await assert.rejects(importRecords("hello", [], () => now), /isn't data/);

// The capture script must never touch login data
assert.ok(!/document\.cookie|localStorage|sessionStorage|indexedDB|setRequestHeader/.test(capture.toString()));
// Characters: one the public list knows, one it does not, pasted twice
globalThis.fetch = async () => ({ ok: true, json: async () => ({ 1310: { name: "Firefly", element: "Fire", path: "Warrior" } }) });
const line = JSON.stringify({ retcode: 0, data: { avatar_list: [
  { id: 1310, name: "Firefly", element: "fire", base_type: 1, level: 80, rank: 3, properties: [{ property_type: 2, final: "2500" }, { property_type: 14, final: "38.8%" }] },
  { id: 9999, name: "Newcomer", element: "ice", base_type: 1, level: 70, rank: 0, properties: [] },
] } });
const both = await importRecords(`${line}\n\n${line}`, [], () => now);
assert.deepEqual(both.unmapped, []);
assert.deepEqual(both.found[0].stats, { atk: 2500, dmgBoost: 0.388 });
assert.deepEqual(both.found[1].character, { id: "av9999", name: "Newcomer", element: "Ice", path: "Destruction" });

console.log("all endgame checks passed");
