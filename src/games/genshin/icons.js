// Genshin artwork. Pictures load from Enka.Network and from Genshin Optimizer's
// public repository, which republish the game's own icons. See art.js for the names.
// Enemy pictures and mode badges load from Nanoka, with Project Yatta as the fallback for enemies.
import { ELEMENT_PATHS, PEOPLE, SLOT_PATHS, STAT_PATHS, WEAPON_FILES } from "./art.js";
import { SETS, WEAPONS } from "./gear-names.js";

const UI = "https://enka.network/ui/", GO = "https://raw.githubusercontent.com/frzyc/genshin-optimizer/master/libs/gi/assets/src/";
const NANOKA = "https://static.nanoka.cc/assets/gi/", YATTA = "https://gi.yatta.moe/assets/UI/monster/";
/** The game's picture name for each enemy in cycles.js, as the game lists it for that cycle. */
const FOES = {
  "winged-lion": "Chimera_Manticore", "immortal-construct": "Zharptitsa_02", "volkodlak-archer": "Volkodlak_Greyhound_Furiosa",
  "open-eyed": "Watcher_Primo_01", "glacial-wolf": "Magbeast_Steppenwolf_02", geovishap: "Drake_Primo_Rock",
  "field-generator": "MachinaIustitia_Gravitas", "arithmetic-mek": "MachinaIustitia_Pylon", moongecko: "Magbeast_Gecko", "mountain-king": "Natsaurus_Hookwalker_Primo",
  shellspinner: "Chimera_Starlutra", "guardian-blade": "Snegurochka_Contessa_02",
};
/** No source was found for the modes' own icons, so these are the badges of the Abyss, Theater and Challenger achievements. */
const MODES = { "spiral-abyss": "B005", "imaginarium-theater": "B006", "stygian-onslaught": "B004" };
const COLORS = { Pyro: "#ff7a5c", Hydro: "#4cb8ff", Anemo: "#5fe0b5", Electro: "#c08bff", Dendro: "#8fd14f", Cryo: "#8be3f5", Geo: "#f5bf4f" };
const PIECE = [null, 4, 2, 5, 1, 3];
const draw = (path, color) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="${color}" d="${path}"/></svg>`)}`;
/** The Traveler's picture follows the twin the player has. */
const face = (c, entry) => (entry?.avatar === 10000007 ? "PlayerGirl" : PEOPLE[c.avatar]);
const folder = (c) => (c.key.startsWith("Traveler") ? "TravelerM" : c.key);

export const icons = {
  element: (el) => (ELEMENT_PATHS[el] ? [draw(ELEMENT_PATHS[el], COLORS[el])] : []),
  type: (weapon) => [`${GO}assets/icon_${weapon.toLowerCase()}.png`],
  mode: (id) => (MODES[id] ? [`${NANOKA}UI_AchievementIcon_${MODES[id]}.webp`] : []),
  enemy: (e) => { const f = FOES[e.id] && `UI_MonsterIcon_${FOES[e.id]}`; return f ? [`${NANOKA}${f}.webp`, `${YATTA}${f}.png`] : []; },
  character: (c, entry) => { const f = face(c, entry); return f ? [`${UI}UI_AvatarIcon_${f}.png`, f !== "PlayerGirl" && `${GO}gen/chars/${folder(c)}/UI_AvatarIcon_${f}.png`] : []; },
  portrait: (c, entry) => icons.character(c, entry),
  /** The full wish art. The Traveler has none. */
  splash: (c) => (PEOPLE[c.avatar] && c.avatar !== 10000005 ? [`${UI}UI_Gacha_AvatarImg_${PEOPLE[c.avatar]}.png`] : []),
  /** A slot by its number, 1 to 5. */
  slot: (n) => { const p = Object.values(SLOT_PATHS)[n - 1]; return p ? [draw(p, "#e8ebff")] : []; },
  /** A few sets have a circlet only. */
  set: (id) => [...icons.relic({ set: id, slot: 1 }), ...icons.relic({ set: id, slot: 5 })],
  relic: (r) => { const f = `UI_RelicIcon_${r.set}_${PIECE[r.slot]}.png`; return SETS[r.set] ? [UI + f, `${GO}gen/artifacts/${SETS[r.set].key}/${f}`] : []; },
  cone: (w) => { const f = WEAPON_FILES[w.id] && `UI_EquipIcon_${WEAPON_FILES[w.id]}.png`; return f ? [UI + f, `${GO}gen/weapons/${WEAPONS[w.id].key}/${f}`] : []; },
  stat: (name) => { const el = name.replace(/ DMG$/, ""), path = STAT_PATHS[name] || ELEMENT_PATHS[el]; return path ? [draw(path, COLORS[el] || "#e8ebff")] : []; },
};
