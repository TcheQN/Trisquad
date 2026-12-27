// The estimated damage one more copy adds. No page code here.
// Star Rail's come from the squad planner's damage engine, through the game's own
// `copyGains`. Genshin's are community estimates. Without either there is no number.
import { CONSTELLATIONS, constellationGain } from "../games/genshin/constellations.js";

// A share is a number, or [low, high] when sources differ.
const ends = (x) => (Array.isArray(x) ? x : [x, x]);
const known = (x) => ends(x).every(Number.isFinite);
const shares = (own, team) => (known(own) || known(team) ? { ...(known(own) && { own }), ...(known(team) && { team }) } : null);
const none = (x) => Math.abs(x) < 0.0005;
const signed = (x) => none(x) ? "0%" : `${x < 0 ? "−" : "+"}${(Math.abs(x) * 100).toFixed(Math.abs(x) < 0.0995 ? 1 : 0).replace(/\.0$/, "")}%`;
const written = (x) => { const [low, high] = ends(x).map(signed); return low === high ? low : `${low} to ${high}`; };
/** True when a gain is nothing or a loss. */
export const noGain = ({ own, team }) => [own, team].filter((x) => x !== undefined).every((x) => ends(x)[1] < 0.0005);
/**
 * "about +12% own damage, +5% team damage over Jade Vista R5". Alone, `own` is just
 * "damage", because for a support it can be someone else's. The notes say whose.
 */
export const gainText = ({ own, team, over }) => [own, team].filter((x) => x !== undefined).every((x) => ends(x).every(none)) ? `about the same damage${over ? ` as ${over}` : ""}` : `about ${[own !== undefined && `${written(own)} ${team === undefined ? "" : "own "}damage`, team !== undefined && `${written(team)} team damage`].filter(Boolean).join(", ")}${over ? ` over ${over}` : ""}`;

/** The lowest and highest of several gains, for when it isn't known which one applies. */
function span(list) {
  const over = (k) => { const all = list.filter((x) => x[k] !== undefined).flatMap((x) => ends(x[k])); return all.length ? [Math.min(...all), Math.max(...all)] : undefined; };
  return shares(over("own"), over("team"));
}

function genshin(item, from, to) {
  const c = CONSTELLATIONS[item.pic];
  // When a source doesn't say if its numbers add up, only the first step is certain.
  if (!c || (c.kind !== "total" && to - from > 1)) return null;
  const x = constellationGain(item.pic, from, to), gain = x && shares(x.own, x.team);
  if (!gain) return null;
  return { ...gain, others: [], notes: [`A community estimate. ${c.basis}.`], sources: [c.source] };
}

/**
 * What going from `owned` copies to `goal` copies adds: { own, team, over, others, notes, sources },
 * { reason, sources } when the game says why it can't tell, or null. One copy is E0, C0 or S1.
 * `wearer` is the banner's character. A weapon's first copy is compared with what that
 * character has equipped, named in `over`. When that isn't known, the gain is the range
 * over the weapons in `others`, each { over, own, team }.
 */
export async function gainFor({ game, item, wearer, isCharacter, owned, goal, pause = () => new Promise((done) => setTimeout(done)) }) {
  if (!item.pic || (isCharacter && !owned)) return null;
  if (game.copyGains) {
    const x = await game.copyGains({ kind: isCharacter ? "character" : "weapon", id: item.pic, name: item.name, owned, wearer, pause });
    const row = x?.rows?.find((r) => r.copies === goal), gain = row && shares(row.change, row.teamChange);
    const more = { notes: [x?.basis, ...(x?.assumes || []), ...(row?.notes || [])].filter(Boolean), sources: (x?.sources || [x?.source]).filter(Boolean).map((s) => [s.name, s.url]) };
    if (gain) return { ...gain, ...(!owned && x.over && { over: x.over }), others: [], ...more };
    // Only the first copy is compared with other weapons.
    const others = owned || goal > 1 ? [] : (x?.others || []).map((o) => ({ over: o.over, ...shares(o.change, o.teamChange) })).filter((o) => known(o.own) || known(o.team));
    if (others.length) return { ...span(others), others, ...more };
    if (x?.reason) return { reason: x.reason, sources: more.sources };
  }
  return game.id === "genshin" && isCharacter ? genshin(item, owned - 1, goal - 1) : null;
}
