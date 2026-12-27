import assert from "node:assert/strict";
import { resolveCharacter, computeStats, importRoster } from "../src/games/hsr/enka.js";
import { CHARACTERS } from "../src/games/hsr/data.js";

const NAMES = {
  1308: { name: "Acheron", element: "Thunder", path: "Warlock" },
  1506: { name: "Silver Wolf LV.999", element: "Imaginary", path: "Elation" },
  8001: { name: "{NICKNAME}", element: "Physical", path: "Warrior" },
};
assert.equal(resolveCharacter(1308, NAMES[1308], CHARACTERS).id, "acheron");
assert.equal(resolveCharacter(1506, NAMES[1506], CHARACTERS).id, "av1506");
assert.deepEqual(resolveCharacter(7777, { name: "Newcomer", element: "Thunder", path: "Warrior" }, CHARACTERS), { id: "av7777", name: "Newcomer", element: "Lightning", path: "Destruction" });
assert.equal(resolveCharacter(8010, undefined, CHARACTERS).id, "av8009"); // both Trailblazers share an entry
assert.equal(resolveCharacter(8001, NAMES[8001], CHARACTERS).name, "Trailblazer");
assert.equal(resolveCharacter(9999, undefined, CHARACTERS), null);

// Hand-computed: base 100 + 1x79 = 179, cone 121 -> 300; x1.5 = 450; +50 = 500
const promotions = { 1308: { values: [{ atk: { base: 100, step: 1 }, crit_rate: { base: 0.05, step: 0 }, crit_dmg: { base: 0.5, step: 0 } }] } };
const trees = { 1: { levels: [{ properties: [{ type: "CriticalChanceBase", value: 0.1 }] }] } };
const avatar = {
  avatarId: 1308, level: 80, promotion: 0, rank: 2,
  equipment: { _flat: { props: [{ type: "BaseAttack", value: 121 }] } },
  relicList: [{ _flat: { props: [{ type: "AttackAddedRatio", value: 0.5 }, { type: "AttackDelta", value: 50 }, { type: "CriticalDamage", value: 0.2 }, { type: "ThunderAddedRatio", value: 0.38 }, { type: "FireAddedRatio", value: 9 }] } }],
  skillTreeList: [{ pointId: 1, level: 1 }],
};
assert.deepEqual(computeStats(avatar, "Lightning", promotions, trees), { atk: 500, critRate: 0.15, critDmg: 0.7, dmgBoost: 0.38 });

// Whole import, with a character listed twice and one that is unknown
globalThis.fetch = async (url) => {
  const body = url.startsWith("/api/") ? { detailInfo: { nickname: "T", avatarDetailList: [avatar, avatar, { avatarId: 9999 }] } }
    : url.endsWith("characters.json") ? NAMES : url.endsWith("promotions.json") ? promotions : trees;
  return { ok: true, status: 200, json: async () => body };
};
const r = await importRoster("600000000", CHARACTERS);
assert.equal(r.found.length, 1);
assert.equal(r.found[0].stats.atk, 500);
assert.equal(r.found[0].eidolon, 2);
assert.deepEqual(r.unmapped, [9999]);
await assert.rejects(importRoster("12", CHARACTERS), /9 or 10 digits/);

console.log("all import checks passed");
