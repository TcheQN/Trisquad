// Reads pull histories from StarDB, Paimon.moe and shared file formats (UIGF,
// SRGF), and works out pity, guarantees and statistics. No page code here.
//
// Every reader returns { source, profiles: [{ name, uid, pools, unknown }] }, where
// pools is { poolId: [{ id, name, five, time, pity? }] }, oldest first.
// `cfg` is the `history` part of a game's data file.
import { SERVERS, serverOfUid } from "../endgame.js";

const HOUR = 3600000;
export const isUid = (uid) => /^\d{9,10}$/.test(uid);

export function clock(text, hours) {
  const ms = Date.parse(`${String(text).trim().replace(" ", "T")}Z`);
  return Number.isFinite(ms) ? ms - hours * HOUR : null;
}
/** Record ids are too long for JavaScript numbers. Longer means later. */
const byId = (a, b) => a.key.length - b.key.length || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0);

/** A public history from StarDB's own address. */
export function readStarDb(json, cfg, uid = "") {
  const pools = {};
  for (const [from, to] of Object.entries(cfg.stardb.pools)) {
    if (!Array.isArray(json?.[from])) continue;
    pools[to] = json[from].map((p) => ({ id: String(p.item_id), name: String(p.name), five: p.rarity === (cfg.stardb.top || 5), time: Date.parse(p.timestamp) }));
  }
  if (!Object.keys(pools).length) throw new Error("StarDB sent something the planner can't read.");
  return { source: "StarDB", profiles: [{ name: "", uid, pools, unknown: 0 }] };
}

/** Asks StarDB for a public history. The UID is the only thing sent. */
export async function fetchStarDb(uid, cfg) {
  if (!isUid(uid)) throw new Error("A UID has 9 or 10 digits.");
  let res;
  try { res = await fetch(`https://stardb.gg/api/${cfg.stardb.path}/${uid}?lang=en`, { credentials: "omit", referrerPolicy: "no-referrer" }); }
  catch { throw new Error("Could not reach StarDB. Check your connection and try again."); }
  if (res.status === 403) throw new Error("This history is private on StarDB. Set it to public there, or import a file instead.");
  if (!res.ok) throw new Error(`StarDB answered with an error (${res.status}). Try again later.`);
  let json;
  try { json = await res.json(); } catch { throw new Error("StarDB sent something the planner can't read."); }
  return readStarDb(json, cfg, uid);
}

function readPaimon(json, cfg) {
  const { names, others, pools: keys } = cfg.paimon;
  const accounts = [...new Set(Object.keys(json).map((k) => /^(.*)wish-counter-/.exec(k)?.[1]).filter((x) => x !== undefined))];
  const profiles = accounts.map((prefix) => {
    const uid = String(json[`${prefix}wish-uid`] || ""), hours = SERVERS[serverOfUid(uid)]?.offset ?? cfg.paimon.hours[json[`${prefix}server`]] ?? 8;
    const pools = {};
    let unknown = 0;
    for (const [from, to] of Object.entries(keys)) {
      const saved = json[`${prefix}wish-counter-${from}`];
      if (!Array.isArray(saved?.pulls)) continue;
      pools[to] = saved.pulls.map((p) => {
        const known = Object.hasOwn(names, p.id) || others.has(p.id) || /^unknown_/.test(p.id);
        // Only a 5-star can have a pity above 10, so newer ones are still found.
        const five = Object.hasOwn(names, p.id) || (!known && p.pity > 10);
        if (!known && !five) unknown++;
        return { id: String(p.id), name: names[p.id] || String(p.id).replace(/_/g, " "), five, time: clock(p.time, hours), pity: five ? p.pity : undefined };
      });
    }
    return { name: prefix.replace(/-$/, "") || "Main", uid, pools, unknown };
  }).filter((p) => Object.values(p.pools).some((x) => x.length));
  if (!profiles.length) throw new Error("This Paimon.moe file has no wishes in it.");
  return { source: "Paimon.moe", profiles };
}

function readShared(sets, cfg, source) {
  const profiles = sets.map((set) => {
    const pools = {};
    let unknown = 0;
    for (const p of set.list) {
      const to = cfg.shared.pools[p.uigf_gacha_type || p.gacha_type];
      if (!to) continue;
      const stars = Number(p.rank_type) || cfg.shared.stars(String(p.item_id || ""), p.name);
      if (!stars) unknown++;
      (pools[to] ||= []).push({ key: String(p.id || ""), id: String(p.item_id || ""), name: String(p.name || cfg.shared.nameOf?.(String(p.item_id)) || `Item ${p.item_id}`), five: stars === (cfg.shared.top || 5), time: clock(p.time, Number(set.timezone ?? 8)) });
    }
    for (const list of Object.values(pools)) if (list.every((p) => p.key)) list.sort(byId); else list.sort((a, b) => a.time - b.time);
    return { name: `UID ${set.uid}`, uid: String(set.uid || ""), pools, unknown };
  }).filter((p) => Object.values(p.pools).some((x) => x.length));
  if (!profiles.length) throw new Error("This file has no pulls for this game.");
  return { source, profiles };
}

/** Reads a file's text. Throws a message fit to show when it can't. */
export function readFile(text, cfg) {
  let json;
  try { json = JSON.parse(text); } catch { throw new Error("This isn't a JSON file the planner can read."); }
  if (!json || typeof json !== "object") throw new Error("This isn't a pull history file.");
  if (Object.keys(json).some((k) => k.includes("wish-counter-"))) {
    if (!cfg.paimon) throw new Error("This is a Paimon.moe file, which holds Genshin wishes. Pick Genshin Impact at the top first.");
    return readPaimon(json, cfg);
  }
  const { info } = json;
  // UIGF 4 keeps each game under its own name.
  if (["hk4e", "hkrpg", "nap"].some((k) => Array.isArray(json[k]))) {
    return readShared((json[cfg.shared.game] || []).filter((s) => Array.isArray(s?.list)), cfg, "UIGF file");
  }
  const old = info?.srgf_version ? "hkrpg" : info?.uigf_version ? "hk4e" : null;
  if (old && Array.isArray(json.list)) {
    if (old !== cfg.shared.game) throw new Error("This file is for a different game. Pick that game at the top first.");
    return readShared([{ uid: info.uid, timezone: info.region_time_zone, list: json.list }], cfg, old === "hkrpg" ? "SRGF file" : "UIGF file");
  }
  throw new Error("This file isn't a format the planner knows. It reads Paimon.moe exports, UIGF and SRGF.");
}

/**
 * Pity and statistics for one pool.
 * `standard` lists items that can win a lost 50/50: [{ id, slug, featured }].
 * `featured` holds the dates when such an item was itself on the banner.
 * Returns { total, pity, sure, last, fives: [{ id, name, time, pity, result, off }] },
 * where result is "won", "lost", "guaranteed" or null when that isn't known.
 * `off` marks a pity above `hard`. The game can't produce one, so the source
 * is missing pulls there, or holds some twice.
 */
export function analyze(pulls, standard = null, hard = 90) {
  let pity = 0, sure = false;
  const fives = [];
  for (const p of pulls) {
    pity++;
    if (!p.five) continue;
    // Paimon.moe keeps the real pity of 5-stars whose earlier pulls are gone.
    const real = Math.max(pity, p.pity || 0), off = real > hard;
    let result = null;
    if (standard) {
      const s = standard.find((x) => x.id === p.id || x.slug === p.id);
      const lost = !!s && !(s.featured || []).some(([from, to]) => p.time >= Date.parse(from) && p.time < Date.parse(to));
      result = lost ? "lost" : off ? null : sure ? "guaranteed" : "won";
      sure = lost;
    }
    fives.push({ id: p.id, name: p.name, time: p.time, pity: real, result, ...(off ? { off } : {}) });
    pity = 0;
  }
  return { total: pulls.length, pity, sure, last: pulls.length ? pulls[pulls.length - 1].time : null, fives };
}

/** Analyzes every pool of a profile. `rules` are the game's pools, for their hard pity. */
export function summarize(profile, cfg, rules = {}) {
  const out = {};
  for (const [id, pulls] of Object.entries(profile.pools)) if (pulls.length) out[id] = analyze(pulls, cfg.noContest?.includes(id) ? null : cfg.standard, rules[id]?.hard);
  return out;
}

/* ---------- keeping and joining histories ---------- */

/** Pulls in a compact form for storage: [time, count] for a run without a top item, [time, 0, id, name, pity?] for a top item. */
export function pack(pools) {
  return Object.fromEntries(Object.entries(pools).map(([id, pulls]) => {
    const out = [];
    for (const p of pulls) {
      const last = out[out.length - 1];
      if (p.five) out.push([p.time, 0, p.id, p.name, ...(p.pity ? [p.pity] : [])]);
      else if (last?.[1] && last[0] === p.time) last[1]++;
      else out.push([p.time, 1]);
    }
    return [id, out];
  }));
}
export function unpack(packed) {
  return Object.fromEntries(Object.entries(packed).map(([to, runs]) => [to, runs.flatMap(([time, n, id, name, pity]) =>
    (n ? Array.from({ length: n }, () => ({ id: "", name: "", five: false, time })) : [{ id, name, five: true, time, pity }]))]));
}
/**
 * Joins two histories of one account. In each pool the one that starts earlier
 * is kept whole, and only pulls later than its last one are added. That is safe
 * because a ten-pull has one time and is always recorded whole.
 * Returns { pools, added, gaps, other }: `added` counts pulls that `before` didn't
 * have, `gaps` lists pools where pulls may be missing between the two, and
 * `other` is true when they look like different accounts.
 */
export function join(before, after) {
  const pools = {}, gaps = [];
  let added = 0, same = 0, differ = 0;
  for (const id of new Set([...Object.keys(before), ...Object.keys(after)])) {
    const a = before[id] || [], b = after[id] || [];
    if (!a.length || !b.length) { pools[id] = a.length ? a : b; added += a.length ? 0 : b.length; continue; }
    const [old, late] = a[0].time <= b[0].time ? [a, b] : [b, a], end = old[old.length - 1].time;
    const more = late.filter((p) => p.time > end);
    pools[id] = [...old, ...more];
    added += Math.max(0, pools[id].length - a.length);
    if (late[0].time > end) gaps.push(id);
    // Both hold this stretch, so its top items have to agree.
    const stop = Math.min(end, late[late.length - 1].time);
    const times = (list) => new Set(list.filter((p) => p.five && p.time >= late[0].time && p.time <= stop).map((p) => p.time));
    const x = times(old), y = times(late);
    for (const t of x) if (y.has(t)) same++; else differ++;
    for (const t of y) if (!x.has(t)) differ++;
  }
  return { pools, added, gaps, other: !same && differ > 1 };
}
