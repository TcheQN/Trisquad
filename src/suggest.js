// Picks a squad from the player's roster. No page code here, so tests can run it.
//
// It starts from squads other players used on this stage and rates each one the
// player can build. Without such a squad it falls back to one of each role.

const COMPARE = 12;
const clamp = (v) => Math.max(0, Math.min(1, v));

/** How ready a character is, from 0 to 1: level, then gear. */
export const readiness = (entry) => clamp((entry?.level || 1) / 80) * (entry?.gear ? 0.6 + 0.4 * clamp((entry.gear.relics?.length || 0) / 6) : 0.85);

/**
 * pool: [{ id, role, element, power, ready }], without characters used elsewhere.
 * weak: Set of elements. teams: see readTeams in games/hsr/squads.js.
 * roleOf(id): the role of any character, owned or not.
 * lower: true when a lower average result is better. last: ids the player used here before.
 * damageOf(ids): estimated damage of a squad with its own gear, or null when unknown.
 * Returns { ids, team, swap, weak } or null. `team` is the index in `teams`, and
 * `swap` is { out, in } when one character was replaced. `compared` counts the
 * squads whose estimated damage was compared.
 */
export function suggestSquad({ pool, weak, teams = [], lower = false, last = [], damageOf = null, size = 4, roleOf = () => null }) {
  if (!pool.length) return null;
  const by = new Map(pool.map((c) => [c.id, c]));
  const results = teams.map((t) => t[2]).filter((v) => v !== null);
  const lo = Math.min(...results), hi = Math.max(...results), top = Math.max(...teams.map((t) => t[1]), 0.01);
  const hits = (list) => {
    const dps = list.filter((c) => c.role === "dps");
    return dps.length ? dps.filter((c) => weak.has(c.element)).length / dps.length : 0;
  };
  const found = [];
  teams.forEach(([ids, rate, result], i) => {
    const missing = ids.filter((id) => !by.has(id));
    if (missing.length > 1) return;
    let members = ids.map((id) => by.get(id)), swap = null;
    if (missing.length) {
      // The first name is the squad's main damage dealer, so it can't be swapped out.
      if (missing[0] === ids[0]) return;
      const role = roleOf(missing[0]);
      const free = pool.filter((c) => !ids.includes(c.id) && c.role === role).sort((a, b) => rank(b) - rank(a))[0];
      if (!role || !free) return;
      swap = { out: missing[0], in: free.id };
      members = ids.map((id) => by.get(id) || free);
    }
    const quality = result === null || hi === lo ? 0.5 : (lower ? hi - result : result - lo) / (hi - lo);
    const ready = members.reduce((t, c) => t + c.ready, 0) / members.length;
    const known = last.length ? members.filter((c) => last.includes(c.id)).length / members.length : 0;
    const score = 0.3 * Math.sqrt(rate / top) + 0.25 * quality + 0.25 * hits(members) + 0.2 * ready + 0.05 * known - (swap ? 0.25 : 0);
    found.push({ score, ids: members.map((c) => c.id), team: i, swap });
  });
  function rank(c) { return c.ready + (weak.has(c.element) ? 0.1 : 0); }
  if (found.length) {
    found.sort((a, b) => b.score - a.score);
    // The likeliest squads are then compared by the damage this player's gear does in them.
    const close = found.slice(0, COMPARE).map((x) => ({ ...x, damage: damageOf ? damageOf(x.ids) : null }));
    const known = close.filter((x) => x.damage !== null), most = Math.max(...known.map((x) => x.damage), 1);
    for (const x of known) x.score += 0.35 * (x.damage / most);
    const best = (known.length ? known : close).sort((a, b) => b.score - a.score)[0];
    return { ids: best.ids, team: best.team, swap: best.swap, compared: known.length };
  }

  const of = (role) => pool.filter((c) => c.role === role);
  const dps = of("dps").sort((a, b) => (weak.has(b.element) - weak.has(a.element)) || b.power - a.power);
  const support = of("support").sort((a, b) => rank(b) - rank(a)), sustain = of("sustain").sort((a, b) => rank(b) - rank(a));
  const picks = [...dps.slice(0, 1), ...support.slice(0, size - 2), ...sustain.slice(0, 1)];
  for (const c of [...dps, ...support, ...sustain]) { if (picks.length >= size) break; if (!picks.includes(c)) picks.push(c); }
  return { ids: picks.slice(0, size).map((c) => c.id), team: -1, swap: null };
}
