// Roster import from Enka.Network (public character showcase).
// Enka does not send CORS headers, so the browser cannot call it directly.
// server.py forwards the request at /api/hsr/uid/<uid>.
// Names, elements, paths and base stats come from the public StarRailRes files.

import { gearFromEnka } from "./gear.js";

const API = "/api/hsr/uid/";
const STORE = "https://raw.githubusercontent.com/Mar-7th/StarRailRes/master/index_new/en/";

const ELEMENT = { Thunder: "Lightning" };
const PATH = {
  Knight: "Preservation", Rogue: "Hunt", Mage: "Erudition", Warlock: "Nihility", Warrior: "Destruction",
  Shaman: "Harmony", Priest: "Abundance", Memory: "Remembrance", Elation: "Elation",
};

async function getJson(url) {
  const res = await fetch(url);
  if (res.status === 400) throw new Error("That UID format is not valid.");
  if (res.status === 404) throw new Error(url.startsWith("/") && !(res.headers.get("content-type") || "").includes("json")
    ? "Import needs the planner's own server. Start it with start.bat, or with server.py." : "No player found for that UID.");
  if (res.status === 424) throw new Error("The game servers are in maintenance. Try again later.");
  if (res.status === 429) throw new Error("Rate limited. Wait a minute and try again.");
  if (!res.ok) throw new Error(`The import service returned status ${res.status}.`);
  return res.json();
}

const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, "");

/**
 * The planner's character for an avatar id, or a new one built from `info` when
 * the game added it after the planner's list. Only exact names match, so
 * "Silver Wolf LV.999" is not "Silver Wolf".
 */
export function resolveCharacter(avatarId, info, known) {
  // Each Trailblazer path has two numbers. The planner lists the odd one.
  const n = Number(avatarId), own = n > 8000 && n % 2 === 0 ? n - 1 : n;
  const listed = known.find((c) => c.avatar === own);
  if (listed) return listed;
  if (!info) return null;
  const element = ELEMENT[info.element] || info.element;
  const path = PATH[info.path] || (Object.values(PATH).includes(info.path) ? info.path : null);
  if (!path) return null;
  const name = info.name.includes("{") ? "Trailblazer" : info.name;
  return known.find((c) => norm(c.name) === norm(name) && c.element === element && c.path === path)
    || { id: `av${avatarId}`, name, element, path };
}

/**
 * Character-screen stats from base stats, light cone, relics and minor traces.
 * Light cone passives, relic set effects and eidolons are not included.
 */
export function computeStats(avatar, element, promotions, trees) {
  const level = avatar.level ?? 80;
  const base = promotions?.[avatar.avatarId]?.values?.[avatar.promotion ?? 0];
  if (!base) return null;
  const sum = {};
  const add = (type, value) => { sum[type] = (sum[type] || 0) + value; };
  for (const p of avatar.equipment?._flat?.props || []) add(p.type, p.value);
  for (const r of avatar.relicList || []) for (const p of r._flat?.props || []) add(p.type, p.value);
  for (const s of avatar.skillTreeList || []) {
    for (const p of trees?.[s.pointId]?.levels?.[s.level - 1]?.properties || []) add(p.type, p.value);
  }
  const at = (k) => base[k].base + base[k].step * (level - 1);
  const get = (...types) => types.reduce((t, k) => t + (sum[k] || 0), 0);
  const el = element === "Lightning" ? "Thunder" : element;
  const round = (v, d) => Math.round(v * d) / d;
  return {
    atk: Math.round((at("atk") + get("BaseAttack")) * (1 + get("AttackAddedRatio")) + get("AttackDelta")),
    critRate: round(at("crit_rate") + get("CriticalChance", "CriticalChanceBase"), 1000),
    critDmg: round(at("crit_dmg") + get("CriticalDamage", "CriticalDamageBase"), 1000),
    dmgBoost: round(get(`${el}AddedRatio`), 1000),
  };
}

export async function importRoster(uid, characters) {
  if (!/^\d{9,10}$/.test(String(uid).trim())) throw new Error("A UID is 9 or 10 digits.");
  const data = await getJson(API + String(uid).trim());
  // The support slot and the showcase can hold the same character.
  const list = [...new Map((data?.detailInfo?.avatarDetailList || []).map((a) => [a.avatarId, a])).values()];
  if (!list.length) throw new Error("This showcase has no characters. Add some in game, or enter them by hand.");
  const [names, promotions, trees] = await Promise.all([
    getJson(STORE + "characters.json"),
    getJson(STORE + "character_promotions.json").catch(() => null),
    getJson(STORE + "character_skill_trees.json").catch(() => null),
  ]);
  const found = [], unmapped = [];
  for (const a of list) {
    const character = resolveCharacter(a.avatarId, names[a.avatarId], characters);
    if (!character) { unmapped.push(a.avatarId); continue; }
    const stats = promotions && trees ? computeStats(a, character.element, promotions, trees) : null;
    found.push({ character, level: a.level ?? 80, eidolon: a.rank ?? 0, stats, gear: gearFromEnka(a), avatar: a.avatarId });
  }
  return { player: data.detailInfo?.nickname || "", found, unmapped };
}
