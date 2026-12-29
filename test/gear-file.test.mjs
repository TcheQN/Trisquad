// Importing the .json files gear scanners write. The items follow the shape of real exports, with made-up pieces.
import assert from "node:assert/strict";
import { nearest, openGearFile, readGear } from "../src/gear-file.js";
import { scanner as genshin } from "../src/games/genshin/artifact-scan.js";
import { buildCatalog, scanner as hsr } from "../src/games/hsr/relic-scan.js";
import { scanner as zzz } from "../src/games/zzz/disc-scan.js";
import { GAMES } from "../src/games/index.js";
import { relicPool } from "../src/best-relics-ui.js";
import { fromScan } from "../src/relics-ui.js";

const open = (file) => openGearFile(JSON.stringify(file)), values = (r) => r.subs.map((s) => `${s.name} ${s.value}${s.percent ? "%" : ""}`);

/* Which game a file is for, and files that are something else */
assert.equal(open({ format: "GOOD", version: 3, source: "Irminsul", artifacts: [{}] }).game, "genshin");
assert.equal(open({ format: "ZOD", version: 1, discs: [{}] }).game, "zzz");
assert.equal(open({ source: "HSR-Scanner", version: 4, relics: [{ set_id: "101" }] }).game, "hsr");
assert.equal(openGearFile('\uFEFF{"format":"GOOD","artifacts":[{}]}').game, "genshin");
for (const [text, why] of [["hello", /readable/], ["null", /knows/], ["[]", /knows/], ['{"format":"GOOD"}', /no artifacts/], ['{"format":"ZOD","discs":[]}', /no discs/]]) assert.throws(() => openGearFile(text), why);
for (const g of Object.values(GAMES)) assert.ok(g.relicScan.scanners.every((s) => s.name && s.how && s.steps.length > 2 && s.url.startsWith("https://github.com/")), g.id);
assert.equal(nearest([5.4, 5.8], 5.83, 0.051), 5.8);
assert.equal(nearest([5.4, 5.8], 6.5, 0.051), 6.5);

/* Genshin */
{
  const base = { setKey: "EmblemOfSeveredFate", slotKey: "sands", level: 20, rarity: 5, mainStatKey: "enerRech_", location: "", lock: true, substats: [{ key: "critDMG_", value: 29.5 }, { key: "hp", value: 269 }, { key: "critRate_", value: 3.1 }, { key: "def_", value: 6.6 }] };
  const { relics, failed } = readGear([base, { ...base, location: "RaidenShogun" }, { ...base, rarity: 2 }, { ...base, setKey: "NewSet" }, { ...base, substats: [{ key: "critRate_", value: 99 }] }, { ...base, level: 40 }, {}, null], genshin, null);
  assert.equal(relics.length, 2);
  assert.deepEqual([relics[0].setId, relics[0].slot, relics[0].name, relics[0].main, relics[0].equipped, relics[1].equipped], [15020, 3, "Storm Cage", { name: "Energy Recharge", percent: true, value: 51.8 }, false, true]);
  assert.deepEqual(values(relics[0]), ["CRIT DMG 29.5%", "HP 269", "CRIT Rate 3.1%", "DEF 6.6%"]);
  assert.equal(failed.length, 6);
  assert.ok(failed.every((f) => f.name && f.why));
  // The same artifact from a screenshot has the same key, so it isn't saved twice
  const shot = genshin.parse(["Storm Cage", "Energy Recharge", "51.8%", "+20", "CRIT DMG+29.5%", "HP+269", "CRIT Rate+3.1%", "DEF+6.6%"]).relic;
  assert.equal(genshin.keyOf(relics[0]), genshin.keyOf(shot));
  // A substat that isn't active yet stays apart
  const fresh = readGear([{ ...base, level: 0, substats: [{ key: "critDMG_", value: 7.8 }, { key: "hp", value: 269 }, { key: "critRate_", value: 3.1 }], unactivatedSubstats: [{ key: "def_", value: 6.6 }] }], genshin, null).relics[0];
  assert.deepEqual([fresh.subs.length, fresh.preview], [3, [{ name: "DEF", percent: true, value: 6.6 }]]);
  // A worn one isn't offered as spare
  const saved = relics.map((r) => fromScan(r, genshin.keyOf(r), genshin.write)), pool = (who) => relicPool({ id: "a", who, roster: {}, spare: [saved[1]], busy: new Set() }).length;
  assert.deepEqual([pool("spare"), pool("all")], [0, 1]);
}

/* Zenless: the file has rolls instead of values, and may fill up with empty substats */
{
  const base = { setKey: "BranchBladeSong", slotKey: "4", level: 15, rarity: "S", mainStatKey: "crit_", location: "", substats: [{ key: "crit_dmg_", upgrades: 3 }, { key: "atk", upgrades: 2 }, { key: "anomProf", upgrades: 1 }, { key: "hp_", upgrades: 2 }] };
  const { relics, failed } = readGear([base, { ...base, level: 0, substats: [...base.substats.slice(0, 3).map((s) => ({ ...s, upgrades: 1 })), { key: "", upgrades: 0 }] }, { ...base, rarity: "B" }, { ...base, slotKey: "1" }, { ...base, setKey: "NewSet" }], zzz, null);
  assert.deepEqual([relics.length, failed.length], [2, 3]);
  assert.deepEqual([relics[0].set, relics[0].main], ["Branch & Blade Song", { name: "CRIT Rate", percent: true, value: 24 }]);
  assert.deepEqual(values(relics[0]), ["CRIT DMG 14.4%", "ATK 38", "Anomaly Proficiency 9", "HP 6%"]);
  assert.deepEqual(relics[0].subs.map((s) => s.rolls), [3, 2, 1, 2]);
  assert.equal(relics[1].subs.length, 3);
}

/* Star Rail: sphere and rope, and values with every decimal */
{
  const affixes = (list) => ({ affixes: Object.fromEntries(list.map(([property, base, step, step_num], i) => [i, { property, base, step, step_num }])) });
  const piece = (name, type, main) => ({ name, set_id: "301", type, rarity: 5, max_level: 15, main_affix_id: main, sub_affix_id: "5" });
  const catalog = buildCatalog({
    relics: { a: piece("Herta's Space Station", "NECK", "55"), b: piece("Herta's Wandering Trek", "OBJECT", "56") }, sets: { 301: { name: "Space Sealing Station" } },
    main: { 55: affixes([["HPAddedRatio", 0.06912, 0.024192], ["IceAddedRatio", 0.062208, 0.021773]]), 56: affixes([["SPRatioBase", 0.031104, 0.010886]]) },
    sub: { 5: affixes([["AttackAddedRatio", 0.03456, 0.00432, 2], ["SpeedDelta", 2, 0.3, 2], ["CriticalChanceBase", 0.02592, 0.00324, 2], ["CriticalDamageBase", 0.05184, 0.00648, 2]]) },
  });
  const base = { set_id: 301, name: "Space Sealing Station", slot: "Planar Sphere", rarity: 5, level: 15, mainstat: "Ice DMG Boost", location: "1308", substats: [{ key: "ATK_", value: 7.776 }, { key: "SPD", value: 4.6 }, { key: "CRIT Rate_", value: 5.832 }, { key: "CRIT DMG_", value: 5.184 }] };
  const { relics, failed } = readGear([base, { ...base, set_id: "301", slot: "Link Rope", mainstat: "Energy Regeneration Rate", location: "" }, { ...base, set_id: 999 }, { ...base, mainstat: "New stat" }], hsr, catalog);
  assert.deepEqual([relics.length, failed.length], [2, 2]);
  assert.deepEqual([relics[0].name, relics[0].main, relics[0].equipped], ["Herta's Space Station", { name: "Ice DMG Boost", percent: true, value: 38.8 }, true]);
  assert.deepEqual(values(relics[0]), ["ATK 7.7%", "SPD 4", "CRIT Rate 5.8%", "CRIT DMG 5.1%"]);
  // The panel's numbers for the two: 5 is the sphere and 6 the rope
  assert.deepEqual(relics.map((r) => fromScan(r, "k").slot), [5, 6]);
}
console.log("all gear file checks passed");
