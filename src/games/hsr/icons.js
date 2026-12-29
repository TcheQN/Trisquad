// Star Rail artwork, loaded from two public repositories that republish the
// game's own icons. The first is updated sooner, the second is the fallback.
const A = "https://raw.githubusercontent.com/fribbels/hsr-optimizer/main/public/assets/";
const B = "https://raw.githubusercontent.com/Mar-7th/StarRailRes/master/";
// Enemy pictures. The first is updated only now and then, so the second covers new bosses.
const C = "https://raw.githubusercontent.com/umaichanuwu/StarRailTextures/main/assets/asbres/spriteoutput/monsterroundicon/";
const D = "https://static.nanoka.cc/assets/hsr/monstermiddleicon/";

const MODE = {
  "memory-of-chaos": "AbyssIcon01", "pure-fiction": "ChallengeStory",
  // Neither repository has the Arbitration icon, so it gets the crossed swords.
  "apocalyptic-shadow": "ChallengeBoss", "anomaly-arbitration": "StopFightingIcon",
};
// The first repository greys out these characters' original art and keeps the
// colored version under a "b1" name, for the version the game buffed later.
const BUFFED = new Set([1004, 1005, 1006, 1102, 1205, 1212, 1217, 1306, 1307, 1310]);
const art = (n) => (BUFFED.has(Number(n)) ? `${n}b1` : n);
const STAT = {
  HP: "MaxHP", ATK: "Attack", DEF: "Defence", SPD: "Speed", "CRIT Rate": "CriticalChance", "CRIT DMG": "CriticalDamage",
  "Break Effect": "BreakUp", "Energy Regen": "EnergyRecovery", "Effect Hit Rate": "StatusProbability", "Effect RES": "StatusResistance",
  "Healing Boost": "HealRatio", Elation: "Elation",
};
const SLOT = [null, "Head", "Hands", "Body", "Feet", "PlanarSphere", "LinkRope"];
const old = (el) => (el === "Lightning" ? "Thunder" : el);
/** Only pictures from HoYoverse's own hosts are used from imported data. */
export const safeIcon = (url) => (/^https:\/\/([\w-]+\.)*(hoyoverse|hoyolab)\.com\/[^\s"'|]+$/.test(url || "") ? url : null);

export const icons = {
  element: (el) => [`${A}icon/element/${el}.webp`, `${B}icon/element/${old(el)}.png`],
  type: (path) => [`${A}icon/path/${path}.webp`, `${B}icon/path/${path}.png`],
  mode: (id) => (MODE[id] ? [`${B}icon/sign/${MODE[id]}.png`] : []),
  enemy: (e) => {
    // Variants of an enemy share the picture of the number that ends in 0.
    const n = /^\d+$/.test(e.pic || "") ? e.pic : /^m(\d+)\d$/.exec(e.id || "")?.[1]?.concat("0");
    return n ? [`${C}Monster_${n}.png`, `${D}Monster_${n}.webp`] : [];
  },
  // `entry` is the roster entry. It knows which Trailblazer the player has.
  character: (c, entry) => {
    const n = entry?.avatar || c.avatar || /^av(\d+)$/.exec(c.id)?.[1];
    return [n && `${A}icon/avatar/${art(n)}.webp`, safeIcon(entry?.icon), n && `${B}icon/avatar/${n}.png`];
  },
  portrait: (c, entry) => {
    const n = entry?.avatar || c.avatar || /^av(\d+)$/.exec(c.id)?.[1];
    return [n && `${A}image/character_preview/${art(n)}.webp`, n && `${B}image/character_preview/${n}.png`, safeIcon(entry?.icon)];
  },
  /** The full splash art, with see-through edges. */
  splash: (c, entry) => {
    const n = entry?.avatar || c.avatar || /^av(\d+)$/.exec(c.id)?.[1];
    return n ? [`${A}image/character_portrait/${art(n)}.webp`, `${B}image/character_portrait/${n}.png`] : [];
  },
  /** A slot by its number, 1 to 6. */
  slot: (n) => (SLOT[n] ? [`${A}misc/part${SLOT[n]}.webp`] : []),
  /** Sets from 300 on are ornaments, which start at the sphere. */
  set: (id) => icons.relic({ set: id, slot: Number(id) >= 300 ? 5 : 1 }),
  relic: (r) => {
    const n = `${r.set}_${r.slot > 4 ? r.slot - 5 : r.slot - 1}`;
    return [`${A}icon/relic/${n}.webp`, safeIcon(r.icon), `${B}icon/relic/${n}.png`];
  },
  cone: (c) => [`${A}icon/light_cone/${c.id}.webp`, safeIcon(c.icon), `${B}icon/light_cone/${c.id}.png`],
  stat: (name) => {
    const el = / DMG$/.test(name) && !name.startsWith("CRIT") ? `${old(name.replace(/ DMG$/, ""))}AddedRatio` : null;
    const file = el || STAT[name];
    return file ? [`${A}icon/property/Icon${file}.webp`] : [];
  },
};
