// What each constellation adds, for characters on current banners. Community
// estimates, read 2026-12-27. Add new banner characters here, with their source.
//
// `gains` maps a constellation to its damage compared with C0: 0.55 is +55%.
// `team` is the whole squad's damage and `own` the character's. A constellation
// that a source doesn't rate is left out, so never fill a gap by guessing.
// `kind` is "total" when each number includes the constellations below it, or
// "unclear" when the source doesn't say. Don't subtract "unclear" numbers.
export const CONSTELLATIONS = {
  10000149: { name: "Anastasya", kind: "unclear", source: ["HoYoLAB guide", "https://www.hoyolab.com/article/47801667"],
    basis: "Own damage as main damage dealer. Team damage when she's off-field with Sandrone, Yae Miko and Danica",
    gains: { 1: { own: 0.19, team: 0.11 }, 2: { own: 0.55, team: 0.31 }, 4: { own: 0.71, team: 0.40 }, 6: { own: 1.53, team: 0.70 } } },
  // Danica: Prydwen rates her, but its numbers are linked and not copied here.
  10000131: { name: "Nicole", kind: "unclear", source: ["HoYoLAB guide", "https://www.hoyolab.com/article/45097575"],
    basis: "Support for Varka. The guide doesn't say if each number includes the ones before it",
    gains: { 1: { team: 0.18 }, 2: { team: 0.32 }, 4: { team: 0.09 }, 6: { team: 0.46 } } },
  10000128: { name: "Varka", kind: "unclear", source: ["HoYoLAB guide", "https://www.hoyolab.com/article/43913207"],
    basis: "Main damage dealer. The guide doesn't give its squad or gear",
    gains: { 1: { own: 0.39 }, 2: { own: 0.87 }, 6: { own: 3.22 } } },
};

/**
 * What constellation `to` adds for someone who has `from`, or null when no source
 * gives both. `from` 0 is the plain character. Answers { own?, team? } as shares.
 */
export function constellationGain(avatar, from, to) {
  const c = CONSTELLATIONS[avatar], next = c?.gains[to], now = from ? c?.gains[from] : { own: 0, team: 0 };
  if (!next || !now || (from && c.kind !== "total")) return null;
  const out = {};
  for (const k of ["own", "team"]) if (next[k] !== undefined && now[k] !== undefined) out[k] = (1 + next[k]) / (1 + now[k]) - 1;
  return Object.keys(out).length ? out : null;
}

/** The player's Genshin characters from the squad planner's saved data: Map of avatar number to constellation. */
export function ownedCharacters(saved) {
  return new Map(Object.entries(saved?.roster || {}).filter(([k, v]) => k.startsWith("genshin:") && v.avatar).map(([, v]) => [Number(v.avatar), Number(v.eidolon) || 0]));
}
