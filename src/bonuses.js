// Bonus flags, shared by every game. A bonus is something the player switches
// on (a mode buff, a reaction such as Stellar-Conduct) that changes damage only
// while its conditions hold.
//
// Definition shape:
//   id, name, cycle?   what it is and which cycle it belongs to
//   modes?             mode ids it is offered in (omit for every mode)
//   window?            { start, end } as YYYY-MM-DD; end is the last full day
//   group?             only one bonus of a group can be on at a time
//   text               the effect in words
//   conditions         [{ id, label, type: "flag" | "count", default, max? }]
//   effect(c, member)  modifiers for that member, or null when it does not apply
//   notCounted?        parts of the bonus the estimate leaves out
//   unsupported?       reason it cannot be simulated at all

/** Fill in defaults and keep counts within range. */
export function conditionValues(bonus, saved = {}) {
  const out = {};
  for (const c of bonus.conditions || []) {
    const v = saved[c.id] ?? c.default;
    out[c.id] = c.type === "count" ? Math.min(c.max, Math.max(0, Math.round(Number(v) || 0))) : !!v;
  }
  return out;
}

/** "live", "soon" or "ended" on a YYYY-MM-DD date. */
export function bonusStatus(bonus, today) {
  if (bonus.window?.start > today) return "soon";
  if (bonus.window?.end && bonus.window.end < today) return "ended";
  return "live";
}

/** Bonuses to offer for a mode. Ended ones are dropped, live ones come first. */
export function bonusesFor(all, modeId, today) {
  const rank = { live: 0, soon: 1 };
  return (all || [])
    .filter((b) => (!b.modes || b.modes.includes(modeId)) && bonusStatus(b, today) !== "ended")
    .sort((a, b) => rank[bonusStatus(a, today)] - rank[bonusStatus(b, today)]);
}

/**
 * Sum the modifiers of every active bonus for one member.
 * @param {{bonus: object, conditions: object}[]} active
 * @returns {{mods: object, applied: string[]}} applied holds bonus ids
 */
export function bonusMods(active, member) {
  const mods = {}, applied = [];
  for (const { bonus, conditions } of active) {
    if (bonus.unsupported) continue;
    const m = bonus.effect(conditionValues(bonus, conditions), member);
    if (!m) continue;
    applied.push(bonus.id);
    for (const [k, v] of Object.entries(m)) mods[k] = (mods[k] || 0) + v;
  }
  return { mods, applied };
}
