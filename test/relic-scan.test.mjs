import assert from "node:assert/strict";
import { asText, buildCatalog, findPiece, parsePanel, readStat, relicKey, toScannerFile } from "../src/games/hsr/relic-scan.js";

// Values from the game data files (StarRailRes), cut down to three pieces.
const affixes = (list) => ({ affixes: Object.fromEntries(list.map(([property, base, step, step_num], i) => [i, { property, base, step, step_num }])) });
const sub5 = affixes([
  ["HPDelta", 33.87, 4.233755, 2], ["AttackDelta", 16.935, 2.116877, 2], ["DefenceDelta", 16.935, 2.116877, 2],
  ["HPAddedRatio", 0.03456, 0.00432, 2], ["AttackAddedRatio", 0.03456, 0.00432, 2], ["SpeedDelta", 2, 0.3, 2],
  ["CriticalChanceBase", 0.02592, 0.00324, 2], ["CriticalDamageBase", 0.05184, 0.00648, 2], ["BreakDamageAddedRatioBase", 0.05184, 0.00648, 2],
]);
const sub4 = affixes([["HPDelta", 27.096, 3.387, 2], ["DefenceDelta", 13.548, 1.6935, 2], ["CriticalChanceBase", 0.020736, 0.002592, 2]]);
const catalog = buildCatalog({
  relics: {
    a: { name: "Guard's Shining Gauntlets", set_id: "106", type: "HAND", rarity: 5, max_level: 15, main_affix_id: "52", sub_affix_id: "5" },
    b: { name: "Guard's Shining Gauntlets", set_id: "106", type: "HAND", rarity: 4, max_level: 12, main_affix_id: "42", sub_affix_id: "4" },
    gift: { name: "Guard's Shining Gauntlets", set_id: "106", type: "HAND", rarity: 5, max_level: 15, main_affix_id: "gift", sub_affix_id: "5" },
    c: { name: "Guard's Silver Greaves", set_id: "106", type: "FOOT", rarity: 5, max_level: 15, main_affix_id: "54", sub_affix_id: "5" },
  },
  sets: { 106: { name: "Guard of Wuthering Snow" } },
  main: { gift: affixes([["HPDelta", 1, 1]]), 52: affixes([["AttackDelta", 56.448, 19.75680]]), 42: affixes([["AttackDelta", 45.1584, 15.80544]]), 54: affixes([["AttackAddedRatio", 0.06912, 0.024192], ["SpeedDelta", 4.032, 1.4]]) },
  sub: { 5: sub5, 4: sub4 },
});

// Text read from a real screenshot, with its misread icons and one misread digit
const real = [
  "7 \\", "Quantity: 573/2000", "Guard's Shining Gauntlets", "WW", "+ 15",
  { text: "£2 ATK ow", again: "352" }, { text: "@® DEF 16", again: "16" }, { text: "% CRIT Rate 9.3%", again: "93%" },
  { text: "2 CRIT DMG 17.6%", again: "174%" }, { text: "N Break Effect 5.1%", again: "51%" },
  "Guard of Wuthering Snow", "2-Pc: Reduces DMG taken by 8%.", "the wearer's HP is equal to or less", "% Equipped",
];
const { relic, issues } = parsePanel(real, catalog);
assert.deepEqual(issues, []);
assert.deepEqual([relic.setId, relic.slot, relic.rarity, relic.level, relic.equipped], ["106", "Hands", 5, 15, true]);
assert.deepEqual(relic.main, { name: "ATK", percent: false, value: 352 });
assert.deepEqual(relic.subs.map((s) => s.value), [16, 9.3, 17.4, 5.1]);

// What the user sees in the fix box reads back to the same relic
assert.equal(relicKey(parsePanel(asText(relic).split("\n"), catalog).relic), relicKey(relic));

// The Fribbels file: percent substats end in "_", flat ones and main stats do not
const file = toScannerFile([relic]);
assert.equal(file.version, 4);
assert.deepEqual(file.relics[0].substats, [{ key: "DEF", value: 16 }, { key: "CRIT Rate_", value: 9.3 }, { key: "CRIT DMG_", value: 17.4 }, { key: "Break Effect_", value: 5.1 }]);
assert.equal(file.relics[0].mainstat, "ATK");

// Numbers and labels
assert.deepEqual(readStat("ATK 4.3%").options, [{ name: "ATK", percent: true, value: 4.3 }]);
assert.deepEqual(readStat("ATK 43").options, [{ name: "ATK", percent: false, value: 43 }]);
assert.deepEqual(readStat("SPD 5").options, [{ name: "SPD", percent: false, value: 5 }]);
assert.equal(readStat("the wearer's HP is equal to 50"), null);
assert.equal(readStat("Quantity: 573/2000"), null);
assert.equal(findPiece("Guard's Shining Gauntlet5", catalog).slot, "Hands");
assert.equal(findPiece("Some Other Relic", catalog), null);

const problems = (...lines) => parsePanel(["Guard's Shining Gauntlets", ...lines], catalog).issues.join(" ");
const four = ["DEF 16", "CRIT Rate 9.3%", "CRIT DMG 17.4%", "Break Effect 5.1%"];
// Anything the game cannot show is stopped, not guessed
assert.match(problems("+15", "ATK 352", "DEF 16", "CRIT Rate 9.3%", "CRIT DMG 17.6%", "Break Effect 5.1%"), /CRIT DMG 17.6% is not a possible/);
assert.match(problems("+15", "ATK 362", ...four), /ATK 362 is not possible/);
assert.match(problems("+12", "ATK 352", ...four), /not possible on this piece at \+12/);
assert.match(problems("+15", "ATK 352", ...four.slice(1)), /Only 3 of at least 4/);
assert.match(problems("ATK 352", ...four), /level could not be read/);
assert.match(problems("+15", "ATK 352", "DEF 16", "CRIT Rate 9.3%", "CRIT Rate 9.3%", "Break Effect 5.1%"), /twice/);
assert.match(problems("+0", "ATK 56", "DEF 16", "CRIT Rate 9.3%", "CRIT DMG 17.4%"), /more upgrades/);
assert.match(problems("+15", "ATK 352", "DEF 16", { text: "CRIT Rate 9.3%", again: "97%" }, "CRIT DMG 17.4%", "Break Effect 5.1%"), /reads as CRIT Rate 9.3% or CRIT Rate 9.7%/);
assert.match(parsePanel(["Settings"], catalog).issues[0], /No relic name/);

// A 4-star is told apart by its main stat, and a dimmed fourth stat is still locked
assert.equal(parsePanel(["Guard's Shining Gauntlets", "+12", "ATK 234", "DEF 13", "HP 27", "CRIT Rate 2.0%", "Break Effect"], catalog).relic.rarity, 4);
const fresh = parsePanel(["Guard's Shining Gauntlets", "+0", { text: "ATK 56", light: 220 }, { text: "DEF 16", light: 240 }, { text: "SPD 2", light: 238 }, { text: "CRIT DMG 5.1%", light: 236 }, { text: "HP 3.4%", light: 90 }], catalog);
assert.deepEqual(fresh.issues, []);
assert.equal(fresh.relic.subs.length, 3);
assert.deepEqual(toScannerFile([fresh.relic]).relics[0].preview_substats, [{ key: "HP_", value: 3.4 }]);

console.log("all relic scan checks passed");
