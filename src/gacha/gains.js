// The estimated damage one more copy adds. No page code here.
// Star Rail's come from the squad planner's damage engine, through the game's own
// `copyGains`. Genshin's are community estimates. Without either there is no number.
import { CONSTELLATIONS, constellationGain } from "../games/genshin/constellations.js";

const shares = (own, team) => (Number.isFinite(own) || Number.isFinite(team) ? { own, team } : null);
const signed = (x) => `${x < 0 ? "−" : "+"}${(Math.abs(x) * 100).toFixed(Math.abs(x) < 0.0995 ? 1 : 0)}%`;
/** "about +12% own damage, +5% team damage" */
export const gainText = ({ own, team }) => `about ${[Number.isFinite(own) && `${signed(own)} own damage`, Number.isFinite(team) && `${signed(team)} team damage`].filter(Boolean).join(", ")}`;

function genshin(item, from, to) {
  const c = CONSTELLATIONS[item.pic];
  // When a source doesn't say if its numbers add up, only the first step is certain.
  if (!c || (c.kind !== "total" && to - from > 1)) return null;
  const x = constellationGain(item.pic, from, to), gain = x && shares(x.own, x.team);
  if (!gain) return null;
  const y = c.also?.gains[to], z = from ? c.also?.gains[from] : {};
  const ratio = (k) => (y?.[k] !== undefined && (!from || z?.[k] !== undefined) ? (1 + y[k]) / (1 + (z[k] || 0)) - 1 : undefined);
  const other = c.also && shares(ratio("own"), ratio("team"));
  return { ...gain, notes: [`A community estimate. ${c.basis}.`, ...(other ? [`${c.also.source[0]} says ${gainText(other)}. ${c.also.basis}.`] : [])],
    sources: [c.source, ...(other ? [c.also.source] : [])] };
}

/**
 * What going from `owned` copies to `goal` copies adds, as { own, team, notes, sources },
 * { reason } when the engine says why it can't tell, or null. One copy is E0, C0 or S1.
 */
export async function gainFor({ game, item, isCharacter, owned, goal, pause = () => new Promise((done) => setTimeout(done)) }) {
  if (!item.pic || !owned) return null;
  if (game.copyGains) {
    const x = await game.copyGains({ kind: isCharacter ? "character" : "weapon", id: item.pic, name: item.name, owned, pause });
    const row = x?.rows?.find((r) => r.copies === goal), gain = row && shares(row.change, row.teamChange);
    if (gain) return { ...gain, notes: [x.basis, ...(x.assumes || []), ...(row.notes || [])].filter(Boolean), sources: x.source ? [[x.source.name, x.source.url]] : [] };
    if (x?.reason) return { reason: x.reason };
  }
  return game.id === "genshin" && isCharacter ? genshin(item, owned - 1, goal - 1) : null;
}
