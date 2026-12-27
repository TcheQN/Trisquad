// How many copies of a banner's character or weapon the player already has.
// No page code here. Counts are copies, so 1 is C0 (or E0, M0, R1) and 0 is none.

const plain = (s) => String(s || "").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
const same = (item, id, name) => (!!item.pic && String(id) === item.pic) || plain(name) === plain(item.name);

/**
 * Copies in a pull history, or null without one. `h` is what history() in
 * saved.js gives. Free copies and pulls older than the history are missing from it.
 */
export function inHistory(h, item) {
  if (!h) return null;
  return Object.values(h.pools).reduce((n, x) => n + x.fives.filter((f) => same(item, f.id, f.name)).length, 0);
}

/**
 * Copies the squad planner's imported characters show, or null when nothing is
 * imported. `roster` is the squad planner's, keyed "game:id", and `characters` is
 * the game's list. A weapon is only seen there while a character wears it.
 */
export function inRoster(roster, gameId, characters = [], item, isCharacter) {
  const mine = Object.entries(roster || {}).filter(([k, r]) => k.startsWith(`${gameId}:`) && Number.isInteger(r?.eidolon));
  if (!mine.length) return null;
  let best = 0;
  for (const [key, r] of mine) {
    if (!isCharacter) {
      const w = r.gear?.cone || r.gear?.weapon;
      if (w && same(item, w.id, w.name)) best = Math.max(best, Number(w.rank) || 1);
      continue;
    }
    const id = key.slice(gameId.length + 1), c = characters.find((x) => x.id === id);
    if (same(item, r.avatar || c?.avatar || id.replace(/^av/, ""), c?.name)) best = Math.max(best, r.eidolon + 1);
  }
  return best;
}

/**
 * The count to use: { n, from }. `from` is "roster", "history", "you", or null when
 * nothing was found. Both sources can only miss copies, so the higher one counts.
 * `own` is the player's correction, { n, history, roster } with what the sources
 * said then. Copies that show up in a source later still count.
 */
export function owned({ history, roster, own, max }) {
  const cap = (n) => Math.max(0, Math.min(max, n));
  if (own) {
    let n = own.n;
    if (history !== null) n = own.history === null ? Math.max(n, history) : n + Math.max(0, history - own.history);
    if (roster !== null && roster > (own.roster ?? 0)) n = Math.max(n, roster);
    return { n: cap(n), from: "you" };
  }
  const n = Math.max(history ?? 0, roster ?? 0);
  return { n: cap(n), from: !n ? null : (roster ?? 0) >= (history ?? 0) ? "roster" : "history" };
}
