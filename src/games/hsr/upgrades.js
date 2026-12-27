// Which upgrades add the most damage for one character. No page code here, so
// tests can run it. `bench` is upgradeBench() from formulas.js.

const SKILLS = [["basic", "Basic ATK", 6], ["skill", "Skill", 10], ["ult", "Ultimate", 10], ["talent", "Talent", 10], ["memoSkill", "Memosprite skill", 6], ["memoTalent", "Memosprite talent", 6], ["elationSkill", "Elation skill", 10]];
const BONUS_ABILITIES = ["101", "102", "103"];
/** Below this share, an upgrade counts as doing nothing here. */
const NOTHING = 0.0005;
/** A 5-star relic's main stat starts at 16% of its value at +15 and grows evenly. */
const mainShare = (level) => 0.16 + (0.84 * Math.min(15, level)) / 15;

/**
 * Where a light cone comes from, by its number. Herta's Store sells all of
 * 24xxx, and 22xxx were event rewards. Other 4-star ones come from warps, the
 * battle pass or a store, so whether the player has one can't be known here.
 */
export const sourceOf = ({ id, rarity }) => (/^24/.test(id) ? "store" : rarity === 3 ? "common" : /^22/.test(id) ? "event" : rarity === 4 ? "four" : "warp");

/**
 * worn: [{ id, name, rank, level, owner }], light cones of characters outside the squad.
 * cones: every light cone. relics: the character's saved ones. pause(): awaited now and then.
 * Each result is { kind, id?, name, detail, gain } with gain as a share of today's damage.
 * have: levelling. swap: worn by others. free: no pulls. check: 4-star ones the player
 * may own. pulls: needs warps. all: gain of everything in `have` together.
 */
export async function findUpgrades({ bench, eidolon = 0, cone = null, relics = [], worn = [], cones = [], skip = [], pause = async () => {} }) {
  const me = bench.input, now = bench.score(), traces = bench.traces;
  const gainOf = (change, from = now) => bench.score(change) / from - 1;
  const result = { now, have: [], swap: [], free: [], check: [], pulls: [], nothing: [], locked: 0, unknownSkills: !traces, all: 0 };
  if (!(now > 0)) return result;
  const together = {};
  const have = (name, detail, change, raised) => {
    const gain = gainOf(change);
    Object.assign(together, change, change.skills && { skills: { ...me.skills, ...together.skills, ...raised } });
    if (gain > NOTHING) result.have.push({ kind: "level", name, detail, gain }); else result.nothing.push(name);
  };

  // 1. Levelling what the character has.
  if (me.level < 80) have("Character level", `${me.level} → 80`, { level: 80 });
  if (me.cone && me.coneLevel < 80) have("Light cone level", `${me.coneLevel} → 80`, { coneLevel: 80 });
  for (const [key, name, top] of SKILLS) {
    const level = me.skills?.[key];
    if (level === undefined || level >= top) continue;
    have(name, `Level ${level} → ${top}`, { skills: { ...me.skills, [key]: top } }, { [key]: top });
  }
  if (me.missing?.length) have("Stat traces", `${me.missing.length} still locked`, { missing: [] });
  const low = relics.filter((r) => r.rarity === 5 && r.level < 15 && r.main);
  if (low.length) {
    // The engine's relics are in the same order as the saved ones, main stat first.
    const raise = new Map(low.map((r) => [relics.indexOf(r), 1 / mainShare(r.level)]));
    have("Relic levels", `${low.length === 1 ? "1 relic" : `${low.length} relics`} to +15, main stats only`,
      { relics: me.relics.map((r, i) => (raise.has(i) ? { ...r, stats: r.stats.map(([k, v], at) => [k, at ? v : v * raise.get(i)]) } : r)) });
  }
  result.locked = traces ? BONUS_ABILITIES.filter((k) => !traces[k]).length : 0;
  if (result.have.length > 1) result.all = gainOf(together);
  await pause();

  // 2. Other light cones, all at level 80 so that only the light cone differs.
  const full = { coneLevel: 80 }, base = me.cone && me.coneLevel < 80 ? bench.score(full) : now;
  const mine = new Set([me.cone, ...worn.map((c) => String(c.id)), ...skip.map(String)]), best = new Map();
  for (const c of worn) if (String(c.id) !== me.cone && c.rank > (best.get(String(c.id))?.rank || 0)) best.set(String(c.id), c);
  const info = new Map(cones.map((c) => [c.id, c]));
  const add = (into, c, rank, more) => { const gain = gainOf({ ...full, cone: c.id, rank }, base); if (gain > NOTHING) into.push({ kind: "cone", id: c.id, name: c.name, rarity: c.rarity, rank, gain, ...more }); };
  for (const [id, c] of best) { const known = info.get(id); if (known?.path === bench.path) add(result.swap, known, c.rank, { owner: c.owner, level: c.level }); }
  let runs = 0;
  for (const c of cones) {
    if (c.path !== bench.path || mine.has(c.id)) continue;
    const source = sourceOf(c);
    add(source === "warp" ? result.pulls : source === "store" || source === "common" ? result.free : result.check, c, 1, { source });
    if (++runs % 8 === 0) await pause();
  }

  // 3. What only pulls give.
  if (eidolon < 6) { const gain = gainOf({ eidolon: eidolon + 1 }); if (gain > NOTHING) result.pulls.push({ kind: "eidolon", name: `Eidolon ${eidolon + 1}`, gain }); }
  if (me.cone && me.rank < 5) {
    const c = info.get(me.cone), gain = gainOf({ rank: me.rank + 1 }), source = c && sourceOf(c);
    if (gain > NOTHING) (source === "warp" ? result.pulls : source === "store" || source === "common" ? result.free : result.check).push({ kind: "rank", id: me.cone, name: cone?.name || c?.name || "Light cone", rank: me.rank + 1, source, gain });
  }
  for (const list of [result.have, result.swap, result.free, result.check, result.pulls]) list.sort((a, b) => b.gain - a.gain);
  return result;
}
