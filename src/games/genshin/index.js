// Genshin Impact for the registry in ../index.js, which describes each part.
import { findBest } from "./best-artifacts.js";
import { BONUSES } from "./bonuses.js";
import { BATTLE_PASS } from "./battle-pass.js";
import { UNSAVED, copyGains, teammates } from "./copy-gains.js";
import { currentModes } from "./cycles.js";
import { importRoster } from "./enka.js";
import * as formulas from "./formulas.js";
import { SLOTS, activeSets, setName } from "./gear.js";
import { icons } from "./icons.js";
import { CHARACTERS } from "./people.js";
import { fetchSquads } from "./squads.js";
import { compare } from "./weapons.js";

export const GENSHIN = {
  id: "genshin", name: "Genshin Impact", short: "Genshin", ready: true,
  icon: "https://is1-ssl.mzstatic.com/image/thumb/Purple221/v4/61/14/5a/61145a81-aa5b-4976-ad4a-1e2c686f4925/AppIcon-0-0-1x_U007epad-0-1-85-220.png/512x512bb.jpg",
  elements: ["Pyro", "Hydro", "Anemo", "Electro", "Dendro", "Cryo", "Geo"],
  characters: CHARACTERS,
  modes: currentModes(new Date().toISOString().slice(0, 10)),
  cyclesFor: (day) => currentModes(day),
  bonuses: BONUSES,
  dmgTypes: [],
  roleOf: (c) => c.role,
  types: ["Sword", "Claymore", "Polearm", "Bow", "Catalyst"],
  typeLabel: "Weapon", typeOf: (c) => c.weapon,
  rarities: [4, 5],
  icons,
  gear: { slots: SLOTS, activeSets, setName },
  canonicalId: (id) => id,
  estimateSquad: formulas.estimateSquad, formulas,
  weapons: { label: "weapon", plural: "weapons", rankName: (n) => `R${n}`, maxLevel: 90, icon: (w) => icons.cone(w), page: () => null, compare },
  copyGains, battlePass: BATTLE_PASS, importRoster, fetchSquads, findBest, teammates,
  relicScan: { one: "artifact", many: "artifacts", where: "the artifacts in your bag", scanners: [{ name: "Irminsul", url: "https://github.com/konkers/irminsul", how: "reads the game's network traffic" }, { name: "AdeptiScanner", url: "https://github.com/D1firehail/AdeptiScanner-GI", how: "reads the screen and moves your mouse" }, { name: "Inventory Kamera", url: "https://github.com/Andrewthe13th/Inventory_Kamera", how: "reads the screen and moves your mouse" }], load: async () => (await import("./artifact-scan.js")).scanner },
  /** The words and stats of the artifact search, see ../../best-relics-ui.js. */
  best: {
    one: "artifact", many: "artifacts", who: { free: "Spare ones and those of characters outside my squads", all: "All my artifacts", spare: "Only spare artifacts" },
    keep: "Energy Recharge", floor: ({ energy }) => ({ energy }), empty: "Read your characters' artifacts from HoYoLAB or add spare ones first.",
    helper: (name) => `${name} is in a squad for buffs, healing or shields rather than damage, so ranking their artifacts by damage would mislead you. Try this on your damage dealers.`,
    shown: (stats) => Object.keys(stats),
    text: (k, v) => (/^CRIT|Recharge$/.test(k) ? `${(v * 100).toFixed(1)}%` : Math.round(v).toLocaleString("en-US")),
    assumed: (name, others) => `${name} isn't in your squad, so this uses ${name}'s usual teammates, ${others.length > 1 ? `${others.slice(0, -1).join(", ")} and ` : ""}${others.at(-1)}. Put ${name} in your squad to use yours. ${UNSAVED}`,
    note: "Set effects count with full stacks if the character can trigger them. HoYoLAB only lists artifacts that a character wears. Spare ones count once you add them from screenshots or a scanner's file.",
  },
  // HoYoLAB is read by ./records.js, through ../../endgame-ui.js.
  importRecords: true,
  defaults: { level: 90, eidolon: 0 },
  squadSize: 4,
  enemyLevel: 100,
  /** Parts of the damage panel and the character card that only Star Rail has, or that work differently here. */
  noBreak: true, noCount: true, rankOnly: true,
  estimateNote: `Average damage to one target, crits included. It uses each character's talents, Constellations, weapon and artifacts, the squad's buffs and resonance, and a simplified rotation of about 20 seconds written for this planner. Situational effects count as active, with full stacks. Swirl, Bloom, Lunar and other reactions that hit by themselves are included, but how often they happen is a rough guess, so be careful when comparing squads built on them. Compare gear, weapons or similar squads rather than two characters. Enter only extra buffs above. Formulas: <a href="https://github.com/frzyc/genshin-optimizer" target="_blank" rel="noopener">Genshin Optimizer</a>.`,
  words: {
    gear: "weapons and artifacts", gearTitle: "Weapon and artifacts", noGear: "No gear saved. Import from HoYoLAB, or your showcase by UID, to bring in weapons and artifacts.",
    noWeapon: "No weapon equipped.", noRelics: "No artifacts saved. Read them from HoYoLAB, or import your showcase by UID.", rank: "Constellation", rankShort: "C", weaponRank: "refinement",
    hoyolab: "From your HoYoLAB battle records, with Constellations and weapons. Artifacts come too once the bookmark has read them.",
    weakLabel: "Elements to bring against", weakOn: (el) => `${el} is good here`, weakOff: (el) => `${el}, not on the list`,
    noWeak: "No elements listed. Tap the ones you want to bring.", covers: (n, all) => `Your squad has ${n} of the ${all} elements to bring.`, hits: "good here", misses: "Its damage dealers don't have a listed element.",
    noGuess: "No artifacts saved, so plain ones stand in",
  },
};
