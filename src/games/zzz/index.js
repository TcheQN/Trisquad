// Zenless Zone Zero for the registry in ../index.js, which describes each part.
import { BATTLE_PASS } from "./battle-pass.js";
import { findBest } from "./best-discs.js";
import { DRESSED, teammates } from "./teammates.js";
import { BONUSES } from "./bonuses.js";
import { copyGains } from "./copy-gains.js";
import { currentModes } from "./cycles.js";
import { importRoster } from "./enka.js";
import * as formulas from "./formulas.js";
import { SLOTS, activeSets, setName } from "./gear.js";
import { icons } from "./icons.js";
import { CHARACTERS } from "./people.js";
import { ROTATIONS } from "./rotations.js";
import { fetchSquads } from "./squads.js";
import { compare } from "./w-engines.js";

const ON_FIELD = new Set(Object.entries(ROTATIONS).filter(([, [role]]) => role === "dps").map(([key]) => key.toLowerCase()));
/** Someone who stays on the field, a Stun agent, or the ones who help. */
function roleOf(c) {
  const known = c.id.replaceAll("-", "");
  if (c.specialty === "Stun") return "stun";
  if (["Support", "Defense"].includes(c.specialty)) return "support";
  return ON_FIELD.has(known) || !Object.keys(ROTATIONS).some((k) => k.toLowerCase() === known) ? "dps" : "support";
}

export const ZENLESS = {
  id: "zzz", name: "Zenless Zone Zero", short: "ZZZ", ready: true,
  icon: "https://is1-ssl.mzstatic.com/image/thumb/Purple221/v4/ee/ae/db/eeaedbac-7857-3798-b6ff-de536ff16c77/AppIcon-0-0-1x_U007emarketing-0-8-0-85-220.png/512x512bb.jpg",
  elements: ["Physical", "Fire", "Ice", "Electric", "Ether", "Wind", "Lumiflux"],
  characters: CHARACTERS,
  modes: currentModes(new Date().toISOString().slice(0, 10)),
  cyclesFor: (day) => currentModes(day),
  bonuses: BONUSES,
  dmgTypes: [],
  types: ["Attack", "Stun", "Anomaly", "Support", "Defense", "Rupture", "Armorer"],
  typeLabel: "Specialty", typeOf: (c) => c.specialty,
  roleOf, roles: { dps: "Damage", stun: "Stun", support: "Support" },
  rarities: [4, 5], rarityName: (r) => (r === 5 ? "S" : "A"),
  icons,
  gear: { slots: SLOTS, activeSets, setName },
  estimateSquad: formulas.estimateSquad, formulas, fetchSquads,
  copyGains, battlePass: BATTLE_PASS, importRoster, findBest, teammates,
  relicScan: { one: "Drive Disc", many: "Drive Discs", where: "the Drive Discs in your storage", scanners: [{ name: "Ch3rryScanner", url: "https://github.com/Ch3rryTea/Ch3rryScannerZZZ", how: "reads the screen and moves your mouse" }, { name: "ZZZ Archiver", url: "https://github.com/ZeroLivesRemain/ZZZ-Archiver", how: "reads the game's network traffic" }], load: async () => (await import("./disc-scan.js")).scanner },
  /** The words and stats of the disc search, see ../../best-relics-ui.js. */
  best: {
    one: "Drive Disc", many: "Drive Discs", person: "agent", who: { free: "Spare ones and those of agents outside my squads", all: "All my Drive Discs", spare: "Only spare Drive Discs" },
    keep: "Energy Regen", floor: ({ energy }) => ({ energy }), empty: "Import from HoYoLAB or add spare ones first.",
    helper: (name) => `${name} is in a squad for Daze, buffs or shields rather than damage, so ranking their Drive Discs by damage would mislead you. Try this on your damage dealers.`,
    alone: (name) => `${name} makes the anomalies of others stronger, so ranking their Drive Discs without teammates would mislead you. Put them in a squad with another Anomaly agent.`,
    assumed: (name, others) => `${name} isn't in your squad, so this uses ${name}'s usual teammates, ${others.join(" and ")}. Put ${name} in your squad to use yours. ${DRESSED}`,
    shown: (stats) => Object.keys(stats),
    text: (k, v) => (/^CRIT|Ratio$/.test(k) ? `${(v * 100).toFixed(1)}%` : k === "Energy Regen" ? `${v.toFixed(2)}/s` : Math.round(v).toLocaleString("en-US")),
    note: "Set effects count as active, with full stacks. HoYoLAB only lists Drive Discs that an agent wears. Spare ones count once you add them from screenshots or a scanner's file.",
  },
  weapons: { label: "W-Engine", plural: "W-Engines", rankName: (n) => `P${n}`, maxLevel: 60, icon: (w) => icons.cone(w), page: () => null, compare },
  // HoYoLAB is read by ./records.js, through ../../endgame-ui.js. It brings agents and endgame results.
  importRecords: true,
  defaults: { level: 60, eidolon: 0 },
  squadSize: 3,
  enemyLevel: 70, fullLevel: 60,
  /** A new agent may have no formulas yet. Their listed squads still count when suggesting one. */
  unrated: 0.8,
  /** Parts of the damage panel and the character card that only Star Rail has, or that work differently here. */
  noBreak: true, noCount: true, rankOnly: true,
  estimateNote: `Average damage to one boss in about 40 seconds, crits included. It uses each agent's skills, Core Skill, Mindscapes, W-Engine and Drive Discs, the squad's buffs, and a simplified rotation written for this planner. The boss counts as Stunned for 30% of that time with a Stun agent in the squad, and 15% without. Situational effects count as active, with full stacks. How often Attribute Anomalies, Disorder, Vortex and Abloom happen is a rough guess, so be careful when comparing squads built on them. Compare gear or similar squads rather than two agents. Enter only extra buffs above. Formulas: <a href="https://github.com/frzyc/genshin-optimizer" target="_blank" rel="noopener">Genshin Optimizer</a>, with this planner's own kits for the newest agents.`,
  words: {
    gear: "W-Engines and Drive Discs", gearTitle: "W-Engine and Drive Discs", noGear: "No gear saved. Import your showcase by UID to bring in W-Engines and Drive Discs.",
    hoyolab: "From your HoYoLAB battle records, with W-Engines, Drive Discs and skills.",
    noWeapon: "No W-Engine equipped.", noRelics: "No Drive Discs equipped.", rank: "Mindscape", rankShort: "M", weaponRank: "phase",
    weakLabel: "Weaknesses of", weakOn: (el) => `Weak to ${el}`, weakOff: (el) => `${el}, not a weakness`,
    noWeak: "No weaknesses listed. Tap the ones you see in the game.", covers: (n, all) => `Your squad covers ${n} of ${all} weaknesses.`, hits: "strong against a weakness here", misses: "Its damage dealer doesn't hit a listed weakness.",
    noGuess: "No Drive Discs saved, so plain ones stand in",
  },
};
