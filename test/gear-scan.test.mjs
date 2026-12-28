// Reading Genshin artifacts and Zenless Drive Discs from the text of a screenshot.
// The rows come from real pictures of the games, with what the recognizer misread.
import assert from "node:assert/strict";
import { MAINS, PIECES, SUBS } from "../src/games/genshin/artifact-scan-data.js";
import { SETS as ARTIFACT_SETS } from "../src/games/genshin/gear-names.js";
import * as genshin from "../src/games/genshin/artifact-scan.js";
import { GAMES } from "../src/games/index.js";
import * as zenless from "../src/games/zzz/disc-scan.js";
import { fromScan } from "../src/relics-ui.js";
import { relicPool } from "../src/best-relics-ui.js";

const values = (r) => r.subs.map((s) => `${s.name} ${s.value}${s.percent ? "%" : ""}`);
/** What reading some rows complains about. */
const issues = (m, rows) => m.parsePanel(rows).issues.join(" ");
const back = (m, relic) => assert.equal(m.relicKey(m.parsePanel(m.asText(relic).split("\n")).relic), m.relicKey(relic));

/* ---------- Genshin ---------- */
{
  const real = [
    { text: "Equipped ©", again: ["comes)"] }, { text: "Sundered Feather - x -", again: ["Sundered Feather - N -"] }, { text: "Plume of Death", again: ["Plume of Death 8)"] },
    { text: "ATK 31", again: ["ATK 3n", "ATK 31", "ATK 311"] }, "L868 8 & ¢", "+20",
    { text: "CRIT DMG+29.5%", again: ["» CRIT DMG+29.5%"] }, "ATK+14.0%", { text: "CRIT Rate+3.1%", again: ["+ CRIT Rate+3.1%"] }, "DEF+6.6%",
    "Emblem of Severed", "Fate: (4)", "@ 2-Piece Set: Energy", "Recharge +20%",
  ];
  const { relic, issues: none } = genshin.parsePanel(real);
  assert.deepEqual(none, []);
  assert.deepEqual([relic.setId, relic.slot, relic.rarity, relic.level, relic.equipped], [15020, 2, 5, 20, false]);
  assert.deepEqual(relic.main, { name: "ATK", percent: false, value: 311 });
  assert.deepEqual(values(relic), ["CRIT DMG 29.5%", "ATK 14%", "CRIT Rate 3.1%", "DEF 6.6%"]);
  back(genshin, relic);
  // Saved the way HoYoLAB writes it, so a worn piece on a picture isn't counted twice
  const saved = fromScan(relic, "k", genshin.scanner.write);
  assert.deepEqual([saved.main, saved.subs[1]], [["ATK", "311"], ["ATK", "14.0%", 1]]);
  const worn = { ...saved, subs: saved.subs.map(([n, v]) => [n, v.replace(".0%", "%"), 2]) };
  assert.equal(relicPool({ id: "a", who: "all", roster: { a: { gear: { relics: [worn] } } }, spare: [saved], busy: new Set() }).length, 1);

  // In the bag, the main stat's name stands above its value and is hard to read
  const bag = (main, ...more) => ["Storm Cage", "Sands of Eon", ...main, "+20", "CRIT DMG+29.5%", "HP+269", "CRIT Rate+3.1%", "DEF+6.6%", "Emblem of Severed Fate:", ...more];
  assert.equal(genshin.parsePanel(bag(["Energy Recharge", "51.8%"])).relic.main.name, "Energy Recharge");
  assert.equal(genshin.parsePanel(bag(["51.8%"])).issues.length, 0); // no other stat reaches this value
  assert.match(issues(genshin, bag(["46.6%"])), /name could not be read/); // HP and ATK both do
  assert.equal(genshin.parsePanel(bag(["ATK", "46.6%"], "Equipped: Raiden Shogun")).relic.equipped, true);

  // Anything the game cannot show is stopped, not guessed
  const four = ["CRIT DMG+29.5%", "HP+269", "CRIT Rate+3.1%", "DEF+6.6%"], sands = (...rows) => issues(genshin, ["Storm Cage", ...rows]);
  assert.equal(sands("ATK 46.6%", "+20", ...four), "");
  assert.match(sands("ATK 46.8%", "+20", ...four), /ATK 46.8% is not possible on this sands at \+20/);
  assert.match(sands("ATK 46.6%", "+16", ...four), /not possible/);
  assert.match(sands("ATK 46.6%", "+20", "CRIT DMG+29.4%", ...four.slice(1)), /29.4% is not a possible/);
  assert.match(sands("ATK 46.6%", "+20", ...four.slice(1)), /Only 3 of at least 4/);
  assert.match(sands("ATK 46.6%", "+20", "ATK+5.8%", ...four.slice(1)), /ATK appears twice/);
  assert.match(sands("ATK 7.0%", "+0", ...four), /more upgrades/);
  assert.match(sands("ATK 46.6%", "+20", { text: four[0], again: ["CRIT DMG+28.8%"] }, ...four.slice(1)), /reads as/);
  assert.match(sands("ATK 46.6%", "+20", ...four, "Gladiator's Finale:"), /another artifact/);
  assert.match(issues(genshin, ["Settings"]), /No artifact name/);

  // A substat that isn't active yet is kept apart
  const fresh = genshin.parsePanel(["Storm Cage", "ATK 7.0%", "+0", "CRIT DMG+7.8%", "HP+269", "CRIT Rate+3.1%", "DEF+6.6% (unactivated)"]);
  assert.deepEqual(fresh.issues, []);
  assert.deepEqual([fresh.relic.subs.length, fresh.relic.preview.length], [3, 1]);
  back(genshin, fresh.relic);
  // A 4-star is told apart by its values
  assert.equal(genshin.parsePanel(["Storm Cage", "ATK 34.8%", "+16", "HP+215", "DEF+15", "CRIT Rate+2.8%", "CRIT DMG+5.0%"]).relic.rarity, 4);

  assert.equal(new Set(PIECES.flatMap((p) => p[2]).filter(Boolean)).size, PIECES.flatMap((p) => p[2]).filter(Boolean).length);
  assert.deepEqual(PIECES.map((p) => p[0]), Object.keys(ARTIFACT_SETS).map(Number), "run vendor/genshin-optimizer/build/data.mjs");
  assert.ok(MAINS[5].HP[20] === 4780 && MAINS[5]["Elemental Mastery"][20] === 187 && SUBS[5]["CRIT Rate%"][3.9] === 1);
}

/* ---------- Zenless ---------- */
{
  const real = [
    "Chaotic Metal 2) Fv—", { text: "[5]", again: ["re Meta"] }, "OX. VET", "© Lv.15/15", "Main Stat", { text: "PEN Ratio 24%", numbers: ["24%"] }, "Sub-Stats",
    { text: "CRIT DMG 4.8%", numbers: ["4.8%"] }, { text: "ATK 3%", numbers: ["3%"] }, { text: "CRIT Rate +4 12%", numbers: ["12%"] }, { text: "Anomaly Proficiency", again: ["Anomaly Proficiency 9"], numbers: ["9"] }, "Cor Effornd wr", "ob 8 View",
  ];
  const { relic, issues: none } = zenless.parsePanel(real);
  assert.deepEqual(none, []);
  assert.deepEqual([relic.setId, relic.slot, relic.rarity, relic.level], [32300, 5, 5, 15]);
  assert.deepEqual(values(relic), ["CRIT DMG 4.8%", "ATK 3%", "CRIT Rate 12%", "Anomaly Proficiency 9"]);
  back(zenless, relic);
  const saved = fromScan(relic, "k", zenless.scanner.write);
  assert.deepEqual([saved.main, saved.subs[2]], [["PEN Ratio", "24%"], ["CRIT Rate", "12%", 5]]);

  // A name on two lines, with the numbers of a picture that lost some signs
  const two = zenless.parsePanel(["3665158", "Branch & Blade", "Song [ 1 ]", "Lv. 15/15", "HP 2,200", "ATK +2 9", "ATK +1 38", "PEN 9", "CRIT Rate +2 72%"]);
  assert.deepEqual([two.issues, two.relic.set, two.relic.slot, values(two.relic)], [[], "Branch & Blade Song", 1, ["ATK 9%", "ATK 38", "PEN 9", "CRIT Rate 7.2%"]]);
  assert.deepEqual(values(zenless.parsePanel(["Swing Jazz [3]", "Lv. 00/15", "DEF 46", "HP 12", "PEN 9", "CRIT Rate 2.4%"]).relic)[0], "HP 112");

  const disc = (...rows) => issues(zenless, rows), four = ["CRIT DMG 4.8%", "ATK 3%", "CRIT Rate +4 12%", "Anomaly Proficiency 9"];
  assert.match(disc("Chaotic Metal", "Lv. 15/15", "HP 30%", ...four), /slot's number could not be read/); // 4, 5 and 6 can all have it
  assert.equal(disc("Chaotic Metal", "Lv. 15/15", "PEN Ratio 24%", ...four), ""); // only slot 5 can
  assert.match(disc("Chaotic Metal [4]", "Lv. 15/15", "PEN Ratio 24%", ...four), /not possible in slot 4/);
  assert.match(disc("Chaotic Metal [5]", "Lv. 12/15", "PEN Ratio 24%", ...four), /not a possible main stat at level 12/);
  assert.match(disc("Chaotic Metal [5]", "PEN Ratio 24%", ...four), /level could not be read/);
  assert.match(disc("Chaotic Metal [5]", "Lv. 15/15", "PEN Ratio 24%", "CRIT DMG 4.7%", ...four.slice(1)), /4.7% is not a possible/);
  assert.match(disc("Chaotic Metal [5]", "Lv. 15/15", "PEN Ratio 24%", "CRIT DMG 9.6%", ...four.slice(1)), /takes \+1, but/);
  assert.match(disc("Chaotic Metal [5]", "Lv. 15/15", "PEN Ratio 24%", "CRIT DMG 4.8%", "ATK 3%", "CRIT Rate +1 4.8%", "PEN 9"), /doesn't match level 15/);
  assert.match(disc("Chaotic Metal [5]", "Lv. 09/09", "PEN Ratio 8%"), /B-Rank/);
  assert.match(disc("Settings"), /No Drive Disc name/);
  const a = zenless.parsePanel(["Soul Rock [6]", "Lv. 12/12", "Energy Regen 40%", "ATK 13", "Anomaly Proficiency +2 18", "DEF +1 20", "DEF 3.2%"]);
  assert.deepEqual([a.issues, a.relic.rarity], [[], 4]);
}

// Every game's reader has what the window needs, and its example can be read
for (const g of Object.values(GAMES)) {
  const s = await g.relicScan.load();
  for (const f of ["load", "parse", "asText", "keyOf"]) assert.equal(typeof s[f], "function", `${g.id} ${f}`);
  assert.ok(s.layout === g.id && s.sample && g.relicScan.one && g.relicScan.many && g.relicScan.where);
}
console.log("all gear scan checks passed");
