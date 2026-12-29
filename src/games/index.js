// Game registry. Each game exposes the same shape so the UI stays game-agnostic:
//   elements, characters, modes, roleOf(character), estimateSquad(...), importRoster(...),
//   bonuses (see ../bonuses.js), dmgTypes
// `words` holds the text that differs between games. Genshin is in ./genshin/index.js
// and Zenless in ./zzz/index.js.
import { ELEMENTS, PATHS, CHARACTERS, CYCLES, MODES, PATH_ROLE, currentModes } from "./hsr/data.js";
import { estimateSquad } from "./hsr/damage.js";
import * as formulas from "./hsr/formulas.js";
import { BATTLE_PASS } from "./hsr/battle-pass.js";
import { copyGains } from "./hsr/copy-gains.js";
import { compare as compareCones } from "./hsr/weapons.js";
import { findBest } from "./hsr/best-relics.js";
import { importRoster } from "./hsr/enka.js";
import { fetchCycles, mergeCycles } from "./hsr/feed.js";
import { CHECKED, SHIPPED } from "./hsr/cycles-shipped.js";
import { importRecords } from "./hsr/records.js";
import { fetchSquads } from "./hsr/squads.js";
import { canonicalId } from "./hsr/people.js";
import { icons } from "./hsr/icons.js";
import { SLOTS, activeSets, setName } from "./hsr/gear.js";
import { BONUSES, DMG_TYPES } from "./hsr/bonuses.js";
import { GENSHIN } from "./genshin/index.js";
import { ZENLESS } from "./zzz/index.js";

// icon: the official App Store artwork, loaded from Apple.
export const GAMES = {
  hsr: {
    id: "hsr",
    name: "Honkai: Star Rail",
    short: "HSR",
    ready: true,
    icon: "https://is1-ssl.mzstatic.com/image/thumb/Purple211/v4/ac/a1/68/aca16826-6fa8-ecca-3730-5ea4578e35b4/AppIcon-0-0-1x_U007emarketing-0-8-0-85-220.png/512x512bb.jpg",
    elements: ELEMENTS,
    characters: CHARACTERS,
    modes: MODES,
    bonuses: BONUSES,
    dmgTypes: DMG_TYPES,
    roleOf: (c) => c.role || PATH_ROLE[c.path] || "dps",
    types: PATHS,
    rarities: [4, 5],
    icons,
    gear: { slots: SLOTS, activeSets, setName },
    canonicalId,
    typeLabel: "Path",
    typeOf: (c) => c.path,
    estimateSquad,
    // Optional: real skills and gear, loaded when first needed. Same call as estimateSquad.
    formulas,
    findBest,
    // Optional: the weapon comparison on a character's card, see ../weapons-ui.js.
    weapons: { label: "light cone", plural: "light cones", rankName: (n) => `S${n}`, icon: (w) => icons.cone(w), page: (c) => (c?.slug ? `https://www.prydwen.gg/star-rail/characters/${c.slug}` : null), compare: compareCones },
    // Optional: what another copy adds, for the gacha planner's banners.
    copyGains,
    // Optional: the paid battle pass's weapons, see ../battle-pass.js.
    battlePass: BATTLE_PASS,
    importRoster: (uid) => importRoster(uid, CHARACTERS),
    // Optional: live cycle updates and results from HoYoLAB (see ../endgame-ui.js).
    cyclesFor: (day, extra, notesFirst) => currentModes(day, mergeCycles(CYCLES, extra, notesFirst)),
    // Cycles from the game files that came with this version (tools/update-cycles.mjs).
    shipped: { cycles: SHIPPED, checked: CHECKED },
    fetchCycles,
    fetchSquads,
    // Characters used here may be used on the other stages too.
    freeStages: ["king-in-check"],
    importRecords: (text, serverClockFor) => importRecords(text, CHARACTERS, serverClockFor),
    // Defaults for a freshly added character. These are placeholders to edit.
    defaults: { level: 80, atk: 2400, critRate: 0.5, critDmg: 1.2, dmgBoost: 0.3, mult: 3, hits: 2, dmgType: "Skill" },
    squadSize: 4,
    enemyLevel: 95,
    // Optional: spare gear read from screenshots or a scanner's file, see ../relics-ui.js. `where` is the screen to open, `scanners` the tools whose files work, and load() gives the game's `scanner`.
    relicScan: { one: "relic", many: "relics", where: "your relics", scanners: [{ name: "HSR-Scanner", url: "https://github.com/kel-z/HSR-Scanner", how: "reads the screen and moves your mouse" }, { name: "Reliquary Archiver", url: "https://github.com/IceDynamix/reliquary-archiver", how: "reads the game's network traffic" }], load: async () => (await import("./hsr/relic-scan.js")).scanner },
    words: {
      gear: "light cones and relics", gearTitle: "Light cone and relics", noGear: "No gear saved. An import from HoYoLAB brings in light cones and relics.",
      noWeapon: "No light cone equipped.", noRelics: "No relics equipped.", rank: "Eidolon", rankShort: "E", weaponRank: "superimposition",
      hoyolab: "From your HoYoLAB battle records, with stats, light cones and relics.",
      weakLabel: "Weaknesses of", weakOn: (el) => `Weak to ${el}`, weakOff: (el) => `${el}, not a weakness`,
      noWeak: "Weaknesses unknown. Tap the elements shown in game.", covers: (n, all) => `Your squad covers ${n} of ${all} weaknesses.`, hits: "a weakness", misses: "Its damage dealers don't match a listed weakness.",
      noGuess: "Rough guess: no relics saved",
    },
  },
  zzz: ZENLESS,
  genshin: GENSHIN,
};
