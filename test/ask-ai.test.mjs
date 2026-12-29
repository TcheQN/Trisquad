// The questions players take to their own AI.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ASSISTANTS, bannerQuestion, commonWeak, compareQuestion, describe, improveQuestion, investQuestion, linkFor, matesOf, ownedIn, related } from "../src/ask-ai.js";
import { GAMES } from "../src/games/index.js";
import { RECOMMENDED } from "../src/recommended-data.js";
import { sampleStore } from "../src/guide-sample.js";

const { hsr, genshin, zzz } = GAMES, roster = sampleStore("squad", "hsr")["squad-planner:v1"].roster;
const id = (name) => hsr.characters.find((c) => c.name === name).id;

// Who counts as related
assert.equal(ownedIn(roster, hsr).length, 18);
assert.equal(ownedIn({ ...roster, "genshin:amber": { level: 90 }, "hsr:nobody": {} }, hsr).length, 18);
assert.equal(describe({ c: hsr.characters.find((c) => c.id === "acheron"), r: { level: 70, eidolon: 2 } }, hsr), "Acheron E2, level 70");
const teams = { "hsr:memory-of-chaos": { stages: { a: [[["acheron", "pela", "silver-wolf", "aventurine"], 20, 1], [["acheron", "pela", "sparkle", "gallagher"], 5, 2], [["firefly", "ruan-mei", "tingyun", "gallagher"], 50, 1]] } }, "zzz:x": { stages: { a: [[["acheron", "x"], 90, 1]] } } };
assert.deepEqual(matesOf("acheron", hsr, teams).slice(0, 3), ["pela", "silver-wolf", "aventurine"]);
assert.ok(!matesOf("acheron", hsr, teams).includes("ruan-mei"));
assert.ok(matesOf("anastasya", genshin).includes("danica"));
assert.ok(matesOf("kafka", zzz).includes("vivian"));
const some = Object.fromEntries(Object.entries(roster).filter(([k]) => k !== "hsr:pela"));
const who = related({ item: { pic: "1308" }, roster: some, game: hsr, teams });
assert.ok(who.missing.includes("Pela") && who.mates.some((x) => x.c.id === "silver-wolf"));
assert.ok(who.similar.length && who.similar.every((x) => x.c.id !== "acheron" && hsr.roleOf(x.c) === "dps"));
assert.ok(who.weapons.length && who.weapons.every((w) => w.name && w.by));
// Someone too new for the lists goes by the banner's own words.
const fresh = related({ item: {}, about: "Fire, Finality", roster, game: hsr, teams });
assert.deepEqual([fresh.c, fresh.element, fresh.mates.length], [null, "Fire", 0]);
assert.ok(fresh.similar.every((x) => x.c.element === "Fire") && fresh.similar.length);

// Few related ones: the most built characters stand in.
const few = related({ item: { pic: "1308" }, roster: { "hsr:bronya": roster["hsr:bronya"], "hsr:acheron": roster["hsr:acheron"] }, game: hsr, teams: {} });
assert.deepEqual([few.mates.length, few.others.map((x) => x.c.id)], [0, ["bronya"]]);
assert.equal(who.others.length, 0);

// The banner question
const ask = (more = {}) => bannerQuestion({ game: hsr, imported: true, who, b: { opens: "", closes: "Jan 31", note: "" }, items: [{ name: "Acheron", label: "", has: "", gain: "" }, { name: "Along the Passing Shore", label: "Light Cone", has: "S1", gain: "about +5% damage" }],
  rolls: { word: "warps", now: "36", later: "74" }, pity: ["Character pity: 31 of 90, not guaranteed (50/50)"], chances: [{ what: "Acheron", now: "21%", later: "48%" }], ...more });
const text = ask();
for (const part of [/^I play Honkai: Star Rail\. Is it worth rolling for Acheron \(Lightning Nihility\) on my account, or should I skip\?/, /It closes Jan 31\./, /- Acheron: don't have it/, /Along the Passing Shore: S1\. The next copy is worth about \+5% damage/,
  /- 36 now, about 74 by the time it closes/, /31 of 90/, /  - Acheron: 21% now, 48% by the time it closes/, /Start with "Roll" or "Skip"/]) assert.match(text, part);
assert.match(ask({ items: [{ name: "Acheron", has: null }] }), /Acheron: not sure/);
assert.match(ask({ imported: false }), /haven't listed my characters/);
assert.doesNotMatch(ask({ rolls: { word: "warps", now: "3", later: null } }), /about null|now, about /);
assert.ok(text.length < 2200, `short: ${text.length}`);

// How to improve one character
const ach = { c: hsr.characters.find((c) => c.id === "acheron"), r: { ...roster["hsr:acheron"], gear: { ...roster["hsr:acheron"].gear, relics: roster["hsr:acheron"].gear.relics.filter((p) => p.slot !== 6) } } };
const bare = improveQuestion({ game: hsr, x: ach, rec: RECOMMENDED.hsr.acheron });
for (const part of [/^I play Honkai: Star Rail\. How can I improve my Acheron \(Lightning Nihility\)\?/, /- Level 80, E0\n- Light cone: Good Night and Sleep Well, level 80, S5\n/, /- Body: CRIT Rate 32\.4%, \+15, Pioneer Diver of Dead Waters, with CRIT DMG /, /- Empty: Rope\n/, /- Main stats: Body CRIT Rate or CRIT DMG; /, /- Substats: CRIT Rate, CRIT DMG/]) assert.match(bare, part);
assert.doesNotMatch(bare, /already own|leveling|estimates are/);
const rich = improveQuestion({ game: hsr, x: ach, stats: ["ATK 3,000"], fight: "against Hoolay, with Pela", levels: ["Skill, level 8 → 10: +4.1%"], swaps: [{ where: "Body", what: "CRIT DMG 64.8%, +15, X", from: "spare", gain: "+3.0% damage" }] });
assert.match(rich, /each swapped in alone:\n- Body: CRIT DMG 64\.8%, \+15, X \(spare, \+3\.0% damage\)\n\nDamage from leveling/);
assert.doesNotMatch(rich, /Recommended for them/);
const poor = [["zzz", "ellen"], ["genshin", "diluc"]].map(([g, who]) => improveQuestion({ game: GAMES[g], x: { c: GAMES[g].characters.find((c) => c.id === who), r: { level: 1, eidolon: 0 } }, rec: RECOMMENDED[g][who] }));
assert.match(poor[0], /- No W-Engine saved\n- Their Drive Discs aren't saved\n/);

// Which of two
const option = (more) => ({ name: "Acheron E1", facts: "Lightning Nihility", has: "E0", opens: "", closes: "Jan 31", gain: "about +12% damage", who, pity: "Character pity: 31 of 90, not guaranteed (50/50)", now: "21%", later: "48%", ...more });
const versus = compareQuestion({ game: hsr, imported: true, rolls: { word: "warps", now: "36" }, both: "9% by the time they close, going for Acheron E1 first",
  options: [option(), option({ name: "Along the Passing Shore S1", facts: "Light Cone", isWeapon: true, has: "", forWhom: "Acheron, who I have at E0", opens: "Jan 13", now: false, gain: "" })] });
for (const part of [/^I play Honkai: Star Rail\. Should I roll for Acheron E1 or Along the Passing Shore S1\?/, /Option 1: Acheron E1 \(Lightning Nihility\)\n- Closes Jan 31\n- I have now: E0\n- Worth about \+12% damage/, /Option 2: .*\n- Opens Jan 13, closes Jan 31\n- I have now: none\n- For Acheron, who I have at E0\n- Light cones I could use instead/,
  /21% now, 48% by the time it closes/, /everything on it: 48% by the time it closes/, /Chance of getting both: 9%/, /"Skip both"/]) assert.match(versus, part);
assert.ok(versus.length < 2800, `short: ${versus.length}`);

// What to invest in next
const squads = [{ where: "Memory of Chaos, Node 1", ids: ["pela", "acheron"] }];
const next = investQuestion({ game: hsr, roster, squads, modes: [{ name: "Pure Fiction", result: "9 of 12", weak: "Fire" }], upgrades: [{ name: "Acheron", items: ["Skill, level 8 → 10: +4.1%"] }] });
assert.match(next, /My main characters:\n- (Acheron|Pela) E/);
assert.match(next, /Node 1: Pela, Acheron\n/);
assert.match(next, /\n\nEndgame now:\n- Pure Fiction: 9 of 12\. Good elements: Fire\n/);
assert.match(next, /Acheron: Skill, level 8 → 10: \+4\.1%/);
assert.equal(commonWeak({ stages: [{ enemies: [{ weaknesses: ["Ice", "Fire"] }, { weaknesses: ["Fire"] }] }] }), "Fire and Ice");
// Every game's gear reads well.
const gz = { "zzz:ellen": { level: 60, eidolon: 1, gear: { weapon: { id: 14119, name: "Deep Sea Visitor", level: 60, rank: 1, rarity: 5 }, relics: [], skills: { basic: 9, special: 9, dodge: 3, chain: 9, assist: 4 }, core: 5 } }, "genshin:diluc": { level: 80, eidolon: 0, gear: { weapon: { id: 12502, name: "Wolf's Gravestone", level: 80, rank: 1, rarity: 5 }, relics: [{ set: 15006, slot: 1, level: 16 }], talents: [9, 8, 7] } } };
assert.match(investQuestion({ game: zzz, roster: gz }), /- Ellen M1 with Deep Sea Visitor P1, skills 9\/3\/4\/9\/9, core E, Drive Discs not known/);
assert.match(investQuestion({ game: genshin, roster: gz }), /- Diluc C0, level 80 with Wolf's Gravestone R1 \(level 80\), skills 9\/8\/7, no complete set, 1 artifact not fully leveled/);
for (const t of [bare, rich, ...poor, text, next, versus, ask({ plan: ["X"], next: ["Y"] }), investQuestion({ game: hsr, roster: {} })]) assert.doesNotMatch(t, /undefined|null|NaN|false|\u0000|\n\n\n/);

// Links: filled in when short, copied only when long
for (const a of ASSISTANTS) {
  const { url, filled } = linkFor(a, "Roll & skip? 50%\nYes");
  assert.ok(filled && new URL(url).searchParams.get("q") === "Roll & skip? 50%\nYes");
  assert.deepEqual(linkFor(a, "x".repeat(9000)), { url: a.url, filled: false });
}
// No UID or name can get in, because the text never reads them.
for (const f of ["ask-ai.js", "ask-ai-ui.js"]) assert.doesNotMatch(readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8"), /getUid|profileOf|localStorage|fetch\(/);
console.log("all ask-ai checks passed");
