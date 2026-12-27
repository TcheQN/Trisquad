// The made-up player shown in the guide. Nothing here comes from a real account.
// Only the guide uses it, and it is never saved (see guide-mode.js).
import { CHARACTERS } from "./games/hsr/people.js";

// Main stats for body, feet, sphere and rope, and the substats, for each kind of build.
// "ELEMENT" becomes the character's own element.
const BUILDS = {
  crit: { mains: [["CRIT Rate", "32.4%"], ["SPD", "25"], ["ELEMENT", "38.8%"], ["ATK", "43.2%"]], subs: ["CRIT DMG", "CRIT Rate", "ATK", "SPD", "HP"] },
  dot: { mains: [["ATK", "43.2%"], ["SPD", "25"], ["ELEMENT", "38.8%"], ["ATK", "43.2%"]], subs: ["SPD", "Effect Hit Rate", "Break Effect", "HP", "CRIT Rate"] },
  break: { mains: [["ATK", "43.2%"], ["SPD", "25"], ["ATK", "43.2%"], ["Break Effect", "64.8%"]], subs: ["Break Effect", "SPD", "HP", "Effect RES", "DEF"] },
  support: { mains: [["CRIT DMG", "64.8%"], ["SPD", "25"], ["HP", "43.2%"], ["Energy Regen", "19.4%"]], subs: ["SPD", "CRIT DMG", "HP", "Effect RES", "DEF"] },
  heal: { mains: [["Healing Boost", "34.5%"], ["SPD", "25"], ["HP", "43.2%"], ["Energy Regen", "19.4%"]], subs: ["SPD", "HP", "Effect RES", "DEF", "Break Effect"] },
};
// One upgrade of each substat, its unit, and the decimals the game shows.
const ROLL = { "CRIT DMG": [5.8, "%"], "CRIT Rate": [2.9, "%"], ATK: [3.8, "%"], HP: [3.8, "%"], DEF: [4.8, "%"], SPD: [2.3, ""], "Effect Hit Rate": [3.8, "%"], "Effect RES": [3.8, "%"], "Break Effect": [5.8, "%"] };

// id, eidolon, light cone, relic set, ornament set, build. The first ones are the damage dealers.
const PEOPLE = [
  ["acheron", 0, 21001, 117, 314, "crit"], ["firefly", 1, 21042, 119, 316, "break"], ["feixiao", 0, 21010, 120, 315, "crit"],
  ["av1401", 0, 23000, 122, 309, "crit"], ["kafka", 0, 21001, 116, 301, "dot"], ["av1307", 0, 21008, 116, 301, "dot"], ["jingliu", 0, 21038, 104, 309, "crit"],
  ["ruan-mei", 0, 21048, 118, 308, "support"], ["robin", 0, 21025, 101, 310, "support"], ["sparkle", 0, 21018, 118, 310, "support"], ["bronya", 1, 21018, 118, 310, "support"],
  ["tingyun", 6, 21018, 114, 308, "support"], ["pela", 6, 21001, 117, 302, "support"], ["silver-wolf", 0, 21001, 117, 308, "support"],
  ["gallagher", 6, 21000, 101, 310, "heal"], ["huohuo", 0, 21000, 101, 302, "heal"], ["fu-xuan", 0, 21023, 103, 302, "support"], ["aventurine", 0, 21023, 103, 310, "support"],
];
export const DEALERS = ["acheron", "feixiao", "av1401", "jingliu", "firefly", "kafka", "av1307"];

/** Relic number `n` of a build. `good` puts more upgrades on the best substats. */
function relic(slot, set, build, element, n, good) {
  const main = slot === 1 ? ["HP", "705"] : slot === 2 ? ["ATK", "352"] : BUILDS[build].mains[slot - 3].map((x) => (x === "ELEMENT" ? `${element} DMG` : x));
  const subs = BUILDS[build].subs.filter((s) => s !== main[0] || slot < 3).slice(0, 4), up = [1, 1, 1, 1];
  if (good) subs.forEach((s, i) => { up[i] = s === "SPD" || i === 0 ? 3 : i === 1 ? 2 : 1; });
  else for (let i = 0; i < 4; i++) up[(n + i * 3) % 4]++;
  return { set, slot, name: "", level: 15, rarity: 5, main,
    subs: subs.map((s, i) => { const [one, unit] = ROLL[s], v = one * up[i] + ((n + i) % 3) * 0.2; return [s, unit ? `${v.toFixed(1)}%` : String(Math.floor(v)), up[i]]; }) };
}

function squadStore(page, gameId) {
  const roster = {};
  PEOPLE.forEach(([id, eidolon, cone, set, ornament, build], p) => {
    const c = CHARACTERS.find((x) => x.id === id);
    roster[`hsr:${id}`] = { level: 80, eidolon, gear: { cone: { id: cone, name: CONES[cone], level: 80, rank: cone === 23000 ? 1 : 5 },
      relics: [1, 2, 3, 4, 5, 6].map((slot) => relic(slot, slot < 5 ? set : ornament, build, c.element, p * 6 + slot)) } };
  });
  // Better relics nobody wears, so the search has something to find.
  const spare = PEOPLE.slice(0, 7).flatMap(([id, , , set, ornament, build], p) => [1, 3, 6].map((slot) =>
    ({ key: `sample-${p}-${slot}`, worn: false, ...relic(slot, slot < 5 ? set : ornament, build, CHARACTERS.find((x) => x.id === id).element, p + slot, true) })));
  return { page, gameId, roster, relics: { hsr: spare } };
}
const CONES = { 21000: "Post-Op Conversation", 21001: "Good Night and Sleep Well", 21008: "Eyes of the Prey", 21010: "Swordplay", 21018: "Dance! Dance! Dance!", 21023: "We Are Wildfire", 21025: "Past and Future", 21038: "Flames Afar", 21042: "Indelible Promise", 21048: "Dream's Montage", 23000: "Night on the Milky Way" };

const GACHA = {
  hsr: { wallet: { jade: 4800, passes: 6, starlight: 120 }, pity: { character: 31, lightCone: 12 }, sure: {} },
  genshin: { wallet: { primogems: 4800, fates: 6, starglitter: 30 }, pity: { character: 31, weapon: 12 }, sure: {} },
  zzz: { wallet: { polychrome: 4800, tapes: 6, residual: 120 }, pity: { character: 31, wEngine: 12 }, sure: {} },
};

/** What the guide's storage starts with, by storage key. */
export const sampleStore = (page, gameId) => ({ "squad-planner:v1": squadStore(page, gameId), "gacha-planner:v1": structuredClone(GACHA) });
