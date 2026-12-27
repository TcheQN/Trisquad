// HSR damage estimate.
// Damage = Base x (1 + DMG%) x Crit x DEF x RES x Vulnerability x Toughness
// Base = ATK x skill multiplier. This is an estimate: relic set effects, light
// cone passives and trace buffs must be folded into the inputs by the user.

import { bonusMods } from "../../bonuses.js";

export const BASE_RES = 0.2; // enemies resist non-weakness elements by 20%
export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export function defMultiplier(attLevel, enemyLevel, defReduction = 0, defIgnore = 0) {
  const a = attLevel + 20;
  const e = (enemyLevel + 20) * (1 - clamp(defReduction + defIgnore, 0, 1));
  return a / (e + a);
}

export function resMultiplier(isWeak, resPen = 0, extraRes = 0) {
  const res = (isWeak ? 0 : BASE_RES) + extraRes - resPen;
  return clamp(1 - res, 0.1, 2);
}

export function toughnessMultiplier(broken) {
  return broken ? 1 : 0.9;
}

/**
 * One hit.
 * @param {object} h  atk, mult (3.2 = 320%), dmgBoost, critRate, critDmg, level
 * @param {object} t  target: level, weaknesses[], broken, defReduction, extraRes, vulnerability
 * @param {object} team  dmgBoost, resPen, defIgnore, defReduction, vulnerability
 */
export function estimateHit(h, t, team = {}) {
  const isWeak = t.weaknesses.includes(h.element);
  const base = h.atk * h.mult;
  const boost = 1 + h.dmgBoost + (team.dmgBoost || 0);
  const def = defMultiplier(h.level, t.level, (t.defReduction || 0) + (team.defReduction || 0), team.defIgnore || 0);
  const res = resMultiplier(isWeak, team.resPen || 0, t.extraRes || 0);
  const vuln = 1 + (t.vulnerability || 0) + (team.vulnerability || 0);
  const tough = toughnessMultiplier(t.broken);
  const common = base * boost * def * res * vuln * tough;
  const cr = clamp(h.critRate, 0, 1);
  const nonCrit = common;
  const crit = common * (1 + h.critDmg);
  return { nonCrit, crit, avg: common * (1 + cr * h.critDmg), isWeak, def, res };
}

/**
 * Per-character damage for one rotation, plus the team total.
 * bonuses: active bonus flags, [{ bonus, conditions }]. See src/bonuses.js.
 */
export function estimateSquad(members, target, team = {}, bonuses = []) {
  const rows = members.map((m) => {
    const { mods, applied } = bonusMods(bonuses, m);
    const merged = { ...team };
    for (const [k, v] of Object.entries(mods)) merged[k] = (merged[k] || 0) + v;
    const hit = estimateHit(m, target, merged);
    const hits = Math.max(0, m.hits || 0);
    return { id: m.id, name: m.name, element: m.element, isWeak: hit.isWeak, perHit: hit.avg, hits, total: hit.avg * hits, bonuses: applied };
  });
  const total = rows.reduce((s, r) => s + r.total, 0);
  return { rows, total };
}
