// Game registry. Each game exposes the same shape so the UI stays game-agnostic:
//   elements, characters, modes, roleOf(character), estimateSquad(...), importRoster(...),
//   bonuses (see ../bonuses.js), dmgTypes
// ZZZ and Genshin have only the gacha planner (../gacha/). Their squad planners would plug in here.
// Genshin already has its characters and cycles, for the HoYoLAB import.
import { ELEMENTS, PATHS, CHARACTERS, CYCLES, MODES, PATH_ROLE, currentModes } from "./hsr/data.js";
import { estimateSquad } from "./hsr/damage.js";
import * as formulas from "./hsr/formulas.js";
import { copyGains as zenlessCopyGains } from "./zzz/w-engines.js";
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
import { BONUSES as GENSHIN_BONUSES } from "./genshin/bonuses.js";
import { CHARACTERS as GENSHIN_CHARACTERS } from "./genshin/people.js";
import { currentModes as genshinModes } from "./genshin/cycles.js";
import { copyGains as genshinGains } from "./genshin/copy-gains.js";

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
  },
  zzz: { id: "zzz", name: "Zenless Zone Zero", short: "ZZZ", ready: false, copyGains: zenlessCopyGains,
    icon: "https://is1-ssl.mzstatic.com/image/thumb/Purple221/v4/ee/ae/db/eeaedbac-7857-3798-b6ff-de536ff16c77/AppIcon-0-0-1x_U007emarketing-0-8-0-85-220.png/512x512bb.jpg" },
  genshin: { id: "genshin", name: "Genshin Impact", short: "Genshin", ready: false,
    icon: "https://is1-ssl.mzstatic.com/image/thumb/Purple221/v4/61/14/5a/61145a81-aa5b-4976-ad4a-1e2c686f4925/AppIcon-0-0-1x_U007epad-0-1-85-220.png/512x512bb.jpg", bonuses: GENSHIN_BONUSES,
    characters: GENSHIN_CHARACTERS, modes: genshinModes(new Date().toISOString().slice(0, 10)), cyclesFor: (day) => genshinModes(day), canonicalId: (id) => id, copyGains: genshinGains },
};
