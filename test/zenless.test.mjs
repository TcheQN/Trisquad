import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { GAMES } from "../src/games/index.js";
import { importRoster, readShowcase } from "../src/games/zzz/enka.js";
import { activeSets, gearFromEnka } from "../src/games/zzz/gear.js";
import { SETS, W_ENGINES } from "../src/games/zzz/gear-names.js";
import { inRoster } from "../src/gacha/owned.js";
import { ZZZ } from "../src/gacha/zzz.js";

const g = GAMES.zzz, stat = (PropertyId, PropertyValue, PropertyLevel = 1) => ({ PropertyId, PropertyValue, PropertyLevel });
const disc = (Slot, Id, Level, main, subs = []) => ({ Slot, Equipment: { Id, Level, MainPropertyList: [main], RandomPropertyList: subs } });

// The lists: every agent has a known attribute, specialty and picture
assert.equal(new Set(g.characters.map((c) => c.id)).size, g.characters.length);
for (const c of g.characters) {
  assert.ok(g.elements.includes(c.element) && g.types.includes(c.specialty) && g.rarities.includes(c.rarity), c.name);
  for (const x of [g.icons.element(c.element), g.icons.type(c.specialty), g.icons.character(c), g.icons.splash(c)]) assert.match(x[0], /^(data:image\/svg|https:\/\/enka\.network\/ui\/zzz\/)/);
}
// Every agent and W-Engine on the gacha planner's banners is in them
for (const i of ZZZ.banners.flatMap((b) => b.items).filter((x) => x.pic)) assert.ok(i.pool === "character" ? g.characters.some((c) => c.avatar === Number(i.pic)) : W_ENGINES[i.pic], i.name);
assert.ok(g.icons.relic({ set: 32700 })[0].includes("Branch%26Blade"), "an & in a file name");

// Drive Discs. 550 grows to 2200 at level 15, and Enka's own example is 2090 at level 14
const main = (d) => gearFromEnka({ EquippedList: [d] }).relics[0].main;
assert.deepEqual(main(disc(1, 31041, 15, stat(11103, 550))), ["HP", "2200"]);
assert.deepEqual(main(disc(1, 31041, 14, stat(11103, 550))), ["HP", "2090"]);
assert.deepEqual(main(disc(4, 32544, 15, stat(21103, 1200))), ["CRIT DMG", "48%"]);
assert.deepEqual(main(disc(5, 32535, 12, stat(31703, 500))), ["Ice DMG", "20%"], "A-Rank discs grow faster");
assert.deepEqual(main(disc(4, 32544, 0, stat(99999, 5))), null, "an unknown stat is left out");
const [d] = gearFromEnka({ EquippedList: [disc(4, 32544, 15, stat(21103, 1200), [stat(23203, 9), stat(20103, 240, 3), stat(12102, 300, 2)])] }).relics;
assert.deepEqual([d.set, d.slot, d.rarity, d.level], [32500, 4, 5, 15]);
assert.deepEqual(d.subs, [["PEN", "9", 1], ["CRIT Rate", "7.2%", 3], ["ATK", "6%", 2]]);
assert.deepEqual(activeSets([1, 2, 3, 4].map(() => ({ set: 32500 })).concat([{ set: 31000 }, { set: 31000 }, { set: 31100 }])), [`4-piece ${SETS[32500].name}`, `2-piece ${SETS[31000].name}`]);

// A showcase, with an agent newer than the planner and one without gear
const answer = { PlayerInfo: { SocialDetail: { ProfileDetail: { Nickname: "Proxy" } }, ShowcaseDetail: { AvatarList: [
  { Id: 1191, Level: 60, TalentLevel: 2, CoreSkillEnhancement: 6, SkillLevelList: [{ Index: 0, Level: 11 }, { Index: 3, Level: 12 }, { Index: 5, Level: 7 }], Weapon: { Id: 14104, Level: 60, UpgradeLevel: 3 },
    EquippedList: [disc(2, 31042, 15, stat(12103, 79)), disc(1, 31041, 15, stat(11103, 550))] },
  { Id: 1011, Level: 10, TalentLevel: 0, EquippedList: [], Weapon: null }, { Id: 9999, Level: 1 }] } } };
const r = readShowcase(answer), [ellen, anby] = r.found;
assert.equal(r.player, "Proxy"); assert.deepEqual(r.unmapped, [9999]); assert.match(r.missing, /9999/);
assert.deepEqual([ellen.character.name, ellen.level, ellen.eidolon, ellen.gear.core], ["Ellen", 60, 2, 6]);
assert.deepEqual(ellen.gear.weapon, { id: 14104, name: "The Brimstone", rarity: 5, level: 60, rank: 3 });
assert.deepEqual(ellen.gear.skills, { basic: 11, chain: 12 }); assert.deepEqual(ellen.gear.relics.map((x) => x.slot), [1, 2]);
assert.equal(anby.gear.weapon, null); assert.deepEqual(anby.gear.relics, []);
assert.equal(readShowcase({ PlayerInfo: { ShowcaseDetail: { AvatarList: [] } } }).found.length, 0);
assert.throws(() => readShowcase({ PlayerInfo: { SocialDetail: {} } }), /start it again/, "an older server leaves the agents out");

// What an import says when it can't go on
const says = async (status, body, type = "application/json") => { globalThis.fetch = async (url) => { assert.equal(url, "/api/zzz/uid/1000000002"); return { ok: status < 400, status, headers: { get: () => type }, json: async () => body }; }; return importRoster(" 1000000002 "); };
assert.equal((await says(200, answer)).found.length, 2);
await assert.rejects(says(200, { PlayerInfo: { ShowcaseDetail: {} } }), /no agents/);
await assert.rejects(says(404, null), /No player found/); await assert.rejects(says(404, null, "text/html"), /own server/);
await assert.rejects(importRoster("12"), /9 or 10 digits/);

// The gacha planner counts them
const roster = { "zzz:ellen": { eidolon: 2, avatar: 1191, gear: ellen.gear } };
assert.equal(inRoster(roster, "zzz", g.characters, { pic: "1191", name: "Ellen Joe" }, true), 3);
assert.equal(inRoster(roster, "zzz", g.characters, { pic: "14104", name: "The Brimstone" }, false), 3);

// The local servers ask for the agents too
for (const f of ["server.py", "server.ps1"]) { const at = new URL(`../${f}`, import.meta.url); if (existsSync(at)) assert.ok(!readFileSync(at, "utf8").includes("?info"), f); }
console.log("all Zenless checks passed");
