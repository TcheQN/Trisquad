// The bookmark on Zenless's HoYoLAB pages, and what the planner makes of it, with made-up answers.
import assert from "node:assert/strict";
import { capture } from "../src/hoyolab-capture.js";
import { SITES, ZENLESS_PAGES, pageUrl } from "../src/hoyolab-pages.js";
import { zenlessStatus } from "../src/hoyolab-status.js";
import { levelsRaised } from "../src/games/zzz/gear.js";
import { withEvents } from "../src/gacha/events.js";
import { earnings } from "../src/gacha/math.js";
import { ZZZ } from "../src/gacha/zzz.js";
import { importRecords, isOurs } from "../src/games/zzz/records.js";

const home = "https://sg-public-api.hoyolab.com/event/game_record_zzz/api/zzz/index?role_id=1000000001&server=prod_gf_us";
const site = SITES.find((s) => s.id === "zzz"), api = (path) => `https://sg-public-api.hoyolab.com/event/game_record_zzz/api/zzz/avatar/${path}server=prod_gf_us&role_id=1000000001`, secret = { uid: "1000000001", nickname: "Somebody" };
const prop = (property_id, base, level) => ({ property_name: "x", property_id, base, ...(level && { level }) }), skill = (skill_type, level) => ({ skill_type, level, items: [{ title: "x", text: "y" }] });
const list = [{ id: 1191, level: 60, rank: 3, name_mi18n: "Ellen", avatar_profession: 1 }, { id: 1031, level: 50, rank: 0, avatar_profession: 4 }, { id: 9999, level: 1, rank: 0, avatar_profession: 1 }];
const details = {
  1191: { ...list[0], ...secret, weapon: { id: 14119, name: "Deep Sea Visitor", level: 60, star: 2, rarity: "S" }, skills: [skill(0, 14), skill(1, 13), skill(2, 10), skill(3, 14), skill(6, 9), skill(5, 7)],
    equip: [{ id: 31044, level: 15, rarity: "S", equipment_type: 4, equip_suit: { suit_id: 31000, name: "x" }, main_properties: [prop(21103, "48%")], properties: [prop(12102, "9%", 3), prop(11103, "1,120", 2)] }] },
  1031: { ...list[1], weapon: null, equip: [], skills: [skill(0, 5), skill(5, 1)] },
};
const answer = (data) => JSON.stringify({ retcode: 0, data }), answers = { [api("basic?")]: answer({ avatar_list: list, ...secret }), ...Object.fromEntries(Object.entries(details).map(([id, a]) => [api(`info?id_list[]=${id}&`), answer({ avatar_list: [a] })])) };

/** A made-up page that loads what its address asks for, as the site does, with the bookmark's box in it. */
function open(replies = answers, hold = () => null, check = 1) {
  const nodes = [], el = () => { const n = { style: {}, children: [], append() {}, replaceChildren() {}, setAttribute() {}, remove() {} }; nodes.push(n); return n; }, seen = [];
  const { origin, pathname, href } = new URL(site.records), w = { fetch: async (url) => { await hold(url); return { clone: () => ({ text: async () => replies[url] }) }; } }; let hash = site.first, sent = "", shown = "", move, kept = new Set();
  const ask = (id) => { seen.push(`agent ${id}`); if (!kept.has(id)) w.fetch(api(`info?id_list[]=${id}&`)); if (details[id]) kept.add(id); };
  const page = { origin, pathname, href, get hash() { return hash; }, set hash(h) {
    hash = h; seen.push(h); clearTimeout(move);
    // As in the site's own code: it checks the account before it moves, and another address before then cancels the move.
    // The list needs the account in its address, and going from one agent's address to another's loads nothing.
    move = setTimeout(() => {
      const id = /roles\/(\d+)\/detail/.exec(h)?.[1], stays = /detail/.test(shown) && id;
      shown = h;
      if (h === "#/zzz") w.fetch(home);
      if (h.split("?")[0] === "#/zzz/roles/all") w.fetch(api(/role_id=1/.test(h) ? "basic?" : "none?"));
      if (id && !stays) { kept = new Set(); w.fetch(api("basic?")); ask(id); }
    }, check);
  } };
  const names = { window: w, location: page, document: { body: { children: [], append() {} }, createElement: el, querySelectorAll: () => (/detail/.test(shown) ? list.map((a) => ({ click: () => ask(String(a.id)) })) : []) }, XMLHttpRequest: { prototype: { open() {} } }, addEventListener() {}, navigator: { clipboard: { writeText: async (x) => { sent = x; } } },
    // The page's waits pass at once
    setTimeout: (f, ms) => setTimeout(f, ms / 100), clearTimeout };
  new Function(...Object.keys(names), `(${capture})("http://localhost:8000/", ${JSON.stringify(SITES)}, 4)`)(...Object.values(names));
  const button = (text) => nodes.find((n) => n.onclick && text.test(n.textContent)), tick = (ms = 20) => new Promise((r) => setTimeout(r, ms));
  /** Waits for a button, however busy the computer is. */
  const until = async (text) => { for (let i = 0; i < 300 && !button(text); i++) await tick(10); };
  return { seen, until, async load(url) { await w.fetch(url); await tick(5); }, at(h) { hash = shown = h; }, had(id) { kept.add(id); }, button, tick, said: (text) => nodes.some((n) => text.test(n.textContent)), async copy() { await button(/Copy/).onclick(); return sent; } };
}
const p = open();
p.button(/^Next: Agents/).onclick(); await p.until(/^Read 3/);
assert.match(p.button(/^Read 3 agents' gear/).textContent, /gear/);
await p.button(/^Read 3/).onclick();
assert.deepEqual(p.seen.filter((h) => /^agent/.test(h)), ["agent 1191", "agent 1031", "agent 9999"], "each agent once");
assert.equal(p.seen.filter((h) => /detail/.test(h)).length, 1, "one page, and the rest from its pictures");

// A slow account check, and a bookmark pressed on an agent's page that the site had already loaded
{
  const x = open(answers, () => null, 30); x.at("#/zzz/roles/1191/detail?role_id=1000000001&server=prod_gf_us"); x.had("1191"); x.had("1031");
  x.button(/^Next: Agents/).onclick(); await x.until(/^Read 3/);
  x.at("#/zzz/roles/1191/detail?role_id=1000000001&server=prod_gf_us");
  await x.button(/^Read 3/).onclick();
  assert.deepEqual(JSON.parse(await x.copy()).details.map((a) => a.id), [1191, 1031], "both agents' gear came in");
}

// The list's page is asked for with the account the site's own address names, and the box says what it's doing
{
  const x = open({}); x.at("#/zzz?role_id=1000000001&server=prod_gf_us"); x.button(/^Next: Agents/).onclick();
  assert.ok(x.seen.includes("#/zzz/roles/all?role_id=1000000001&server=prod_gf_us") && x.said(/^Opening Agents…/) && x.button(/^Opening Agents/).disabled);
  await x.tick(400);
  // With no answer it says what to do
  assert.ok(x.said(/didn't open your agents by itself/));
}
{
  let answer; const x = open(answers, (url) => (/basic/.test(url) ? new Promise((done) => { answer = done; }) : null));
  x.button(/^Next: Agents/).onclick(); await x.tick(250);
  assert.ok(x.said(/^Loading Agents…/) && x.seen.at(-1).startsWith("#/zzz/roles/all?"), "a slow answer isn't left behind");
  answer(); await x.until(/^Read 3/); assert.ok(x.button(/^Read 3 agents' gear/));
}

// When HoYoLAB refuses, it stops at once. The next press goes on with the other agents
const no = JSON.stringify({ retcode: 10101, message: "x", data: null }), first = api("info?id_list[]=1191&"), busy = open({ ...answers, [first]: no }), asked = () => busy.seen.filter((h) => /^agent/.test(h)).map((h) => h.slice(6));
busy.button(/^Next: Agents/).onclick(); await busy.until(/^Read 3/); await busy.button(/^Read 3/).onclick();
assert.deepEqual(asked(), ["1191"], "nothing more is asked after a refusal"); assert.ok(busy.said(/refused the last page \(code 10101\)/));
await busy.button(/^Read 3/).onclick(); assert.deepEqual(asked().slice(0, 2), ["1191", "1031"]);

const sent = await p.copy();
assert.ok(!/1000000001|Somebody|role_id|uid/.test(sent), "no UID or name");
const data = JSON.parse(sent); assert.ok(isOurs(data)); assert.ok(!isOurs({ ...data, game: "hsr" }) && !isOurs(null) && !isOurs({ data: { avatar_list: [{ base_type: 1 }] } }));

const clock = () => Date.UTC(2026, 11, 28, 12), r = importRecords(data, clock), [ellen, nicole] = r.found;
assert.deepEqual([r.game, r.server, r.bookmark, r.modes, r.unmapped], ["zzz", "america", 4, [], [9999]]); assert.match(r.missing, /number 9999/);
assert.deepEqual([ellen.character.id, ellen.level, ellen.eidolon, nicole.character.id, nicole.level], ["ellen", 60, 3, "nicole", 50]);
assert.deepEqual(ellen.gear, { weapon: { id: 14119, name: "Deep Sea Visitor", rarity: 5, level: 60, rank: 2 }, core: 6, skills: { basic: 12, special: 11, dodge: 8, chain: 12, assist: 7 },
  relics: [{ set: 31000, slot: 4, name: "", level: 15, rarity: 5, main: ["CRIT DMG", "48%"], subs: [["ATK", "9%", 3], ["HP", "1120", 2]] }] });
assert.deepEqual(nicole.gear, { weapon: null, relics: [], skills: { basic: 5 }, core: 0 });
// Skill levels that don't count Mindscapes stay as they are
assert.equal(levelsRaised([{ rank: 6, skills: [skill(0, 12)] }]), false);
// The list alone keeps saved gear, and one answer pasted by hand works
assert.equal(importRecords({ ...data, details: undefined }, clock).found[0].gear, null);
const pasted = { retcode: 0, data: { avatar_list: [details[1191]] } }; assert.ok(isOurs(pasted)); assert.equal(importRecords(pasted, clock).found[0].gear.weapon.rank, 2);

// Settings rows, and addresses that hold nothing about an account
assert.deepEqual(zenlessStatus({ people: [{ gear: {} }, {}], saved: { avatars: 5 } }).map((x) => x.tone), ["ok", "part", "none"]);
assert.deepEqual(zenlessStatus({ people: [{ gear: {} }] }).map((x) => x.tone), ["none", "none", "none"], "agents by UID aren't from HoYoLAB");
assert.ok(ZENLESS_PAGES.every((x) => !/\d{6}/.test(pageUrl(x))));

// Endgame results, in the shape of the site's own answers
const person = (id) => ({ id, level: 60, rank: 1, rarity: "S", role_square_url: "x" }), time = (month, day, year = 2026) => ({ year, month, day, hour: 4, minute: 0, second: 0 });
const room = (id, rating, score) => ({ layer_id: 1, rating, score, max_score: 40000, monster_pic: "x", buffer: { title: "x", text: "y" }, avatar_list: id ? [person(id)] : [], battle_time: 90 });
const shiyu = (v) => ({ hadal_ver: "v2", nick_name: "Somebody", icon: "x", hadal_info_v2: { zone_id: 1, pass_fifth_floor: true, brief: { score: 101234, max_score: 120000, rating: "S+", rank_percent: 512, challenge_time: time(12, 26) },
  fourth_layer_detail: { rating: "S", layer_challenge_info_list: [] }, fitfh_layer_detail: { layer_challenge_info_list: [room(1191, "S", 34000), room(1031, "S", 33000), room(9999, "S", 34234)] },
  hadal_begin_time: time(12, 25), hadal_end_time: time(1, 8, 2027), begin_time: "0", end_time: "0", ...v } });
const fight = (id, star, name) => ({ score: 21000, star, total_star: 3, challenge_time: time(12, 26), boss: [{ name, icon: "x" }], buffer: [], avatar_list: [person(id)] });
const assault = (v) => ({ nick_name: "Somebody", avatar_icon: "x", zone_id: 1, has_data: true, start_time: time(12, 18), end_time: time(1, 1, 2027), total_star: 5, total_score: 42000, rank_percent: 512, has_hard: true,
  list: [fight(1191, 3, "Girtablullu"), fight(1031, 2, "Newborn Chain - Nameless Kelim")], hard_list: [fight(1191, 2, "x")], ...v });
const record = (path, params) => `https://sg-act-public-api.hoyolab.com/event/game_record_zzz/api/zzz/${path}?${params}`, ids = "role_id=1000000001&server=prod_gf_us", uid = "uid=1000000001&region=prod_gf_us";
async function results(a, b) {
  const replies = { [record("hadal_info_v2", `${ids}&schedule_type=1`)]: answer(a), [record("hadal_info_v2", `${ids}&schedule_type=2`)]: answer(shiyu({ pass_fifth_floor: false })),
    [record("hadal_mem_detail_v2", `${uid}&schedule_type=1`)]: answer(b), [record("hadal_mem_detail_v2", `${uid}&schedule_type=2`)]: answer(assault({ total_star: 0 })) };
  const x = open(replies); for (const url of Object.keys(replies)) await x.load(url);
  const text = await x.copy(); assert.ok(!/1000000001|Somebody/.test(text), "no UID or name");
  return importRecords(JSON.parse(text), clock);
}
{
  const { server, modes: [s, d] } = await results(shiyu(), assault());
  assert.equal(server, "america");
  assert.deepEqual([s.id, s.window.start, s.stars, s.rating, s.score, s.earned, s.done], ["shiyu-defense", "2026-12-25", 3, "S+", 101234, 780, true]);
  assert.deepEqual(s.teams, { "room-1": ["ellen"], "room-2": ["nicole"], "room-3": ["av9999"] });
  assert.deepEqual([d.id, d.window.start, d.stars, d.extra, d.earned, d.done], ["deadly-assault", "2026-12-18", 5, 2, 250, false]);
  assert.deepEqual(d.teams, { "trial-3": ["ellen"], "trial-1": ["nicole"], adversity: ["ellen"] }, "squads go with their boss");
}
{
  // An A leaves some Polychrome, and the record doesn't say how much. Six stars leave none
  const { modes: [s, d] } = await results(shiyu({ brief: { score: 60000, rating: "A" } }), assault({ total_star: 6 }));
  assert.deepEqual([s.stars, s.earned, s.done, d.earned, d.done], [2, null, false, 300, true]);
}
{
  // Not played yet is a result too, and a cycle that is over isn't
  const { modes } = await results(shiyu({ pass_fifth_floor: false, brief: null, fitfh_layer_detail: null, fourth_layer_detail: null }), assault({ start_time: time(12, 4), end_time: time(12, 18) }));
  assert.deepEqual(modes.map((m) => [m.id, m.stars, m.done]), [["shiyu-defense", 0, false]]);
  assert.deepEqual((await results({ hadal_ver: "v1", hadal_info_v1: {} }, assault({ has_data: false, list: [], total_star: 0 }))).modes.map((m) => [m.id, m.earned]), [["deadly-assault", 0]]);
}
{
  const rows = (result) => zenlessStatus({ people: [], modes: [{ id: "shiyu-defense", result }, { id: "deadly-assault" }] }).slice(2, 4);
  assert.match(rows()[0].text, /Not imported/); assert.match(rows({ max: 3, stars: 3, rating: "S+", score: 101234, earned: 780, of: 780, done: true })[0].text, /S\+, 101,234 points\. 780 of 780/);
}
// Events: what's left counts in the gacha planner in place of its estimates
{
  const at = Date.UTC(2026, 11, 28, 12), s = (ms) => String(ms / 1000), event = (id, state, all, got, more) => ({ activity_id: id, name: `Event ${id}`, state, monochrome_cnt: all, monochrome_got_cnt: got, start_ts: s(at - 864e5), end_ts: s(at + 5 * 864e5), left_end_ts: "1", ...more });
  const x = open(), url = "https://sg-act-public-api.hoyolab.com/event/game_record_zzz/api/zzz/activity_calendar";
  const y = open({ [url]: answer({ nick_name: "Somebody", activity_list: [event(1, "STATE_IN_PROGRESS", 800, 300), event(2, "STATE_COMPLETED", 360, 360), event(3, "STATE_NOT_START", 300, 0, { start_ts: s(at + 2 * 864e5) }), event(4, "STATE_IN_PROGRESS", 0, 0)] }) });
  assert.ok(x.button(/^Next: Agents/), "the first page doesn't stand in the way of the others");
  await y.load(url); const { events } = importRecords(JSON.parse(await y.copy()), clock);
  assert.deepEqual(events.map((e) => [e.id, e.total, e.got]), [["1", 800, 300], ["2", 360, 360], ["3", 300, 0]]);
  assert.equal(importRecords(data, clock).events, null, "not read isn't the same as none");
  const d = withEvents(ZZZ, { at, list: events }, "america", "https://x"), mine = { recurring: {}, oneOff: { "34-codes": false }, left: {} }, sum = (until, own = mine) => earnings(d, own, at, until, "america").filter((r) => r.src === "events").reduce((n, r) => n + r.jade, 0);
  assert.deepEqual([sum(at + 864e5), sum(at + 3 * 864e5), sum(at + 3 * 864e5, { ...mine, oneOff: { "event-1": false } })], [500, 800, 300]);
  assert.ok(!d.income.oneOff.some((o) => o.event) && d.income.oneOff.some((o) => o.id === "34-tapes") && ZZZ.income.oneOff.some((o) => o.event));
  assert.equal(withEvents(ZZZ, { at: at - 60 * 864e5, list: events }, "america"), ZZZ, "events of an earlier version"); assert.equal(withEvents(ZZZ, undefined, "america"), ZZZ);
  assert.equal(earnings(d, mine, at + 6 * 864e5, at + 7 * 864e5, "america").filter((r) => r.label === "Event 1").length, 0, "an event that is over");
}
console.log("ok");
