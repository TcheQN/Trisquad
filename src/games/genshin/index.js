// Genshin Impact for the registry in ../index.js, which describes each part.
import { BONUSES } from "./bonuses.js";
import { BATTLE_PASS } from "./battle-pass.js";
import { copyGains } from "./copy-gains.js";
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
  copyGains, battlePass: BATTLE_PASS, importRoster, fetchSquads,
  // HoYoLAB is read by ./records.js, through ../../endgame-ui.js.
  importRecords: true,
  defaults: { level: 90, eidolon: 0 },
  squadSize: 4,
  enemyLevel: 100,
  /** Parts of the damage panel and the character card that only Star Rail has, or that work differently here. */
  noBreak: true, noCount: true, rankOnly: true,
  estimateNote: `Average damage to one target, crits included. It uses each character's talents, Constellations, weapon and artifacts, the squad's buffs and resonance, and a simplified rotation of about 20 seconds written for this planner. Situational effects count as active, with full stacks. Swirl, Bloom, Lunar and other reactions that hit by themselves are included, but how often they happen is a rough guess, so be careful when comparing squads built on them. Compare gear, weapons or similar squads rather than two characters. Enter only extra buffs above. Formulas: <a href="https://github.com/frzyc/genshin-optimizer" target="_blank" rel="noopener">Genshin Optimizer</a>.`,
  words: {
    gear: "weapons and artifacts", gearTitle: "Weapon and artifacts", noGear: "No gear saved. Import your showcase by UID to bring in weapons and artifacts.",
    noWeapon: "No weapon equipped.", noRelics: "No artifacts saved. Import your showcase by UID to bring them in.", rank: "Constellation", rankShort: "C", weaponRank: "refinement",
    hoyolab: "From your HoYoLAB battle records, with Constellations and weapons. Artifacts come with your showcase.",
    weakLabel: "Elements to bring against", weakOn: (el) => `${el} is good here`, weakOff: (el) => `${el}, not on the list`,
    noWeak: "No elements listed. Tap the ones you want to bring.", covers: (n, all) => `Your squad has ${n} of the ${all} elements to bring.`, hits: "good here", misses: "Its damage dealers don't have a listed element.",
    noGuess: "No artifacts saved, so plain ones stand in",
  },
};
