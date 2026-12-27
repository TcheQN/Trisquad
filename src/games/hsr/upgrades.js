// Which upgrades add the most damage for one character. No page code here, so
// tests can run it. `bench` is upgradeBench() from formulas.js.

const SKILLS = [["basic", "Basic ATK", 6], ["skill", "Skill", 10], ["ult", "Ultimate", 10], ["talent", "Talent", 10], ["memoSkill", "Memosprite skill", 6], ["memoTalent", "Memosprite talent", 6], ["elationSkill", "Elation skill", 10]];
const BONUS_ABILITIES = ["101", "102", "103"];
/** Below this share, an upgrade counts as doing nothing here. */
const NOTHING = 0.0005;
/** A 5-star relic's main stat starts at 16% of its value at +15 and grows evenly. */
const mainShare = (level) => 0.16 + (0.84 * Math.min(15, level)) / 15;

/**
 * relics: the character's saved ones. Each result is { kind, name, detail, gain }
 * with gain as a share of today's damage. have: levelling. pulls: the next eidolon.
 * nothing: names of upgrades that add no damage. all: gain of everything in `have` together.
 */
export function findUpgrades({ bench, eidolon = 0, relics = [] }) {
  const me = bench.input, now = bench.score(), traces = bench.traces;
  const gainOf = (change) => bench.score(change) / now - 1;
  const result = { now, have: [], pulls: [], nothing: [], locked: 0, unknownSkills: !traces, all: 0 };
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

  // 2. What only pulls give. Light cones are in weapons.js.
  if (eidolon < 6) { const gain = gainOf({ eidolon: eidolon + 1 }); if (gain > NOTHING) result.pulls.push({ kind: "eidolon", name: `Eidolon ${eidolon + 1}`, gain }); }
  result.have.sort((a, b) => b.gain - a.gain);
  return result;
}
