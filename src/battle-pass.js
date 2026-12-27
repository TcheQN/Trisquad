// Which weapon to pick from the paid battle pass, ranked by what each adds for the
// player's own characters. No page code here. A game takes part with
//   battlePass: { name, plural, checked, level, sources, weapons: [ids],
//     rankName(n), basis, assumes, free, measure }
// or { name, reason } when there's no estimate. measure({ id, weapons, bag, roster, pause })
// answers for one character: null when no weapon on the pass fits them, { reason }, or
//   { equipped: { name, rank } or null, rough, squad,
//     rows: [{ id, name, rank, gain, own }], free: { name, rank, gain } or null }
// gain: a share over the best they can wear now, counting pass weapons in the bag.
// squad: gain is the squad's damage, and own the character's. rank: the refinement
// after the pick. rough: stand-in artifacts were used. free: the best weapon that
// needs no payment and no pulls, against the same. It may be left out when no row
// gains anything.

/** Below this share, a weapon counts as adding nothing. */
export const NOTHING = 0.005;
/** What a pick adds beyond the best the player could wear without paying. */
const beyond = (gain, free) => (1 + gain) / (1 + Math.max(0, free?.gain || 0)) - 1;
/** What a gain counts for when the character isn't in a squad or an endgame record. */
const UNUSED = 0.5;
/** Characters below this level only count when the player uses them. */
export const BUILT = 60;

/** The characters in this game's squads and endgame records, from the saved data. */
export function usedIn(saved, gameId) {
  const at = `${gameId}:`, ours = (all) => Object.entries(all || {}).filter(([k]) => k.startsWith(at)).map(([, v]) => v);
  return new Set([...ours(saved?.squads), ...ours(saved?.last).flatMap((teams) => Object.values(teams || {}))].flat().filter(Boolean));
}

/**
 * Ranks the pass. Returns { ranked, none, used, measured, skipped }:
 *   ranked: [{ id, name, best, by: [{ character, used, rank, gain, extra, own, squad, rough, over, free }] }], best pick first.
 *   `extra` is the gain left after the best free weapon, and decides the order.
 *   none: weapons that add nothing for anyone beyond that. skipped: characters that couldn't be measured.
 */
export async function rankPass({ pass, characters, gameId, saved, pause = async () => {}, progress = () => {} }) {
  const at = `${gameId}:`, part = (all) => Object.fromEntries(Object.entries(all || {}).filter(([k]) => k.startsWith(at)).map(([k, v]) => [k.slice(at.length), v]));
  const roster = part(saved?.roster), bag = part(saved?.bag), used = usedIn(saved, gameId), weapons = new Map(), skipped = [];
  const mine = characters.filter((c) => roster[c.id] && (used.has(c.id) || (Number(roster[c.id].level) || 0) >= BUILT));
  let measured = 0;
  for (const [i, c] of mine.entries()) {
    progress(i, mine.length);
    const x = await pass.measure({ id: c.id, weapons: pass.weapons, bag, roster, pause });
    if (!x) continue;
    if (x.reason) { skipped.push(c.name); continue; }
    measured++;
    for (const r of x.rows) {
      if (!weapons.has(r.id)) weapons.set(r.id, { id: r.id, name: r.name, by: [] });
      weapons.get(r.id).by.push({ character: c, used: used.has(c.id), rank: r.rank, gain: r.gain, extra: beyond(r.gain, x.free), own: r.own, squad: x.squad, rough: x.rough, over: x.equipped, free: x.free });
    }
  }
  const worth = (b) => b.extra * (b.used ? 1 : UNUSED), all = [...weapons.values()];
  for (const w of all) {
    w.by = w.by.filter((b) => b.extra >= NOTHING).sort((a, b) => worth(b) - worth(a));
    w.best = w.by.length ? worth(w.by[0]) : 0;
  }
  return { ranked: all.filter((w) => w.best).sort((a, b) => b.best - a.best), none: all.filter((w) => !w.best).map((w) => w.name), used: mine.some((c) => used.has(c.id)), measured, skipped };
}
