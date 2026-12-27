import assert from "node:assert/strict";
import { CHARACTERS, canonicalId } from "../src/games/hsr/people.js";
import { ELEMENTS, PATHS } from "../src/games/hsr/data.js";
import { activeSets, gearFromEnka, gearFromHoyolab } from "../src/games/hsr/gear.js";
import { safeIcon } from "../src/games/hsr/icons.js";
import { mergeCycles } from "../src/games/hsr/feed.js";
import { fetchSquads, phasesFor, readTeams } from "../src/games/hsr/squads.js";
import { importRecords, readModes } from "../src/games/hsr/records.js";
import { readiness, suggestSquad } from "../src/suggest.js";
import { moveSource, outranks, withDefaults } from "../src/settings.js";
import { matches } from "../src/roster-ui.js";

// Characters
for (const key of ["id", "avatar", "slug"]) assert.equal(new Set(CHARACTERS.map((c) => c[key])).size, CHARACTERS.length, key);
for (const c of CHARACTERS) assert.ok(ELEMENTS.includes(c.element) && PATHS.includes(c.path) && ["dps", "support", "sustain"].includes(c.role), c.name);
assert.equal(canonicalId("av8010"), "av8009");
assert.equal(canonicalId("av1506"), "av1506");

// Gear, from both imports. A missing light cone must not break anything.
const relic = (id, type, value, props = []) => ({ id, level: 15, rarity: 5, main_property: { property_type: type, value }, properties: props });
const g = gearFromHoyolab({ equip: null, relics: [relic(61171, 27, "705", [{ property_type: 52, value: "3.2%", times: 1 }]), relic(61172, 29, "352")], ornaments: [relic(63015, 18, "38.8%")], properties: [{ property_type: 4, final: "135" }, { property_type: 7, final: "0.0%" }] });
assert.equal(g.cone, null);
assert.deepEqual(g.relics[0].subs, [["CRIT Rate", "3.2%", 1]]);
assert.deepEqual([g.relics[0].set, g.relics[0].slot, g.relics[2].set, g.relics[2].slot], [117, 1, 301, 5]);
assert.deepEqual(g.relics[2].main, ["Lightning DMG", "38.8%"]);
assert.deepEqual(g.sheet, { SPD: "135" });
assert.equal(activeSets(g.relics).length, 1);
const e = gearFromEnka({ equipment: { tid: 24006, level: 80, rank: 5 }, relicList: [{ tid: 61011, level: 15, _flat: { props: [{ type: "HPDelta", value: 705.6 }, { type: "CriticalChanceBase", value: 0.0583 }] }, subAffixList: [{ cnt: 2 }] }] });
assert.equal(e.cone.name, "Elation Brimming With Blessings");
assert.deepEqual([e.relics[0].main, e.relics[0].subs], [["HP", "705"], [["CRIT Rate", "5.8%", 2]]]);
assert.equal(gearFromHoyolab({}), null);
assert.equal(safeIcon("https://act-webstatic.hoyoverse.com/a.png"), "https://act-webstatic.hoyoverse.com/a.png");
for (const bad of ["https://hoyoverse.com.evil.com/a.png", "javascript:alert(1)", "https://evilhoyoverse.com/a.png", undefined]) assert.equal(safeIcon(bad), null);

// Squads used in the finished runs
const t = (month, day) => ({ year: 2026, month, day, hour: 4 });
const [as] = readModes({ challenge_boss: { star_num: 12, has_data: true, groups: [{ begin_time: t(11, 16), end_time: t(12, 28) }], all_floor_detail: [{ node_1: { avatars: [{ id: 1308 }, { id: 8010 }] }, node_2: { avatars: [] } }] } }, Date.UTC(2026, 11, 20));
assert.deepEqual(as.teams, { "node-1": [1308, 8010] });
const got = await importRecords(JSON.stringify({ kind: "squad-planner-hoyolab", records: {}, avatars: [{ id: 1310, level: 80, rank: 1, equip: null, relics: [relic(61171, 27, "705")] }] }), CHARACTERS, () => 0);
assert.equal(got.found[0].character.id, "firefly");
assert.equal(got.found[0].gear.relics.length, 1);

// Prydwen's data
const row = (a, b, c, d, rate, avg) => ({ char_one: a, char_two: b, char_three: c, char_four: d, app_rate: rate, avg_round: avg });
assert.deepEqual(readTeams([row("acheron", "aha", "pela", "someone-new", 2, 99.99), row("kafka", "aha", "pela", "gallagher", 5, 3700)]),
  [[["kafka", "av1511", "pela", "gallagher"], 5, 3700], [["acheron", "av1511", "pela", "someone-new"], 2, null]]);
const config = { "4.6.10": { as: { name: "Old", start: "05/10/2026" } }, "4.6.9": { as: { name: "Older" } }, "4.7.1": { collect_date: "18/11/2026", as: null, moc: { name: "M", start: "02/11/2026" } } };
assert.deepEqual(phasesFor(config, "as"), ["4.6.10", "4.6.9"]);
globalThis.fetch = async (u) => (u.endsWith("config.json") ? { ok: true, json: async () => config } : u.includes("12-3") ? { ok: false, status: 404 } : { ok: true, json: async () => [row("kafka", "aha", "pela", "gallagher", 5, 7.5)] });
const sq = await fetchSquads("memory-of-chaos");
assert.deepEqual([sq.cycle, sq.start, sq.collected, sq.lower, Object.keys(sq.stages).length], ["M", "2026-11-02", "2026-11-18", true, 2]);

// Suggestions
const who = (id, role, element = "Ice", power = 1) => ({ id, role, element, power, ready: 1 });
const pool = [who("d1", "dps", "Fire", 9), who("d2", "dps", "Ice", 1), who("s1", "support"), who("s2", "support"), who("s3", "support"), who("h", "sustain")];
const base = { pool, weak: new Set(["Fire"]), roleOf: (id) => (id === "x" ? "support" : "dps") };
assert.deepEqual(suggestSquad({ ...base, teams: [[["d2", "s1", "s2", "h"], 5, 3000], [["d1", "s1", "s2", "h"], 5, 3000]] }).team, 1); // weakness decides
assert.deepEqual(suggestSquad({ ...base, teams: [[["d1", "x", "s2", "h"], 5, 3000]] }).swap, { out: "x", in: "s1" });
assert.equal(suggestSquad({ ...base, teams: [[["y", "s1", "s2", "h"], 5, 3000]] }).team, -1); // never swaps the main damage dealer
assert.deepEqual(suggestSquad(base).ids, ["d1", "s1", "s2", "h"]);
assert.equal(suggestSquad({ ...base, weak: new Set(), lower: true, teams: [[["d1", "s1", "s2", "h"], 5, 9], [["d1", "s1", "s3", "h"], 5, 4]] }).team, 1); // fewer cycles is better
assert.equal(suggestSquad({ ...base, pool: [] }), null);
assert.ok(readiness({ level: 80, gear: { relics: Array(6) } }) > readiness({ level: 80 }) && readiness({ level: 80 }) > readiness({ level: 40 }));

// Settings and source order
const s = withDefaults({ enemySources: [["files", true], ["gone", true], ["notes", false]] });
assert.deepEqual(s.enemySources, [["files", true], ["notes", true], ["own", true]]);
assert.ok(outranks(s.enemySources, "files", "own") && !outranks([["own", false], ["files", true]], "own", "files"));
assert.deepEqual(moveSource(s.enemySources, "own", -1).map((x) => x[0]), ["files", "own", "notes"]);
const cycle = (el) => ({ id: "m", cycle: "C", window: { start: "2026-01-01", end: null }, stages: [{ id: "a", enemies: [{ id: "e", name: "Boss", weaknesses: [el], verified: true }] }] });
const first = (notesFirst) => mergeCycles([cycle("Fire")], [cycle("Ice")], notesFirst)[0].stages[0].enemies[0];
assert.deepEqual([first(false).source, first(false).weaknesses, first(true).source, first(true).weaknesses], ["files", ["Ice"], "notes", ["Fire"]]);

// Filters
const f = { text: "dr ra", rarity: [5], element: [], type: ["Hunt"], role: [] };
assert.deepEqual(CHARACTERS.filter((c) => matches(c, f, (x) => x.role, (x) => x.path)).map((c) => c.name), ["Dr. Ratio"]);
console.log("all planner checks passed");

// Relics read from screenshots become the shape the cards use
const { fromScan } = await import("../src/relics-ui.js");
const spare = fromScan({ setId: "301", slot: "Link Rope", name: "Rope", level: 15, rarity: 5, equipped: false, main: { name: "Energy Regeneration Rate", percent: true, value: 19.4 }, subs: [{ name: "SPD", percent: false, value: 4 }], preview: [] }, "k");
assert.deepEqual([spare.set, spare.slot, spare.main, spare.subs], [301, 6, ["Energy Regen", "19.4%"], [["SPD", "4", 1]]]);
