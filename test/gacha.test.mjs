import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { GENSHIN } from "../src/gacha/genshin.js";
import { command, isCopied, readCopied, script } from "../src/gacha/game-link.js";
import { join, pack, readFile, readStarDb, summarize, unpack } from "../src/gacha/history.js";
import { HSR } from "../src/gacha/hsr.js";
import { ZZZ } from "../src/gacha/zzz.js";
import { cycle, endgame, readRecords, splitSteady, starPay } from "../src/gacha/endgame.js";
import { byMonth, byPity } from "../src/gacha/charts.js";
import { gainFor, gainText, noGain } from "../src/gacha/gains.js";
import { inHistory, inRoster, owned } from "../src/gacha/owned.js";
import { DATA, guarantee, keep, saved } from "../src/gacha/saved.js";
import { picture } from "../src/gacha/pictures.js";
import { earnings, inTimeOrder, income, leftovers, moment, remaining, rate, resets, rolls, simulate } from "../src/gacha/math.js";

const near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a} is not within ${by} of ${b}`);

// The odds curves average out to the published rates
for (const [game, pool, published] of [[HSR, "character", 0.016], [HSR, "lightCone", 0.0187], [GENSHIN, "character", 0.016], [GENSHIN, "weapon", 0.0185], [ZZZ, "character", 0.016], [ZZZ, "wEngine", 0.02]]) {
  const rule = game.pools[pool];
  let alive = 1, mean = 0;
  for (let p = 0; p < rule.hard; p++) { mean += alive; alive *= 1 - rate(rule, p); }
  assert.equal(alive, 0);
  near(1 / mean, published, 0.0004, `${pool} average rate`);
}

/** Exact chance of `copies` featured 5-stars within n pulls, to check the simulation. */
function exact(rule, share, copies, n, pity = 0, sure = false) {
  let states = new Map([[`${pity},${sure ? 1 : 0},0`, 1]]), done = 0;
  for (let i = 0; i < n; i++) {
    const out = new Map(), put = (k, v) => v && out.set(k, (out.get(k) || 0) + v);
    for (const [key, v] of states) {
      const [p, g, got] = key.split(",").map(Number), hit = rate(rule, p), win = g ? 1 : share;
      put(`${p + 1},${g},${got}`, v * (1 - hit));
      put(`0,1,${got}`, v * hit * (1 - win));
      if (got + 1 === copies) done += v * hit * win; else put(`0,0,${got + 1}`, v * hit * win);
    }
    states = out;
  }
  return done;
}
const poolsOf = (extra = {}) => Object.fromEntries(Object.entries(HSR.pools).map(([id, rule]) => [id, { rule, share: rule.share, pity: 0, guaranteed: false, ...extra[id] }]));
for (const [pool, copies, cap, pity, guaranteed] of [["character", 1, 90, 0, false], ["character", 1, 60, 40, true], ["character", 2, 200, 10, false], ["lightCone", 1, 70, 0, false]]) {
  const got = simulate([{ pool, copies, cap }], poolsOf({ [pool]: { pity, guaranteed } })).targets[0].chance;
  near(got, exact(HSR.pools[pool], HSR.pools[pool].share, copies, cap, pity, guaranteed), 0.012, `${pool} x${copies} in ${cap}`);
}

// Hard limits: 180 rolls always get a character, 90 when guaranteed, and nothing comes from none
assert.equal(simulate([{ pool: "character", copies: 1, cap: 180 }], poolsOf()).all, 1);
assert.equal(simulate([{ pool: "character", copies: 1, cap: 90 }], poolsOf({ character: { guaranteed: true } })).all, 1);
assert.equal(simulate([{ pool: "character", copies: 1, cap: 0 }], poolsOf()).all, 0);
assert.equal(simulate([], poolsOf()).all, 0);

assert.equal(simulate([{ pool: "character", copies: 2, cap: 1 }], poolsOf({ character: { pity: 20, guaranteed: true } })).targets[0].worst, 250);

// Rolls spent on the first target are gone for the second, and pity carries within a pool only
const two = simulate([{ pool: "character", copies: 1, cap: 180 }, { pool: "character", copies: 1, cap: 180 }], poolsOf());
assert.equal(two.targets[0].chance, 1);
assert.ok(two.targets[1].chance < 0.8 && two.targets[1].p90 > two.targets[0].p90);
const missed = (second) => simulate([{ pool: "character", copies: 1, cap: 70 }, { pool: second, copies: 1, cap: 90 }], poolsOf({ character: { guaranteed: true } })).targets[1].chance;
assert.ok(missed("character") > missed("fateCharacter"));

// Times and resets
assert.equal(new Date(moment("2027-01-13T11:59", "america")).toISOString(), "2027-01-13T16:59:00.000Z");
assert.equal(new Date(moment("2027-01-13T11:59", "asia")).toISOString(), "2027-01-13T03:59:00.000Z");
const now = Date.parse("2026-12-27T04:07:00Z"), end = moment("2027-01-31T19:59Z");
assert.equal(resets("day", Date.parse("2026-12-28T08:59:00Z"), Date.parse("2026-12-28T09:00:00Z"), "america"), 1);
assert.equal(resets("week", now, end, "america"), 5); // Dec 28, Jan 4, 11, 18, 25
assert.equal(resets("month", now, end, "america"), 1); // Jan 1; the February reset comes after the banner closes
assert.equal(resets("day", end, now, "america"), 0);

// Income and rolls
const none = { recurring: Object.fromEntries(HSR.income.recurring.map((r) => [r.id, false])), oneOff: Object.fromEntries(HSR.income.oneOff.map((o) => [o.id, false])), laterJade: 0, laterPasses: 0 };
assert.deepEqual(income(HSR, none, now, end, "america"), { jade: 0, passes: 0 });
assert.equal(income(HSR, { ...none, recurring: { ...none.recurring, daily: true } }, now, end, "america").jade, 60 * resets("day", now, end, "america"));
const codes = { ...none, oneOff: { ...none.oneOff, "48-codes": true } };
assert.equal(income(HSR, codes, now, moment("2027-01-13T11:59", "america"), "america").jade, 0);
assert.equal(income(HSR, codes, now, end, "america").jade, 300);
near(income(HSR, { ...none, laterJade: 4000 }, now, end + 20 * 86400000, "america").jade, 2000, 1, "half a later version");
assert.equal(rolls(HSR, { jade: 100, shards: 60, passes: 3, starlight: 39 }), 5);

// A plan can't put a banner after one that opens once it has closed
const order = (list) => inTimeOrder(list).map((x) => x.id).join();
const a = { id: "a", start: 0, end: 10 }, b = { id: "b", start: 0, end: 20 }, c = { id: "c", start: 10, end: 20 };
assert.equal(order([c, a]), "a,c");
assert.equal(order([b, a]), "b,a");
assert.equal(order([b, c, a]), "b,a,c");
assert.equal(order([{ id: "x", start: 0, end: null }, c, a]), "x,a,c");

// A Fate Point doesn't follow the plan to another banner, but a normal guarantee does
const hop = (resets) => simulate([{ pool: "weapon", copies: 1, cap: 60, banner: "a" }, { pool: "weapon", copies: 1, cap: 90, banner: "b" }],
  { weapon: { rule: { ...GENSHIN.pools.weapon, resets }, share: 0.375, pity: 0, guaranteed: true } }).targets[1].chance;
assert.ok(hop(true) < hop(false) - 0.05);

// The guarantee comes from the newest top item. A correction lasts until there's a newer one
const at = (day) => Date.parse(`2026-12-${day}T10:00:00Z`), got = (id, name, day) => ({ id, name, five: true, time: at(day) });
const bring = (gameId, pools) => keep(gameId, "test", { uid: "", pools });
assert.deepEqual(guarantee("hsr", "character"), { on: false, last: null, own: false });
saved("hsr").sure.character = false; // the checkbox, before importing
bring("hsr", { character: [got("1003", "Himeko", "04")] });
assert.deepEqual([guarantee("hsr", "character").on, guarantee("hsr", "character").last.name, guarantee("hsr", "character").own], [true, "Himeko", false]);
saved("hsr").sure.character = false;
bring("hsr", { character: [got("1003", "Himeko", "04"), { id: "", name: "", five: false, time: at("05") }] });
assert.deepEqual([guarantee("hsr", "character").on, guarantee("hsr", "character").own], [false, true]);
bring("hsr", { character: [got("1003", "Himeko", "04"), got("1308", "Acheron", "06")] });
assert.deepEqual([guarantee("hsr", "character").on, guarantee("hsr", "character").own, DATA.hsr.pools.character.contest], [false, false, "50/50"]);
// A Fate Point is only ever set by hand
saved("genshin").sure.weapon = true;
bring("genshin", { weapon: [got("12517", "Torrents of Spring", "20")] });
assert.deepEqual(guarantee("genshin", "weapon"), { on: true, last: null, own: false });
for (const g of ["hsr", "genshin"]) { delete saved(g).history; saved(g).sure = {}; saved(g).pity = {}; }

// Banner data is complete
for (const game of [HSR, GENSHIN, ZZZ]) {
  const ids = game.banners.flatMap((x) => x.items.map((i) => i.id));
  assert.equal(new Set(ids).size, ids.length);
  for (const x of game.banners) {
    assert.ok(Number.isFinite(moment(x.start, "asia")) && (x.end === null || moment(x.end, "asia") > moment(x.start, "asia")), x.id);
    for (const i of x.items) assert.ok(game.pools[i.pool], i.id);
  }
}
for (const x of GENSHIN.history.standard) assert.ok(GENSHIN.history.paimon.names[x.slug], x.slug);

// Histories. Everything below is made up.
const star = (item_id, name, rarity, timestamp) => ({ type: "character", id: "1", item_id, name, rarity, timestamp });
const filler = (n) => Array.from({ length: n }, () => star(1001, "March 7th", 4, "2026-11-20T10:00:00Z"));
const db = readStarDb({ departure: [], standard: [], light_cone: [], collab: [], collab_lc: [], character: [
  ...filler(9), star(1102, "Seele", 5, "2023-05-01T00:00:00Z"), // on Seele's own banner
  ...filler(4), star(1102, "Seele", 5, "2026-11-20T10:00:00Z"), // after joining the standard list
  ...filler(2), star(1308, "Acheron", 5, "2026-12-03T10:00:00Z"),
  ...filler(1), star(1003, "Himeko", 5, "2026-12-04T10:00:00Z"), ...filler(7)] }, HSR.history);
const sum = summarize(db.profiles[0], HSR.history);
assert.deepEqual(Object.keys(sum), ["character"]);
assert.deepEqual(sum.character.fives.map((f) => [f.name, f.pity, f.result]), [["Seele", 10, "won"], ["Seele", 5, "lost"], ["Acheron", 3, "guaranteed"], ["Himeko", 2, "lost"]]);
assert.deepEqual([sum.character.total, sum.character.pity, sum.character.sure], [27, 7, true]);
assert.throws(() => readStarDb({ error: 1 }, HSR.history));

const uigf = { info: { version: "v4.1" }, hkrpg: [{ uid: 100000001, timezone: 8, list: [
  { id: "1000000000000000003", gacha_type: "12", item_id: "20000", time: "2026-12-24 12:00:00" },
  { id: "1000000000000000001", gacha_type: "12", item_id: "23000", time: "2026-12-24 11:00:00" },
  { id: "999999999999999999", gacha_type: "12", item_id: "21000", time: "2026-12-24 10:00:00" },
  { id: "1000000000000000004", gacha_type: "2", item_id: "1001", time: "2026-12-24 12:00:00" }] }] };
const file = summarize(readFile(JSON.stringify(uigf), HSR.history).profiles[0], HSR.history).lightCone;
assert.deepEqual([file.total, file.pity, file.sure, file.fives[0].pity, new Date(file.last).toISOString()], [3, 1, true, 2, "2026-12-24T04:00:00.000Z"]);
assert.throws(() => readFile(JSON.stringify(uigf), GENSHIN.history), /no pulls for this game/);
const srgf = { info: { uid: "100000001", srgf_version: "v1.0", region_time_zone: -5 }, list: uigf.hkrpg[0].list };
assert.equal(readFile(JSON.stringify(srgf), HSR.history).profiles[0].pools.lightCone.length, 3);
assert.throws(() => readFile(JSON.stringify(srgf), GENSHIN.history), /different game/);

const wish = (type, id, time, pity = 1) => ({ type, id, time, pity });
const paimon = { "wish-uid": "600000001", "wish-counter-character-event": { total: 5, pulls: [
  wish("character", "danica", "2026-12-16 10:00:00", 60), wish("weapon", "rust", "2026-12-17 10:00:00"),
  wish("character", "qiqi", "2026-12-18 10:00:00", 2), wish("character", "someone_new", "2026-12-19 10:00:00", 40), wish("weapon", "mystery", "2026-12-20 10:00:00")] },
  "alt-wish-counter-weapon-event": { pulls: [wish("weapon", "wolfs_gravestone", "2026-12-18 10:00:00", 9)] }, "empty-wish-counter-standard": { pulls: [] } };
const pm = readFile(JSON.stringify(paimon), GENSHIN.history);
assert.deepEqual(pm.profiles.map((p) => [p.name, p.unknown]), [["Main", 1], ["alt", 0]]);
const ch = summarize(pm.profiles[0], GENSHIN.history).character;
assert.deepEqual(ch.fives.map((f) => [f.name, f.pity, f.result]), [["Danica", 60, "won"], ["Qiqi", 2, "lost"], ["someone new", 40, "guaranteed"]]);
assert.deepEqual([ch.pity, ch.sure, new Date(ch.last).toISOString()], [1, false, "2026-12-20T15:00:00.000Z"]);
assert.equal(summarize(pm.profiles[1], GENSHIN.history).weapon.sure, true);
assert.throws(() => readFile(JSON.stringify(paimon), HSR.history), /Genshin/);
const zzz = readStarDb({ character: [star(1181, "Grace", 4, "2026-12-20T10:00:00Z"), star(1011, "Anby", 3, "2026-12-20T10:00:00Z")], w_engine: [], standard: [] }, ZZZ.history);
const agent = summarize(zzz.profiles[0], ZZZ.history).character;
assert.deepEqual([agent.fives.length, agent.pity, agent.sure], [1, 1, true]); // S-Rank is 4 in this game's data
const nap = { info: { version: "v4.0" }, nap: [{ uid: "1000000001", timezone: 8, list: [{ id: "1", gacha_type: "3001", item_id: "14102", time: "2026-12-24 12:00:00" }, { id: "2", gacha_type: "3", item_id: "12001", time: "2026-12-24 12:00:00" }] }] };
const engine = summarize(readFile(JSON.stringify(nap), ZZZ.history).profiles[0], ZZZ.history).wEngine;
assert.deepEqual([engine.total, engine.pity, engine.sure], [2, 1, true]);
// A pity the game can't produce means the source has a hole
const hole = readStarDb({ character: [...filler(95), star(1308, "Acheron", 5, "2026-12-03T10:00:00Z"), ...filler(3), star(1308, "Acheron", 5, "2026-12-03T10:00:00Z")] }, HSR.history);
assert.deepEqual(summarize(hole.profiles[0], HSR.history, HSR.pools).character.fives.map((f) => [f.pity, f.result, !!f.off]), [[96, null, true], [4, "won", false]]);
for (const bad of ["nope", "null", "{}", "[]"]) assert.throws(() => readFile(bad, HSR.history), Error);

// Joining histories: the earlier one is kept, later pulls are added once.
{
  const at = (day, hour = 0) => Date.UTC(2026, 10, day, hour);
  const run = (n, time) => Array.from({ length: n }, () => ({ id: "1", name: "x", five: false, time }));
  const top = (time) => ({ id: "1308", name: "Acheron", five: true, time });
  const old = { character: [...run(30, at(1)), top(at(2)), ...run(10, at(3))] };
  const late = { character: [top(at(2)), ...run(10, at(3)), ...run(5, at(4)), top(at(5)), ...run(2, at(5))], standard: run(3, at(1)) };
  for (const [a, b] of [[old, late], [late, old]]) {
    const all = join(a, b);
    assert.deepEqual([all.pools.character.length, all.gaps, all.other], [49, [], false]);
    assert.equal(all.pools.character.filter((p) => p.five).length, 2);
  }
  assert.equal(join(old, late).added, 11);
  assert.equal(join(old, old).added, 0);
  assert.deepEqual(join(old, { character: run(4, at(9)) }).gaps, ["character"]);
  assert.equal(join(old, { character: [...run(5, at(1, 5)), top(at(2, 7)), ...run(1, at(3))] }).other, true);
  const kept = unpack(JSON.parse(JSON.stringify(pack(late))));
  assert.deepEqual(summarize({ pools: kept }, HSR.history), summarize({ pools: late }, HSR.history));
}

// What the Windows script copies.
{
  const text = (game, list, more = {}) => JSON.stringify({ kind: "trisquad-pulls", game, uid: "600000001", zone: -5, list, ...more });
  const item = (id, more) => ({ gacha_type: "11", id: String(id), time: "2026-12-01 10:00:00", item_id: "1001", name: "March 7th", rank_type: "4", ...more });
  // The game lists the newest first, and a ten-pull shares one time.
  const got = readCopied(text("hkrpg", [item(103), item(102, { item_id: "1003", name: "Himeko", rank_type: "5" }), item(101), item(50, { gacha_type: "21" })]), HSR.history);
  assert.equal(got.source, "the game");
  assert.equal(got.profiles[0].uid, "600000001");
  const { character, fateCharacter } = summarize(got.profiles[0], HSR.history);
  assert.deepEqual([character.pity, character.sure, character.fives[0].pity, new Date(character.last).toISOString()], [1, true, 2, "2026-12-01T15:00:00.000Z"]);
  assert.equal(fateCharacter.total, 1);
  // Genshin sends names only, and its server instead of the time zone.
  const gi = readCopied(text("hk4e", [item(2, { gacha_type: "301", item_id: "", name: "Diluc", rank_type: "5" }), item(1, { gacha_type: "301", item_id: "", name: "Xiangling" })], { zone: "os_usa" }), GENSHIN.history);
  const g = summarize(gi.profiles[0], GENSHIN.history).character;
  assert.deepEqual([g.fives[0].result, g.fives[0].pity, new Date(g.last).toISOString()], ["lost", 2, "2026-12-01T15:00:00.000Z"]);
  const nap = readCopied(text("nap", [item(1, { gacha_type: "2", item_id: "1181", name: "Grace", rank_type: "4" })]), ZZZ.history);
  assert.equal(summarize(nap.profiles[0], ZZZ.history).character.fives.length, 1);
  // Importing twice adds nothing.
  assert.equal(join(got.profiles[0].pools, got.profiles[0].pools).added, 0);

  const says = (input, pattern, cfg = HSR.history) => assert.throws(() => readCopied(input, cfg), (e) => pattern.test(e.message) && !/SECRET/.test(e.message));
  says("", /nothing to paste/);
  says("hello", /isn't what the script copies/);
  says('{"kind":"trisquad-pulls"', /isn't what the script copies/);
  says(command(HSR.history), /line for PowerShell/);
  says("https://x.hoyoverse.com/getGachaLog?authkey=SECRET", /holds a key/);
  says(text("nap", []), /Zenless Zone Zero/);
  assert.ok(isCopied(text("nap", [])) && !isCopied("{}"));

  // The line says what's saved, by banner type, on the clock of the server furthest behind.
  const saved = { character: [{ time: 1 }, { time: Date.parse("2026-12-10T12:00:00Z") }], standard: [{ time: Date.parse("2026-12-01T03:00:00Z") }], weapon: [] };
  assert.equal(command(GENSHIN.history, saved), "$wish='301=2026-12-10 07:00:00;200=2026-11-30 22:00:00'; iwr -useb https://trisquad.pages.dev/wish | iex");

  for (const { history: cfg } of [HSR, GENSHIN, ZZZ]) {
    const now = script(cfg);
    assert.equal(command(cfg), `iwr -useb https://trisquad.pages.dev/${cfg.official.short} | iex`);
    // The served file is the one shown on the page. If this fails, run tools/build-scripts.mjs.
    assert.equal(readFileSync(new URL(`../scripts/${cfg.official.short}.ps1`, import.meta.url), "utf8"), `${now}\n`);
    // The key only goes to HoYoverse, and the copied list has no place for it.
    const hosts = [...now.matchAll(/https:\/\/([\w.-]+)/g)].map((m) => m[1]);
    assert.ok(hosts.length && hosts.every((h) => h.endsWith(".hoyoverse.com")));
    assert.ok(!/key|link|url/i.test(/\$list = @\{.*\}/.exec(now)[0]));
  }
}

// The breakdown adds up to the projection, and every amount has a source.
for (const d of [HSR, GENSHIN, ZZZ]) {
  const s = { recurring: {}, oneOff: Object.fromEntries(d.income.oneOff.map((o) => [o.id, true])) };
  const from = Date.parse("2026-12-27T12:00Z"), to = Date.parse("2027-02-20T12:00Z");
  const rows = earnings(d, s, from, to, "america"), sum = income(d, s, from, to, "america");
  for (const k of ["jade", "passes"]) assert.ok(Math.abs(rows.reduce((n, x) => n + x[k], 0) - sum[k]) < 1e-6);
  for (const x of [...d.income.recurring, ...d.income.oneOff, ...d.income.modes]) assert.match(d.sources[x.src]?.[1] || "", /^https:/, x.label);
  assert.ok(rows.every((x) => x.guess || d.sources[x.src]));
  assert.deepEqual(earnings(d, s, to, from, "america"), []);
  for (const b of d.banners) for (const i of b.items) if (i.pic) assert.ok(picture(d === HSR ? "hsr" : d === ZZZ ? "zzz" : "genshin", { id: i.pic, name: i.name })[0], i.name);
}
assert.ok(picture("genshin", { id: "diluc", name: "Diluc" })[0].endsWith("UI_AvatarIcon_Diluc.png"));
assert.deepEqual(picture("zzz", { id: "1", name: "x" }), []);

// Graphs.
{
  const at = (y, m, d = 10) => new Date(y, m, d).getTime(), p = (time, five) => ({ time, five });
  const short = byMonth([p(at(2026, 9)), p(at(2026, 9), true), p(at(2026, 11))]);
  assert.deepEqual([short.every, short.bars.map((b) => [b.n, b.tops])], ["month", [[2, 1], [0, 0], [1, 0]]]);
  const long = byMonth([p(at(2022, 1)), p(at(2026, 11))]);
  assert.deepEqual([long.every, long.bars.length, long.bars.at(-1).label], ["quarter", 20, "Oct to Dec 2026"]);
  assert.deepEqual(byPity([{ pity: 1 }, { pity: 10 }, { pity: 11 }, { pity: 80 }, { pity: 130, off: true }], 80).map((b) => b.n), [2, 1, 0, 0, 0, 0, 0, 1]);
}

// Settings' import, with made-up answers.
{
  const box = new Map();
  globalThis.localStorage = { getItem: (k) => box.get(k) ?? null, setItem: (k, v) => box.set(k, v) };
  const { importStarDb, saved, history } = await import("../src/gacha/saved.js");
  const { setUid } = await import("../src/uids.js");
  const real = globalThis.fetch;
  let list = [...filler(5), star(1003, "Himeko", 5, "2026-11-21T10:00:00Z"), ...filler(2).map((p) => ({ ...p, timestamp: "2026-11-22T10:00:00Z" }))];
  globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => ({ character: list }) });
  assert.equal((await importStarDb("hsr")).status, "no-uid");
  setUid("hsr", "600000001");
  assert.deepEqual(await importStarDb("hsr"), { status: "done", total: 8, added: 8, message: "Imported 8 warps from StarDB." });
  assert.deepEqual([saved("hsr").pity.character, guarantee("hsr", "character").on], [2, true]);
  list = [...list, star(1001, "March 7th", 4, "2026-12-01T10:00:00Z")];
  assert.equal((await importStarDb("hsr")).message, "Added 1 warp from StarDB.");
  assert.match((await importStarDb("hsr")).message, /^Nothing new/);
  setUid("hsr", "600000002");
  assert.equal((await importStarDb("hsr")).status, "other-account");
  assert.equal(history("hsr").pools.character.total, 9);
  assert.equal((await importStarDb("hsr", { replace: true })).status, "done");
  globalThis.fetch = async () => ({ ok: false, status: 403 });
  assert.equal((await importStarDb("hsr")).status, "failed");
  globalThis.fetch = real;
}

// Part of a reward already collected.
for (const d of [HSR, GENSHIN, ZZZ]) {
  const now = Date.parse("2026-12-27T12:00Z"), to = Date.parse(d.income.versionEnd), o = d.income.oneOff.find((x) => x.jade && !x.from && !x.until);
  const get = (left) => income(d, { recurring: {}, oneOff: { [o.id]: true }, left }, now, to, "america").jade;
  assert.equal(get(undefined) - get({ [o.id]: { jade: 30 } }), o.jade - 30);
  assert.equal(get(undefined), get({ [o.id]: { jade: 999999 } }));
  assert.match(earnings(d, { recurring: {}, oneOff: { [o.id]: true }, left: { [o.id]: { jade: 30 } } }, now, to, "america").find((x) => x.label === o.label).how, /^30 \S+ left of /);
}
assert.deepEqual(remaining({ id: "x", jade: 680, passes: 4 }, { x: { passes: 1 } }), { jade: 680, passes: 1 });

// Endgame modes: real reset dates, stars to jade, and what the battle records leave.
{
  const [moc, fiction, shadow] = HSR.income.modes, now = Date.parse("2026-12-27T12:00Z"), day = 86400000;
  assert.deepEqual([moc, fiction, shadow].map((m) => starPay(m, m.stars)), [800, 800, 800]);
  assert.deepEqual([starPay(moc, 33), starPay(moc, 35), starPay(moc, 2), starPay(fiction, 9)], [720, 720, 0, 560]);
  const at = (m, server = "america") => { const c = cycle(m, now, server); return [c.start, c.next].map((x) => new Date(x).toISOString().slice(0, 13)); };
  assert.deepEqual(at(moc), ["2026-12-14T09", "2027-01-25T09"]);
  assert.deepEqual(at(shadow), ["2026-11-16T09", "2026-12-28T09"]);
  assert.deepEqual(GENSHIN.income.modes.map((m) => at(m)), [["2026-12-16T09", "2027-01-16T09"], ["2026-12-01T09", "2027-01-01T09"], ["2026-12-23T09", "2027-02-03T09"]]);
  assert.deepEqual(ZZZ.income.modes.map((m) => at(m, "asia")), [["2026-12-24T20", "2027-01-07T20"], ["2026-12-17T20", "2026-12-31T20"]]);
  assert.equal(cycle(GENSHIN.income.modes[0], now, "asia").later(Date.parse("2027-03-20T00:00Z")), 3);
  // The first hours of a reset day still belong to the cycle before.
  assert.equal(new Date(cycle(GENSHIN.income.modes[1], Date.parse("2027-01-01T08:59Z"), "america").start).toISOString().slice(0, 10), "2026-12-01");

  const live = [{ id: "memory-of-chaos", cycle: "Now", window: { start: "2026-12-14", end: "2027-01-24" } }], key = "hsr:memory-of-chaos:Now";
  const get = (done, choices, modes = live) => endgame([moc], choices, readRecords("hsr", modes, done, "america", now), now, "america")[0];
  const pick = (m) => [m.earned, m.left, m.per];
  assert.deepEqual(pick(get({})), [null, 800, 800]);
  assert.deepEqual(pick(get({ [key]: { stars: 33, max: 36, extra: 0, done: false, at: now - day } })), [720, 80, 720]);
  assert.deepEqual(pick(get({ [key]: { stars: 36, max: 36, extra: 1, done: true, at: now - day } })), [900, 0, 900]);
  assert.deepEqual(pick(get({ [key]: { stars: 30, max: 36, extra: 0, done: true, at: now - day } })), [640, 0, 640]);
  assert.deepEqual(pick(get({ [key]: { done: true } })), [null, 0, 800]);
  // A record from before this cycle, or of another one, isn't subtracted. It still sets what to expect.
  assert.deepEqual(pick(get({ [key]: { stars: 33, max: 36, extra: 0, at: now - 20 * day } })), [null, 720, 720]);
  assert.deepEqual(pick(get({ "hsr:memory-of-chaos:Before": { stars: 27, max: 36, extra: 0, done: true, at: now - 30 * day } })), [null, 560, 560]);
  assert.deepEqual(pick(get({ [key]: { stars: 33, max: 36, at: now } }, {}, [{ ...live[0], window: { start: "2026-11-02", end: "2026-12-13" } }])), [null, 720, 720]);
  // The user's own numbers win, and a typed amount left ends with its cycle.
  const start = cycle(moc, now, "america").start, seen = { [key]: { stars: 33, max: 36, extra: 0, at: now - day } };
  assert.deepEqual(pick(get(seen, { "memory-of-chaos": { stars: 36, starward: true, left: [start, 10] } })), [720, 10, 900]);
  assert.equal(get(seen, { "memory-of-chaos": { left: [start - 42 * day, 10] } }).left, 80);
  // One line per mode in the breakdown.
  const rows = earnings(HSR, { recurring: {}, oneOff: {} }, now, Date.parse("2027-03-10T12:00Z"), "america", [get(seen)]).filter((x) => x.group === "Endgame modes");
  assert.deepEqual(rows.map((x) => [x.label, x.jade, x.how]), [["Memory of Chaos", 1520, "80 left in this cycle + 2 resets × 720 jade"]]);
  // The old single amount carries over.
  const old = { steady: 1200, modes: {} };
  splitSteady(old, HSR.income.modes, 2400);
  assert.deepEqual([old.steady, old.modes["memory-of-chaos"].stars, old.modes["pure-fiction"].stars], [undefined, 20, 6]);
}

// What's left after a target.
{
  const pools = { weapon: { rule: GENSHIN.pools.weapon, share: GENSHIN.pools.weapon.share, pity: 0, guaranteed: false } };
  const [r] = simulate([{ pool: "weapon", copies: 1, cap: 120, banner: "a" }], pools).targets;
  assert.equal(r.worst, 160); // one miss, then the Fate Point
  const x = leftovers(r, 120, [150]);
  assert.deepEqual(x.close, [120 - r.p50, 120 - r.p90, -40]);
  assert.deepEqual(x.later, [[150 - r.p50, Math.max(0, 120 - r.p90) + 30, 30]]);
  const [sure] = simulate([{ pool: "weapon", copies: 1, cap: 120, banner: "a" }], { weapon: { ...pools.weapon, pity: 10, guaranteed: true } }).targets;
  assert.equal(sure.worst, 70);
}

// What the player already has.
{
  const who = { pic: "10000149", name: "Anastasya" }, bow = { pic: "15517", name: "Silverdawn" };
  const h = { pools: { character: { fives: [{ id: "10000149", name: "" }, { id: "anastasya", name: "Anastasya" }, { id: "1", name: "Someone" }] }, weapon: { fives: [] } } };
  assert.equal(inHistory(null, who), null);
  assert.equal(inHistory(h, who), 2); // by number, and by name from Paimon.moe
  assert.equal(inHistory(h, bow), 0);
  const roster = { "genshin:av10000149": { eidolon: 2, gear: { cone: { id: 15517, rank: 3 } } }, "genshin:typed": { atk: 1 }, "hsr:acheron": { eidolon: 0 } };
  assert.equal(inRoster(roster, "genshin", [], who, true), 3);
  assert.equal(inRoster(roster, "genshin", [], bow, false), 3);
  assert.equal(inRoster(roster, "hsr", [{ id: "acheron", avatar: 1308, name: "Acheron" }], { pic: "1308", name: "x" }, true), 1);
  assert.equal(inRoster({ "genshin:x": { eidolon: 0, gear: { weapon: { id: "15517", rank: 2 } } } }, "genshin", [], bow, false), 2);
  assert.equal(inRoster(roster, "zzz", [], who, true), null);
  const say = (history, roster, own) => Object.values(owned({ history, roster, own, max: 7 }));
  assert.deepEqual(say(null, null), [0, null]);
  assert.deepEqual(say(1, 3), [3, "roster"]);
  assert.deepEqual(say(4, 3), [4, "history"]);
  assert.deepEqual(say(9, null), [7, "history"]);
  assert.deepEqual(say(1, null, { n: 3, history: 1, roster: null }), [3, "you"]);
  assert.deepEqual(say(2, null, { n: 3, history: 1, roster: null }), [4, "you"]); // one more since the correction
  assert.deepEqual(say(1, null, { n: 1, history: null, roster: null }), [1, "you"]); // the same copy, not another
  assert.deepEqual(say(2, null, { n: 0, history: 2, roster: null }), [0, "you"]);
}

// The estimated gain of one more copy.
{
  const at = (pic, owned, goal, game = { id: "genshin" }) => gainFor({ game, item: { pic }, isCharacter: true, owned, goal });
  const x = await at("10000149", 1, 2);
  assert.ok(x.own > 0 && x.team > 0);
  assert.equal(x.sources.length, 1);
  assert.ok((await at("10000131", 1, 2)).team > 0);
  assert.equal(await at("10000131", 1, 5), null); // its source doesn't say if the numbers add up
  assert.equal(await at("10000131", 2, 3), null);
  assert.equal(await at("1", 1, 2), null);
  assert.equal(await at(undefined, 1, 2), null);
  assert.equal(await at("1", 1, 2, { id: "zzz" }), null);
  assert.equal(gainText({ own: 0.36, team: 0.031 }), "about +36% own damage, +3.1% team damage");
  const hsr = (more = {}) => ({ id: "hsr", copyGains: async ({ kind, id, owned }) => ({ basis: `${kind} ${id} ${owned}`, rows: [{ copies: 3, change: 0.2, notes: ["Note"] }], ...more }) });
  assert.deepEqual(await at("1999", 2, 3, hsr()), { own: 0.2, others: [], notes: ["character 1999 2", "Note"], sources: [] });
  assert.equal(await at("1999", 2, 4, hsr()), null);
  assert.deepEqual(await at("1999", 2, 3, hsr({ rows: [], reason: "Not modelled.", source: { name: "Guide", url: "https://example.com" } })), { reason: "Not modelled.", sources: [["Guide", "https://example.com"]] });
  // A weapon's first copy, over what's equipped or over several when that isn't known.
  const weapon = (answer, owned = 0, goal = 1) => gainFor({ game: { id: "genshin", copyGains: async ({ wearer }) => (assert.equal(wearer, "7"), answer) }, item: { pic: "8" }, wearer: "7", isCharacter: false, owned, goal });
  const first = await weapon({ over: "Old Bow R5", basis: "Basis.", source: { name: "Guide", url: "https://example.com" }, rows: [{ copies: 1, change: [0.12, 0.21], teamChange: 0.05 }] });
  assert.equal(gainText(first), "about +12% to +21% own damage, +5% team damage over Old Bow R5");
  assert.deepEqual(first.sources, [["Guide", "https://example.com"]]);
  const some = { others: [{ over: "A", change: 0.12, teamChange: 0.06 }, { over: "B", change: [0.18, 0.28] }, { over: "C" }] };
  const range = await weapon(some);
  assert.equal(gainText(range), "about +12% to +28% own damage, +6% team damage");
  assert.equal(range.others.length, 2);
  assert.equal(gainText({ own: -0.0001, over: "Old Bow R5" }), "about the same damage as Old Bow R5");
  assert.equal(gainText({ own: 0.17, over: "Old Bow R5" }), "about +17% damage over Old Bow R5");
  assert.ok(noGain({ own: -0.02 }) && noGain({ own: 0 }) && !noGain({ own: -0.02, team: 0.1 }));
  assert.equal(await weapon(some, 0, 2), null);
  assert.equal(await weapon(some, 1, 2), null);
  assert.equal(await weapon(null), null);
}

// Genshin's endgame modes, from battle records that say what was paid.
{
  const live = [["spiral-abyss", "2026-12-16", "2027-01-15"], ["imaginarium-theater", "2026-12-01", "2026-12-31"], ["stygian-onslaught", "2026-12-23", "2027-01-25"]].map(([id, start, end]) => ({ id, cycle: "Now", window: { start, end } }));
  const get = (done, at = "2026-12-27T12:00Z", choices = {}) => { const now = Date.parse(at); return endgame(GENSHIN.income.modes, choices, readRecords("genshin", live, done, "america", now), now, "america").map((m) => m.left); };
  const rec = (earned) => ({ done: false, stars: 5, max: 36, extra: 0, earned, at: Date.parse("2026-12-26T00:00Z") });
  assert.deepEqual(get({}), [800, 800, 450]);
  assert.deepEqual(get({ "genshin:spiral-abyss:Now": rec(600), "genshin:imaginarium-theater:Now": rec(220), "genshin:stygian-onslaught:Now": rec(450) }), [200, 580, 0]);
  assert.deepEqual(get({ "genshin:imaginarium-theater:Now": rec(1000) }), [800, 0, 450]);
  assert.deepEqual(get({ "genshin:spiral-abyss:Now": rec(null) }), [800, 800, 450]); // the stars didn't settle it
  // An earlier cycle says how far this player usually gets.
  assert.deepEqual(get({ "genshin:imaginarium-theater:Before": rec(620), "genshin:imaginarium-theater:Now": rec(320) }), [800, 300, 450]);
  assert.deepEqual(get({}, "2026-12-27T12:00Z", { theater: { per: 1000 } }), [800, 1000, 450]);
  assert.deepEqual(get({}, "2027-01-26T08:59Z").at(-1), 450);
  assert.deepEqual(get({}, "2027-01-26T09:01Z").at(-1), 0); // closed, and the next one isn't open
  const [, , stygian] = endgame(GENSHIN.income.modes, {}, {}, Date.parse("2026-12-27T12:00Z"), "america");
  assert.equal(stygian.later(Date.parse("2027-02-16T00:00Z")), 1);
}
// Reruns carry the version of their first banner, which is always an earlier one.
for (const game of [HSR, GENSHIN, ZZZ]) for (const b of game.banners) for (const i of b.items) {
  if (i.rerun === undefined) continue;
  assert.match(i.rerun, /^\d+\.\d+$/, i.name);
  assert.ok(parseFloat(i.rerun) < parseFloat(b.version), `${i.name} can't be a rerun of its own first banner`);
}
console.log("gacha tests passed");
