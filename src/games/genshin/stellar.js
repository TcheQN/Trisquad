// Direct Stellar-Conduct damage. The formula is community-derived.
// Damage = ATK x talent x field coefficient x (1 + base bonus)
//          x (1 + EM bonus + Stellar bonus) x Crit x RES
// It ignores enemy DEF and ordinary elemental DMG bonus.

/** Polestar Field strength from Cryo and Electro hits in the last 4 s window. */
export function stellarField(hits) {
  const n = Math.min(12, Math.max(0, Math.floor(Number(hits) || 0)));
  return n === 0
    ? { coef: 1, dmgBonus: 0.2, physResShred: 0.4 }
    : { coef: 1.4 + 0.05 * n, dmgBonus: 0.28 + 0.01 * n, physResShred: 0.4 };
}

export const stellarEmBonus = (em) => (6 * em) / (em + 2000);

export function genshinRes(res) {
  if (res < 0) return 1 - res / 2;
  return res < 0.75 ? 1 - res : 1 / (4 * res + 1);
}

/**
 * @param {object} h     atk, mult, em, critRate, critDmg
 * @param {number} res   enemy resistance after reductions (0.1 = 10%)
 * @param {object} mods  stellarCoef (above 1), stellarBonus, baseBonus (party passive, max 0.14)
 */
export function stellarConductHit(h, res, mods = {}) {
  const nonCrit = h.atk * h.mult * (1 + (mods.stellarCoef || 0)) * (1 + (mods.baseBonus || 0))
    * (1 + stellarEmBonus(h.em || 0) + (mods.stellarBonus || 0)) * genshinRes(res);
  const cr = Math.min(1, Math.max(0, h.critRate));
  return { nonCrit, crit: nonCrit * (1 + h.critDmg), avg: nonCrit * (1 + cr * h.critDmg) };
}
