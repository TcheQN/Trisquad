// What the gacha planner keeps in this browser, and joining imported histories
// to it. The page and the Settings window share this one copy.
import { getUid } from "../uids.js";
import { splitSteady } from "./endgame.js";
import { GENSHIN } from "./genshin.js";
import { fetchStarDb, join, pack, summarize, unpack } from "./history.js";
import { HSR } from "./hsr.js";
import { ZZZ } from "./zzz.js";

export const DATA = { hsr: HSR, genshin: GENSHIN, zzz: ZZZ };
const KEY = "gacha-planner:v1";
export const store = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })();
export const save = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch { /* storage unavailable */ } };

export function saved(gameId) {
  const s = (store[gameId] ||= {});
  for (const k of ["wallet", "pity", "sure", "recurring", "oneOff", "left", "modes", "owned"]) s[k] ||= {};
  for (const k of ["plan", "custom"]) s[k] ||= [];
  splitSteady(s, DATA[gameId].income.modes, DATA[gameId].income.modesWere);
  return s;
}

export const names = (list) => new Intl.ListFormat("en").format(list);
export const sourcesOf = (h) => h?.sources || (h ? [h.source] : []);
export const poolLabel = (gameId, id) => DATA[gameId].pools[id]?.label || DATA[gameId].history.extra[id];

/** What the saved history becomes with a found profile added: { pools, kept, added, other, warn }. */
export function joined(gameId, p) {
  const h = saved(gameId).history, here = names(sourcesOf(h)), rolled = DATA[gameId].rolls;
  if (!h) return { pools: p.pools };
  if (!h.pulls) return { pools: p.pools, warn: `Your saved history is from an older version of the planner, so this replaces it. To keep older ${rolled}, cancel and import from ${here} again first.` };
  const all = join(unpack(h.pulls), p.pools);
  if ((h.uid && p.uid && h.uid !== p.uid) || all.other) return { pools: p.pools, other: true, warn: `This looks like a different account from the history you have from ${here}. Using it replaces that history.` };
  return { pools: all.pools, kept: true, added: all.added,
    warn: all.gaps.length ? `Some ${rolled} may be missing between the two histories in ${names(all.gaps.map((id) => poolLabel(gameId, id)))}, so check the pity and the guarantee there.` : "" };
}

/**
 * Whether the next top item of a banner type is guaranteed: { on, last, own }.
 * It's read from `last`, the newest top item in the history. `last` is null when the
 * history has none, and for a Fate Point, because the history doesn't show which weapon
 * was picked. `own` is true when the player corrected what the history says.
 */
export function guarantee(gameId, id, h = history(gameId)) {
  const x = h?.pools[id], set = saved(gameId).sure[id];
  const last = DATA[gameId].pools[id].resets ? null : x?.fives?.[x.fives.length - 1] || null;
  if (!last) return { on: !!set, last, own: false };
  return { on: set ?? x.sure, last, own: set !== undefined && set !== x.sure };
}

/**
 * Saves a found profile, with its pity. `next` is what joined() gave. A guarantee set
 * by hand stays until the history has a newer top item or belongs to another account.
 */
export function keep(gameId, source, p, next = joined(gameId, p)) {
  const s = saved(gameId), d = DATA[gameId], pools = summarize(next, d.history, d.pools);
  const before = history(gameId);
  for (const [id, rule] of Object.entries(d.pools)) {
    if (!pools[id]) continue;
    s.pity[id] = Math.min(pools[id].pity, rule.hard - 1);
    const old = guarantee(gameId, id, before).last?.time, now = pools[id].fives[pools[id].fives.length - 1]?.time;
    if (!rule.resets && ((s.history && !next.kept) || (now && now !== old))) delete s.sure[id];
  }
  s.history = { sources: [...new Set([...(next.kept ? sourcesOf(s.history) : []), source])], at: Date.now(),
    uid: p.uid || (next.kept && s.history.uid) || "", pulls: pack(next.pools) };
  save();
}

/** The saved history with its statistics: { sources, at, pools, pulls }, or null. */
export function history(gameId) {
  const h = saved(gameId).history, d = DATA[gameId];
  if (!h) return null;
  const pulls = h.pulls && unpack(h.pulls);
  return { sources: sourcesOf(h), at: h.at, pulls, pools: pulls ? summarize({ pools: pulls }, d.history, d.pools) : h.pools };
}

/**
 * Imports the saved UID's history from StarDB. Never throws.
 * Returns { status, message, total, added }. `status` is "done", "no-uid",
 * "failed" or "other-account", which changes nothing unless `replace` is set.
 */
export async function importStarDb(gameId, { replace = false } = {}) {
  const d = DATA[gameId], uid = getUid(gameId), none = { total: 0, added: 0 };
  if (!uid) return { status: "no-uid", message: "Save your UID first.", ...none };
  try {
    const found = await fetchStarDb(uid, d.history), p = found.profiles[0];
    const total = Object.values(p.pools).reduce((n, x) => n + x.length, 0), count = (n) => `${n.toLocaleString("en-US")} ${n === 1 ? d.roll : d.rolls}`;
    if (!total) return { status: "failed", message: `StarDB has no ${d.rolls} for this UID.`, ...none };
    const had = !!saved(gameId).history, next = joined(gameId, p);
    if (next.other && !replace) return { status: "other-account", message: "The history saved here looks like a different account's. Importing replaces it.", total, added: 0 };
    keep(gameId, found.source, p, next);
    globalThis.dispatchEvent?.(new Event("gacha-history"));
    const added = next.kept ? next.added : total;
    return { status: "done", total, added, message: `${!had || !next.kept ? `Imported ${count(total)} from StarDB.` : added ? `Added ${count(added)} from StarDB.` : `Nothing new on StarDB. You already have its ${count(total)}.`}${next.kept && next.warn ? ` ${next.warn}` : ""}` };
  } catch (err) { return { status: "failed", message: err.message || "The import failed.", ...none }; }
}
