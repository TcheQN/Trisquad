// Writes src/recommended-data.js: the sets and stats to look for on each character, for the thumbs up in the inventory.
// Star Rail and Zenless recommend gear in the game itself, and nanoka.cc lists that. Genshin doesn't for most
// characters. Its stats come from miao-plugin's build weights (MIT), and its sets from the list below.
// Run it after a new version, and add the new Genshin characters below:
//   node tools/update-recommended.mjs
import { writeFile } from "node:fs/promises";
import { GAMES } from "../src/games/index.js";
import { SETS as ARTIFACTS } from "../src/games/genshin/gear-names.js";

const NANOKA = "https://static.nanoka.cc/", MIAO = "https://raw.githubusercontent.com/yoimiya-kokomi/miao-plugin/master/resources/meta-gs/";
/** One set each from genshin-builds.com/en/builds for version 7.3, read on December 29, 2026. That list was cut off after Ningguang, so the last line is from Paimon.moe's builds. */
const GENSHIN = {
  "Epochal Advent": "Anastasya", "Heart of the Furnace": "Danica, Odette", "Gilded Dreams": "Mitya, Alhaitham, Rosaria", "Scarlet Proof": "Vesna", "Celestial Gift": "Nicole",
  "A Day Carved From Rising Winds": "Valeriy, Lohen, Varka, Durin, Klee", "Tenacity of the Millelith": "Vodyanitsa, Dehya, Layla, Sangonomiya Kokomi, Nilou", "Vourukasha's Glow": "Nilou",
  "Disenchantment in Deep Shadow": "Traveler (Cryo), Sandrone", "Noblesse Oblige": "Alyosha, Dahlia, Chevreuse, Charlotte, Mika, Faruzan, Dori, Shenhe, Traveler (Electro), Diona, Amber, Bennett, Chongyun",
  "Viridescent Venerer": "Prune, Jahoda, Yumemizuki Mizuki, Lan Yan, Xianyun, Lynette, Shikanoin Heizou, Sayu, Kaedehara Kazuha, Jean", "Aubade of Morningstar and Moon": "Linnea, Ineffa",
  "Silken Moon's Serenade": "Illuga, Columbina, Aino, Lauma", "Night of the Sky's Unveiling": "Zibai, Nefer, Flins", "Finale of the Deep Galleries": "Skirk", "Golden Troupe": "Escoffier, Chiori, Furina, Yae Miko, Fischl",
  "Obsidian Codex": "Ifa, Mavuika, Chasca, Kinich, Mualani", "Scroll of the Hero of Cinder City": "Iansan, Traveler (Pyro), Citlali, Ororon, Xilonen, Kachina, Candace", "Long Night's Oath": "Varesa",
  "Unfinished Reverie": "Emilie", "Ocean-Hued Clam": "Sigewinne, Barbara", "Fragment of Harmonic Whimsy": "Clorinde, Arlecchino", "Wanderer's Troupe": "Sethos, Tighnari, Ganyu", "Crimson Witch of Flames": "Gaming, Yanfei, Hu Tao, Diluc",
  "Nighttime Whispers in the Echoing Woods": "Navia, Ningguang", "Marechaussee Hunter": "Wriothesley, Neuvillette, Lyney, Xiao", "Pale Flame": "Freminet, Eula, Xinyan", Instructor: "Traveler (Hydro), Kirara",
  "Deepwood Memories": "Baizhu, Kaveh, Yaoyao, Nahida, Collei, Traveler (Dendro)", "Desert Pavilion Chronicle": "Wanderer", "Thundering Fury": "Cyno, Keqing, Lisa", "Flower of Paradise Lost": "Kuki Shinobu, Thoma",
  "Emblem of Severed Fate": "Yelan, Kujou Sara, Raiden Shogun, Beidou, Mona", "Heart of Depth": "Kamisato Ayato", "Husk of Opulent Dreams": "Yun Jin, Arataki Itto, Albedo", "The Exile": "Gorou",
  "Blizzard Strayer": "Aloy, Kamisato Ayaka, Kaeya", "Shimenawa's Reminiscence": "Yoimiya", "Archaic Petra": "Zhongli", "Nymph's Dream": "Tartaglia",
};
const OLDER = { "Husk of Opulent Dreams": "Noelle", "Tenacity of the Millelith": "Qiqi", "Pale Flame": "Razor", "Viridescent Venerer": "Sucrose, Venti, Traveler (Anemo)", "Emblem of Severed Fate": "Xiangling, Xingqiu" };

const EL = { Physical: "Physical", Fire: "Fire", Ice: "Ice", Thunder: "Lightning", Wind: "Wind", Quantum: "Quantum", Imaginary: "Imaginary" };
const HSR = {
  HPAddedRatio: "HP%", AttackAddedRatio: "ATK%", DefenceAddedRatio: "DEF%", HPDelta: "HP", AttackDelta: "ATK", DefenceDelta: "DEF", SpeedDelta: "SPD", CriticalChanceBase: "CRIT Rate", CriticalDamageBase: "CRIT DMG",
  StatusProbabilityBase: "Effect Hit Rate", StatusResistanceBase: "Effect RES", BreakDamageAddedRatioBase: "Break Effect", HealRatioBase: "Healing Boost", SPRatioBase: "Energy Regen",
  ...Object.fromEntries(Object.entries(EL).map(([k, v]) => [`${k}AddedRatio`, `${v} DMG`])),
};
const ZZZ = {
  11102: "HP%", 11103: "HP", 12102: "ATK%", 12103: "ATK", 12202: "Impact", 13102: "DEF%", 13103: "DEF", 20103: "CRIT Rate", 21103: "CRIT DMG", 23103: "PEN Ratio", 23203: "PEN", 30502: "Energy Regen", 31203: "Anomaly Proficiency",
  31402: "Anomaly Mastery", 31503: "Physical DMG", 31603: "Fire DMG", 31703: "Ice DMG", 31803: "Electric DMG", 31903: "Ether DMG", 32303: "Wind DMG",
};
/** Main stats that Drive Discs 4 to 6 can have. The game's data lists them in this order without saying so, and this checks it. */
const both = ["HP%", "ATK%", "DEF%"], DISC = { 4: [...both, "CRIT Rate", "CRIT DMG", "Anomaly Proficiency"], 5: [...both, "PEN Ratio", ...Object.values(ZZZ).filter((s) => / DMG$/.test(s) && s !== "CRIT DMG")], 6: [...both, "Anomaly Mastery", "Energy Regen", "Impact"] };

const get = async (url, as = "json") => { const r = await fetch(url); if (r.status === 404) return null; if (!r.ok) throw new Error(`${url} answered ${r.status}`); return r[as](); };
const name = (table) => (k) => { if (!table[k]) throw new Error(`Unknown stat ${k}. Add it to this script.`); return table[k]; };
const one = (list) => [...new Set(list)];
const versions = await get(`${NANOKA}manifest.json`);

/** Runs `read` for every character of a game, from the live version or, for a newer one, the latest. */
async function everyone(id, read) {
  const out = {};
  await Promise.all(GAMES[id].characters.map(async (c) => {
    for (const v of one([versions[id].live, versions[id].latest])) {
      const found = read(await get(`${NANOKA}${id}/${v}/en/character/${c.avatar}.json`), c);
      if (found) { out[c.id] = found; return; }
    }
    console.log(`Nothing for ${c.name}`);
  }));
  return out;
}
const hsr = await everyone("hsr", (d) => {
  const r = d?.relics, n = name(HSR);
  return r?.set4_id_list?.length ? { sets: [...r.set4_id_list, ...r.set2_id_list], mains: Object.fromEntries([3, 4, 5, 6].map((s) => [s, r[`property_list${s}`].map(n)])), subs: one(r.sub_affix_property_list.map(n)) } : null;
});
const zzz = await everyone("zzz", (d, c) => {
  const r = d?.fairy_recommend, n = name(ZZZ);
  if (!r?.slot4) return null;
  const mains = Object.fromEntries((r.alt_build || []).slice(0, 3).map((b, i) => [i + 4, b.part_sub_list.map(n)]));
  for (const [s, list] of Object.entries(mains)) for (const x of list) if (!DISC[s].includes(x)) throw new Error(`${c.name}: disc ${s} can't have ${x}`);
  return { sets: one([r.slot4, r.slot2, r.slot_sub, ...(r.alt_build || []).flatMap((b) => b.suit_list)].filter(Boolean)), mains, subs: one(r.part_sub_list.map(n)) };
});

// miao-plugin's files are only read as text: "name: { hp: 100, atk: 0, … }", by Chinese name.
const text = await get(`${MIAO}artifact/artis-mark.js`, "text"), numbers = new Map(Object.values(await get(`${MIAO}character/data.json`)).map((c) => [c.name, c.id])), weights = new Map();
for (const [, who, list] of text.matchAll(/^\s*([^\s:/*]+):\s*\{([^}]*)\}/gm)) if (numbers.has(who)) weights.set(numbers.get(who), Object.fromEntries([...list.matchAll(/(\w+):\s*(\d+)/g)].map(([, k, v]) => [k, Number(v)])));
const setId = (n) => { const id = Object.keys(ARTIFACTS).find((k) => ARTIFACTS[k].name.toLowerCase() === n.toLowerCase()); if (!id) throw new Error(`Unknown artifact set ${n}`); return Number(id); }, people = GAMES.genshin.characters, genshin = {};
for (const c of people) {
  const sets = [GENSHIN, OLDER].flatMap((t) => Object.entries(t).filter(([, who]) => who.split(", ").includes(c.name)).map(([s]) => setId(s))), w = weights.get(c.avatar);
  if (!w || !sets.length) console.log(`${c.name}:${w ? "" : " no stats"}${sets.length ? "" : " no set"}`);
  const NAME = { hp: "HP%", atk: "ATK%", def: "DEF%", mastery: "Elemental Mastery", recharge: "Energy Recharge", cpct: "CRIT Rate", cdmg: "CRIT DMG", dmg: `${c.element} DMG`, phy: "Physical DMG", heal: "Healing Bonus" };
  // A main stat needs nearly the slot's highest weight. Sands get more room, as Energy Recharge depends on the squad. A CRIT circlet beats an ATK one. A substat needs at least half.
  const pick = (keys, share) => { const top = Math.max(...keys.map((k) => w[k] || 0)); return top ? keys.filter((k) => w[k] >= top * share).map((k) => NAME[k]) : []; }, base = ["hp", "atk", "def", "mastery"];
  if (w || sets.length) genshin[c.id] = { sets, mains: w ? { 3: pick([...base, "recharge"], 0.75), 4: pick([...base, "dmg", "phy"], 0.95), 5: pick(w.cpct >= 95 ? ["cpct", "cdmg"] : [...base, "cpct", "cdmg", "heal"], 0.95) } : {}, subs: w ? [...base, "recharge", "cpct", "cdmg"].filter((k) => w[k] >= 50).map((k) => NAME[k]) : [] };
}
for (const who of [GENSHIN, OLDER].flatMap((t) => Object.values(t).flatMap((x) => x.split(", ")))) if (!people.some((c) => c.name === who)) throw new Error(`Unknown character ${who}`);

const rows = (o) => Object.keys(o).sort().map((k) => `    ${JSON.stringify(k)}: ${JSON.stringify(o[k])},`).join("\n");
await writeFile(new URL("../src/recommended-data.js", import.meta.url), `// Generated by tools/update-recommended.mjs. Don't edit by hand.
// { game: { character: { sets: [numbers], mains: { slot: [stats] }, subs: [stats] } } }
export const RECOMMENDED = {\n${Object.entries({ hsr, zzz, genshin }).map(([id, o]) => `  ${id}: {\n${rows(o)}\n  },`).join("\n")}\n};\n`);
console.log(`${Object.keys(hsr).length} Star Rail, ${Object.keys(zzz).length} Zenless and ${Object.keys(genshin).length} Genshin characters`);
