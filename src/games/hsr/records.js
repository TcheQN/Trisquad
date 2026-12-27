// Reads what hoyolab-capture.js copied from the HoYoLAB battle records page.
// The copied text holds results, teams, character stats and gear, never a cookie or token.

import { resolveCharacter } from "./enka.js";
import { gearFromHoyolab, levelsIncludeEidolons } from "./gear.js";

// HoYoLAB numbers the paths in this order, from 1.
const PATHS = [null, "Destruction", "Hunt", "Erudition", "Harmony", "Nihility", "Preservation", "Abundance", "Remembrance", "Elation"];
const SERVER = { prod_official_usa: "america", prod_official_eur: "europe", prod_official_asia: "asia", prod_official_cht: "tw" };
// The game's own numbers for each stat, the same in every language.
const PROP = { atk: 2, critRate: 5, critDmg: 6 };
const DMG_PROP = { Physical: 12, Fire: 14, Ice: 16, Lightning: 18, Wind: 20, Quantum: 22, Imaginary: 24 };
const MODES = {
  challenge: { id: "memory-of-chaos", max: 36 },
  challenge_story: { id: "pure-fiction", max: 12 },
  challenge_boss: { id: "apocalyptic-shadow", max: 12 },
};
const PEAK_MAX = 12; // three Knights and the King, three stars each

const stamp = (t) => (t ? Date.UTC(t.year, t.month - 1, t.day, t.hour || 0, t.minute || 0) : NaN);
const day = (ms) => new Date(ms).toISOString().slice(0, 10);
const windowOf = (g) => {
  const start = stamp(g?.begin_time), end = stamp(g?.end_time);
  // Ends are written as 04:00 or 03:59 on the morning after the last day.
  return Number.isNaN(start) || Number.isNaN(end) ? null : { start: day(start), end: day(end - 5 * 3600000), from: start, to: end };
};

const STAGE = {
  challenge: (n) => `floor-12-node-${n}`, challenge_story: (n) => `stage-4-node-${n}`, challenge_boss: (n) => `node-${n}`,
};
const team = (node) => (node?.avatars || []).map((a) => Number(a.id)).filter(Boolean);
const nodesOf = (floor, name) => Object.fromEntries(Object.entries(floor || {})
  .map(([k, node]) => [/^node_(\d)$/.exec(k)?.[1], team(node)]).filter(([n, t]) => n && t.length).map(([n, t]) => [name(n), t]));

/**
 * Endgame results for the live cycles: [{ id, window, stars, max, extra, done, teams }].
 * `teams` holds the avatar numbers used on each of the hardest stages: { stageId: [ids] }.
 * `serverNow` is the server's wall clock written as UTC milliseconds.
 */
export function readModes(records, serverNow) {
  const live = (g) => { const w = windowOf(g); return w && w.from <= serverNow && serverNow < w.to ? w : null; };
  const out = [];
  for (const [key, { id, max }] of Object.entries(MODES)) {
    const d = records?.[key];
    const window = d && (d.groups || []).map(live).find(Boolean);
    if (!window) continue;
    const stars = d.has_data ? Number(d.star_num) || 0 : 0;
    out.push({ id, window: { start: window.start, end: window.end }, stars, max, extra: Number(d.extra_star_num) || 0, done: stars >= max,
      teams: nodesOf((d.all_floor_detail || [])[0], STAGE[key]) });
  }
  const peak = (records?.challenge_peak?.challenge_peak_records || []).find((r) => live(r.group));
  if (peak) {
    const { start, end } = live(peak.group);
    const stars = (Number(peak.mob_stars) || 0) + (Number(peak.boss_stars) || 0);
    out.push({ id: "anomaly-arbitration", window: { start, end }, stars, max: PEAK_MAX, extra: 0, done: stars >= PEAK_MAX,
      teams: Object.fromEntries([...(peak.mob_records || []).slice(0, 3).map((r, i) => [`knight-${i + 1}`, team(r)]), ["king-in-check", team(peak.boss_record)]].filter(([, t]) => t.length)) });
  }
  return out;
}

const number = (v) => {
  const n = parseFloat(String(v ?? "").replace(",", "."));
  return Number.isFinite(n) ? n : null;
};

/** Planner stats from the page's stat list, which shows percentages as text. */
export function readStats(props, element) {
  const final = (type) => number((props || []).find((p) => p.property_type === type)?.final);
  const stats = { atk: final(PROP.atk), critRate: final(PROP.critRate), critDmg: final(PROP.critDmg), dmgBoost: final(DMG_PROP[element]) };
  for (const k of ["critRate", "critDmg", "dmgBoost"]) if (stats[k] !== null) stats[k] = Math.round(stats[k] * 10) / 1000;
  for (const k of Object.keys(stats)) if (stats[k] === null) delete stats[k];
  return Object.keys(stats).length ? stats : null;
}

/** One answer saved from the page by hand, in the shape the capture script writes. */
function fromRaw(body) {
  const d = body?.data;
  if (d?.avatar_list) return { avatars: d.avatar_list };
  if (d?.challenge_peak_records) return { server: d.role?.server, records: { challenge_peak: d } };
  if (!d?.groups) return null;
  const node = (d.all_floor_detail || [])[0]?.node_1;
  const key = d.groups.some((g) => g.upper_boss || g.tierce_boss) ? "challenge_boss" : node && "score" in node ? "challenge_story" : "challenge";
  return { records: { [key]: d } };
}

/** Reads the copied text, or one saved answer. Returns { server, modes, found, unmapped, bookmark }. */
export async function importRecords(text, characters, serverClockFor) {
  let data;
  // The first line alone covers an answer that was pasted twice.
  for (const part of [text, text.trim().split("\n")[0]]) {
    try { data = JSON.parse(part); break; } catch { /* handled below */ }
  }
  const raw = data?.kind !== "squad-planner-hoyolab";
  if (raw) data = fromRaw(data);
  if (!data) throw new Error("That isn't data from the HoYoLAB battle records page.");
  const server = SERVER[data.server] || null;
  const modes = readModes(data.records, serverClockFor(server));
  const found = [], unmapped = [], included = levelsIncludeEidolons(data.avatars);
  for (const a of data.avatars || []) {
    // A character newer than the planner's list is described by the page itself.
    const own = a.name && a.element && PATHS[a.base_type]
      ? { name: a.name, element: a.element[0].toUpperCase() + a.element.slice(1), path: PATHS[a.base_type] } : null;
    const known = resolveCharacter(a.id, own, characters);
    if (!known) { unmapped.push(a.id); continue; }
    const character = !known.avatar && Number(a.rarity) ? { ...known, rarity: Number(a.rarity) } : known;
    found.push({
      character, level: Number(a.level) || 80, eidolon: Number(a.rank) || 0,
      stats: readStats(a.properties, character.element), gear: gearFromHoyolab(a, included), avatar: a.id, icon: a.icon,
    });
  }
  // 0 for a saved answer, 1 for bookmarks from before they had a number.
  return { server, modes, found, unmapped, bookmark: raw ? 0 : Number(data.bookmark) || 1 };
}
