import assert from "node:assert/strict";
import { cycleOf, currentModes } from "../src/games/genshin/cycles.js";
import { abyssPay, importRecords, isOurs, mergeGear, readModes, stygianPay, theaterPay } from "../src/games/genshin/records.js";
import { missing } from "../src/games/genshin/gear.js";
import { activeSets, characterOf, gearFromEnka } from "../src/games/genshin/gear.js";
import { capture } from "../src/hoyolab-capture.js";
import { GENSHIN_PAGES, SITES, pageUrl } from "../src/hoyolab-pages.js";
import { genshinStatus } from "../src/hoyolab-status.js";
import { GAMES } from "../src/games/index.js";

// Cycles by date, with a year change
assert.deepEqual(cycleOf("spiral-abyss", "2026-12-27"), { cycle: "December 2026", window: { start: "2026-12-16", end: "2027-01-15" } });
assert.deepEqual(cycleOf("spiral-abyss", "2027-01-15"), cycleOf("spiral-abyss", "2026-12-16"));
assert.equal(cycleOf("spiral-abyss", "2027-01-16").window.end, "2027-02-15");
assert.deepEqual(cycleOf("imaginarium-theater", "2028-02-10").window, { start: "2028-02-01", end: "2028-02-29" });
assert.equal(cycleOf("stygian-onslaught", "2026-12-22"), null); assert.equal(cycleOf("stygian-onslaught", "2027-01-25").cycle, "Version 7.3");
assert.deepEqual(currentModes("2026-12-27").map((m) => m.id), ["spiral-abyss", "imaginarium-theater", "stygian-onslaught"]);
assert.equal(GAMES.genshin.cyclesFor("2027-01-02")[1].cycle, "January 2027");

// Primogems: 50, 50 and 100 at 3, 6 and 9 stars of each floor
const floors = (...stars) => stars.map((star, i) => ({ index: 9 + i, star }));
assert.equal(abyssPay(36, floors(9, 9, 9, 9)), 800); assert.equal(abyssPay(0, []), 0);
assert.equal(abyssPay(31, floors(9, 9, 8, 5)), 200 + 200 + 100 + 50);
assert.equal(abyssPay(33, [{ index: 11, star: 9 }, { index: 12, star: 6 }]), 700, "floors 9 and 10 were skipped");
assert.equal(abyssPay(20, [{ index: 12, star: 6 }]), null, "the rest can't be told apart");
assert.equal(abyssPay(5, floors(9)), null);
assert.deepEqual([theaterPay(10, 0), theaterPay(10, 2), theaterPay(8, 0), theaterPay(3, 0), theaterPay(0, 0)], [800, 1000, 620, 220, 0]);
assert.deepEqual([0, 1, 3, 6].map(stygianPay), [0, 150, 450, 450]);

// Results count only for the live cycle
const at = (s) => Date.parse(`${s}Z`), unix = (s) => String(at(s) / 1000), t = (year, month, day, hour = 4) => ({ year, month, day, hour, minute: 0, second: 0 });
const abyss = { start_time: unix("2026-12-16T09:00"), end_time: unix("2027-01-16T08:59"), total_star: 33, floors: [{ index: 11, star: 9, levels: [] }, { index: 12, star: 6, levels: [{ index: 3, star: 2, battles: [{ index: 1, avatars: [{ id: 10000149 }, { id: 10000005 }] }, { index: 2, avatars: [{ id: 10000128 }] }] }] }] };
const theater = [{ has_data: true, schedule: { start_date_time: t(2026, 12, 1), end_date_time: t(2027, 1, 1, 3) }, stat: { difficulty_id: 4, max_round_id: 10, tarot_finished_cnt: 1 } },
  { has_data: true, schedule: { start_date_time: t(2026, 11, 1), end_date_time: t(2026, 12, 1, 3) }, stat: { max_round_id: 8 } }];
const stygian = [{ schedule: { start_time: unix("2026-12-23T15:00"), end_time: unix("2027-01-26T08:59") }, single: { best: { difficulty: 2 }, challenge: [{ teams: [{ avatar_id: 10000149 }] }] } },
  { schedule: { start_time: unix("2026-11-11T15:00"), end_time: unix("2026-12-15T08:59") }, single: { best: { difficulty: 6 } } }];
const records = { spiral_abyss: abyss, role_combat: theater, hard_challenge: stygian }, now = at("2026-12-27T01:00");
assert.deepEqual(readModes(records, now).map((m) => [m.id, m.cycle, m.stars, m.max, m.extra, m.earned, m.of, m.done]),
  [["spiral-abyss", "December 2026", 33, 36, 0, 700, 800, false], ["imaginarium-theater", "December 2026", 10, 10, 1, 900, 1000, false], ["stygian-onslaught", "Version 7.3", 2, 6, 0, 300, 450, false]]);
assert.deepEqual(readModes(records, at("2027-01-01T03:00")).length, 3, "the Theater switches at 04:00");
assert.deepEqual(readModes(records, at("2027-01-01T05:00")).map((m) => m.id), ["spiral-abyss", "stygian-onslaught"]);
assert.deepEqual(readModes({}, now), []); assert.deepEqual(readModes({ spiral_abyss: {}, role_combat: [{}], hard_challenge: [{}] }, now), [], "empty answers");
assert.equal(readModes({ role_combat: [{ ...theater[0], has_data: false, stat: { max_round_id: 0 } }] }, now)[0].earned, 0);

/** Loads the bookmark in a made-up page, gives it answers, and returns what it would send. */
async function run(site, answers) {
  const nodes = [], el = () => { const n = { style: {}, children: [], append() {}, replaceChildren() {}, setAttribute() {}, remove() {} }; nodes.push(n); return n; };
  const { origin, pathname, href } = new URL(site.records), page = { origin, pathname, href, hash: site.first }; let sent = "";
  const w = { fetch: async (url) => ({ clone: () => ({ text: async () => answers[url] }) }) };
  const names = { window: w, location: page, document: { body: { children: [], append() {} }, createElement: el }, XMLHttpRequest: { prototype: { open() {} } }, addEventListener() {}, navigator: { clipboard: { writeText: async (x) => { sent = x; } } } };
  new Function(...Object.keys(names), `(${capture})("http://localhost:8000/", ${JSON.stringify(SITES)}, 3)`)(...Object.values(names));
  for (const url of Object.keys(answers)) { await w.fetch(url); await new Promise((r) => setTimeout(r)); }
  await nodes.find((n) => n.textContent === "Copy instead").onclick();
  return sent;
}
const api = (path, q = "?role_id=600000001&server=os_euro") => `https://sg-public-api.hoyolab.com/event/game_record/genshin/api/${path}${q}`, answer = (data) => JSON.stringify({ retcode: 0, data });
const secret = { role_id: "600000001", nickname: "Somebody" };
const list = [{ id: 10000149, name: "Anastasya", element: "Cryo", level: 90, rarity: 5, actived_constellation_num: 1, weapon: { id: 15517, level: 90, rarity: 5, affix_level: 1 } },
  { id: 10000007, element: "Geo", level: 80, actived_constellation_num: 6, weapon: { id: 11401, level: 90, affix_level: 5 } }, { id: 19999999, element: "Cryo", level: 1 }];
const detail = [{ base: list[0], weapon: { ...list[0].weapon, name: "Silverdawn" }, relics: [1, 2, 3, 4].map((pos) => ({ id: pos, name: "x", pos, rarity: 5, level: 20, set: { id: 2150011, name: "y" }, main_property: { property_type: 2, value: "4,780", times: 0 }, sub_property_list: [{ property_type: 20, value: "7.0%", times: 1 }] })),
  skills: [{ skill_id: 11491, level: 9 }, { skill_id: 11492, level: 13 }, { skill_id: 11495, level: 8 }], selected_properties: [{ property_type: 2001, base: "900", add: "1,100", final: "2,000" }] }];
const sent = await run(SITES[1], {
  [api("index")]: answer({ role: secret, stats: { role_combat: { max_round_id: 3 } } }), [api("character/list", "")]: answer({ list, ...secret }), [api("character/detail", "")]: answer({ list: detail }),
  [api("spiralAbyss", "?schedule_type=1&role_id=600000001&server=os_euro")]: answer(abyss), [api("spiralAbyss", "?schedule_type=2&server=os_euro")]: answer({ ...abyss, total_star: 1 }),
  [api("role_combat")]: answer({ data: theater, ...secret }), [api("hard_challenge")]: answer({ data: stygian }), [api("hard_challenge/popularity")]: answer({ data: [] }),
});
assert.ok(!/600000001|Somebody|role_id/.test(sent), "no UID or name");
const data = JSON.parse(sent); assert.ok(isOurs(data)); assert.ok(!isOurs({ kind: "squad-planner-hoyolab" }) && !isOurs(null) && !isOurs({ data: { groups: [] } }));
const r = importRecords(data, () => now);
assert.match(r.missing, /number 19999999/);
assert.equal(missing([10000117, 10000118]), "Manekin and Manekina were left out on purpose, because the planner has no damage formulas for them.");
assert.equal(missing([]), "");
assert.deepEqual([r.server, r.bookmark, r.unmapped, r.modes.map((m) => m.earned)], ["europe", 3, [19999999], [700, 900, 300]]);
assert.deepEqual(r.modes[0].teams, { "first-half": ["anastasya", "traveler-geo"], "second-half": ["varka"] }); assert.deepEqual(r.modes[2].teams, { "boss-1": ["anastasya"] });
const [a, geo] = r.found;
assert.deepEqual([a.character.id, a.eidolon, a.level, a.avatar, geo.character.id, geo.gear.weapon], ["anastasya", 1, 90, 10000149, "traveler-geo", { id: 11401, name: "Favonius Sword", rarity: 4, level: 90, rank: 5 }]);
assert.deepEqual([a.gear.weapon.name, a.gear.talents, a.gear.raised, a.gear.sheet], ["Silverdawn", [9, 13, 8], true, { ATK: "2000" }]);
assert.deepEqual([a.gear.relics[0].main, a.gear.relics[0].subs, activeSets(a.gear.relics)], [["HP", "4780"], [["CRIT Rate", "7.0%", 2]], ["4-piece Gladiator's Finale"]]);

// A later import with weapons only keeps the artifacts
assert.equal(mergeGear(a.gear, { weapon: geo.gear.weapon }).relics.length, 4); assert.equal(mergeGear(a.gear, null), a.gear);
// One answer pasted by hand
assert.equal(importRecords({ data: abyss }, () => now).modes[0].earned, 700); assert.equal(importRecords({ data: { list } }, () => now).found.length, 2); assert.equal(importRecords({ data: { list: detail } }, () => now).found[0].gear.relics.length, 4);
// Star Rail's bookmark still works as before
const hsr = JSON.parse(await run(SITES[0], { "https://x/event/game_record/hkrpg/api/avatar/info?server=prod_official_eur": answer({ avatar_list: [{ id: 1310, name: "Firefly" }] }) }));
assert.deepEqual([hsr.game, hsr.server, hsr.avatars[0].id, hsr.bookmark], ["hsr", "prod_official_eur", 1310, 3]); assert.ok(!isOurs(hsr));

// The Traveler by element or by skill, and a public showcase
assert.equal(characterOf(10000007, { element: "Hydro" }).id, "traveler-hydro"); assert.equal(characterOf(10000005, { skills: [100557] }).id, "traveler-dendro"); assert.equal(characterOf(1), null);
const g = gearFromEnka({ skillLevelMap: { 11491: 1, 11492: 9, 11495: 10 }, equipList: [
  { itemId: 1, reliquary: { level: 21 }, flat: { setId: 15001, rankLevel: 5, equipType: "EQUIP_DRESS", reliquaryMainstat: { mainPropId: "FIGHT_PROP_CRITICAL_HURT", statValue: 62.2 }, reliquarySubstats: [{ appendPropId: "FIGHT_PROP_HP", statValue: 299 }] } },
  { itemId: 15517, weapon: { level: 90, promoteLevel: 6, affixMap: { 115517: 2 } }, flat: { rankLevel: 5 } }] }, characterOf(10000149));
assert.deepEqual(g, { weapon: { id: 15517, name: "Silverdawn", rarity: 5, level: 90, rank: 3 }, relics: [{ set: 15001, slot: 5, name: "", level: 20, rarity: 5, main: ["CRIT DMG", "62.2%"], subs: [["HP", "299", 1]] }], talents: [1, 9, 10], raised: false });

// Settings rows
const rows = genshinStatus({ people: [{ gear: a.gear }, { gear: geo.gear }], modes: r.modes.map((m) => ({ id: m.id, result: m })), last: 5, saved: { avatars: 7 } });
assert.deepEqual(rows.map((x) => x.tone), ["ok", "part", "ok", "ok", "ok"]); assert.match(rows[2].text, /33 of 36 stars\. 700 of 800 primogems/); assert.match(rows[3].text, /plus 1 Arcana Challenge\./);
assert.deepEqual(genshinStatus({ people: [], modes: currentModes("2026-12-27"), last: null }).map((x) => x.tone), Array(5).fill("none"));
assert.ok(GENSHIN_PAGES.every((p) => pageUrl(p).includes("/community-game-records-sea/index.html#/ys/")));
console.log("all Genshin record checks passed");
