// Core passives, Additional Abilities and Mindscapes of agents whose page in
// Genshin Optimizer is still an empty template. Written for this planner from the
// texts in the game files (libs/zzz/dm-localization). Parts that depend on how the
// player plays are described in the comments and applied as if they were active.
import { cmpGE, max, min, prod, subscript, sum } from '@genshin-optimizer/pando/engine'
import { allStats } from '@genshin-optimizer/zzz/stats'
import {
  customDmg, enemyDebuff, own, ownBuff, percent, register, team, teamBuff,
} from 'go:libs/zzz/formula/src/data/util'
import { isStunned } from 'go:libs/zzz/formula/src/data/common/enemy'

type Any = any
const { char, initial } = own
export const o = ownBuff.combat as Any, t = teamBuff.combat as Any, e = enemyDebuff.common as Any
/** A value for each level of the Core Skill, from none to F, in percent unless it's a flat stat. */
export const core = (list: number[]) => percent(subscript(char.core, list.map((n) => n / 100)))
export const coreFlat = (list: number[]) => subscript(char.core, list)
export const m = (n: number, value: Any) => cmpGE(char.mindscape, n, value)
export const pc = (n: number) => percent(n / 100)
/** What a stat has above a threshold. */
export const over = (stat: Any, from: number) => max(0, sum(stat, -from))

/** An Additional Ability: another squad member has one of these specialties, or shares the faction or attribute. */
export function squad(key: string, { is = [] as string[], faction = false, attribute = false }) {
  const d = (allStats.char as Any)[key], counts: Any[] = is.map((s) => (team.common.count as Any).withSpecialty(s))
  let self = is.includes(d.specialty) ? 1 : 0
  if (faction) { counts.push((team.common.count as Any).withFaction(d.faction)); self++ }
  if (attribute) { counts.push((team.common.count as Any)[d.attribute]); self++ }
  return (value: Any) => cmpGE(sum(...counts), self + 1, value)
}
/** Buffs for one hit only. */
export const onHit = (names: string[], entry: Any) => names.map((name) => ({ tag: { ...entry.tag, name }, value: entry.value }))

const kits: Record<string, () => Any[]> = {
  Aria: () => [
    o.anomProf.add(coreFlat([45, 52, 60, 67, 75, 82, 90])),
    o.defIgn_.add(m(2, pc(24))),
    onHit(['BasicAttackPerfectPitch_4', 'UltimateMaxEnergy_0', 'Ultimate100Energy_0'], o.dmg_.ether.add(m(6, pc(40)))),
  ],
  Cissia: () => {
    const on = squad('Cissia', { is: ['stun'], attribute: true })
    const ignore = min(core([12.88, 14.9, 16.92, 18.94, 20.96, 22.98, 25]),
      sum(core([3, 3.5, 4, 4.5, 5, 5.5, 6]), prod(over(initial.enerRegen, 1.4), 1 / 0.12, core([0.52, 0.6, 0.68, 0.76, 0.84, 0.92, 1]))))
    return [
      t.defIgn_.electric.add(prod(ignore, sum(1, m(1, 0.4)))), t.resIgn_.electric.add(m(1, pc(5))),
      t.crit_dmg_.add(on(pc(40))), o.crit_dmg_.add(on(pc(10))), o.crit_.add(pc(18)),
      onHit(['BasicAttackSerpentsKiss_0'], o.common_dmg_.add(m(2, pc(35)))),
      customDmg('CorrodeBoneCore', { attribute: 'electric', damageType1: 'basic' }, prod(own.final.atk, core([227, 245, 263, 281, 299, 317, 335]))),
    ]
  },
  NangongYu: () => {
    const on = squad('NangongYu', { is: ['anomaly'], faction: true })
    return [
      o.anomProf.add(coreFlat([60, 70, 80, 90, 100, 110, 120])), o.anomProf.add(m(4, 40)), o.impact.add(over(initial.anomMas, 110)),
      o.anomBuildup_.add(core([17, 20, 23, 26, 29, 32, 35])), o.dazeInc_.add(core([11, 12.5, 14, 15.5, 17, 18.5, 20])),
      t.common_dmg_.add(core([13, 15, 17, 19, 21, 23, 25])), e.stun_.add(on(pc(30))), e.stun_.add(on(m(2, pc(30)))),
      e.resRed_.add(m(1, pc(18))), o.dazeInc_.add(m(6, pc(50))),
    ]
  },
  Norma: () => {
    const on = squad('Norma', { is: ['attack', 'rupture'], faction: true }), crit = over(initial.crit_, 0.5)
    return [
      o.crit_dmg_.add(min(core([43, 50, 57, 64, 71, 78, 85]), prod(crit, coreFlat([0.86, 1, 1.14, 1.28, 1.42, 1.56, 1.7])))),
      o.dazeInc_.add(min(core([22, 25, 28, 31, 34, 37, 40]), prod(crit, coreFlat([0.44, 0.5, 0.56, 0.62, 0.68, 0.74, 0.8])))),
      // Sheer Force is 30% of ATK for agents without their own rule.
      o.atk.add(min(1200, prod(initial.atk, 0.3 * 1.25))), o.atk.add(on(min(870, sum(30, prod(14, char.lvl))))),
      t.common_dmg_.add(on(pc(20))), e.stun_.add(on(sum(pc(30), m(2, pc(30))))), e.resRed_.add(m(1, pc(15))),
    ]
  },
  Promeia: () => {
    const on = squad('Promeia', { is: ['anomaly', 'support'] }), mastery = over(initial.anomMas, 150)
    return [
      o.anomProf.add(prod(mastery, 1.5)), o.anomProf.add(m(2, 40)), t.dmg_.addWithDmgType('abloom', prod(mastery, 0.0035)),
      o.anomBuildup_.ice.add(on(pc(30))), t.defIgn_.addWithDmgType('abloom', on(sum(pc(40), m(1, pc(20))))),
      o.resIgn_.addWithDmgType('anomaly', m(6, pc(15))),
    ]
  },
  Pyrois: () => {
    const on = squad('Pyrois', { is: ['stun', 'support'] }), dmg = { attribute: 'ether', damageType1: 'ult' } as Any
    return [
      o.common_dmg_.add(core([20, 23.4, 26.8, 30.2, 33.6, 37, 40])), o.crit_dmg_.add(on(pc(40))), o.crit_.add(m(1, pc(8))),
      o.crit_dmg_.addWithDmgType('ult', isStunned.ifOn(core([20, 23.4, 26.8, 30.2, 33.6, 37, 40]))),
      customDmg('UnboundSwordstormCore', dmg, prod(own.final.atk, core([450, 525, 600, 675, 750, 825, 900]))),
      customDmg('EternalImprisonmentCore', dmg, prod(own.final.atk, core([1125, 1312, 1499, 1686, 1873, 2060, 2250]))),
    ]
  },
  Remielle: () => {
    const on = squad('Remielle', { is: ['anomaly'], faction: true }), anomaly = (team.common.count as Any).withSpecialty('anomaly')
    return [
      // Refringe makes the squad's anomalies stronger.
      t.anom_base_.add(sum(prod(own.final.anomProf, 0.0002), cmpGE(anomaly, 3, 0.1), m(2, 0.2))),
      t.atk.add(on(min(1600, prod(initial.atk, cmpGE(anomaly, 3, 0.4, cmpGE(anomaly, 2, 0.12, 0.06)))))),
      t.anomBuildup_.add(on(pc(15))), t.common_dmg_.add(prod(char.special, 0.015)),
      t.defIgn_.addWithDmgType('anomaly', m(2, pc(15))), t.defIgn_.addWithDmgType('disorder', m(2, pc(15))),
    ]
  },
  Sigrid: () => {
    const on = squad('Sigrid', { is: ['support', 'stun'] })
    return [
      o.crit_.add(core([33, 39, 44, 50, 55, 61, 66])), o.atk.add(on(min(840, sum(120, prod(12, char.lvl))))),
      o.common_dmg_.add(on(cmpGE((team.common.count as Any).wind, 1, pc(15)))),
      // Her own Stun DMG Multiplier is 20% higher, on top of the usual 150%.
      ownBuff.dmg.shared.add(isStunned.ifOn(1.7 / 1.5, 1)),
      o.atk_.add(m(1, pc(25))), o.pen_.add(m(2, pc(24))), o.common_dmg_.add(m(4, pc(18))),
    ]
  },
  StarlightBilly: () => {
    const on = squad('StarlightBilly', { is: ['stun', 'defense', 'support'] }), beam = 'BasicAttackFullThrottleStarlight_0', wheelie = 'EXSpecialAttackCoolWheelie_0', kick = 'UltimateStarlightKnightFlyingKick_0'
    return [
      ownBuff.initial.sheerForce.add(prod(own.final.hp, pc(10))), o.crit_dmg_.add(core([45, 53, 60, 68, 75, 83, 90])), o.crit_dmg_.add(m(4, pc(16))),
      ...['chain', 'ult', 'exSpecial'].map((d) => o.common_dmg_.addWithDmgType(d, on(pc(40)))), onHit([beam], o.common_dmg_.add(on(pc(40)))),
      o.resIgn_.physical.add(m(1, pc(18))), onHit([beam, wheelie, kick], o.common_dmg_.add(m(2, pc(50)))), onHit([beam, kick], o.sheer_dmg_.add(m(6, pc(18)))),
    ]
  },
  Sunna: () => {
    const on = squad('Sunna', { is: ['attack'], faction: true })
    return [
      t.atk.add(min(coreFlat([525, 615, 705, 795, 885, 975, 1050]), prod(initial.atk, 0.3))),
      e.stun_.add(on(pc(30))), e.defRed_.add(m(1, pc(21))), t.atk_.add(m(2, pc(10))), t.common_dmg_.add(m(4, pc(18))),
    ]
  },
  Velina: () => {
    const on = squad('Velina', { is: ['anomaly'], attribute: true }), energy = over(initial.enerRegen, 1.2)
    return [
      o.common_dmg_.add(min(0.35, prod(energy, 0.21))), o.anomMas.add(min(84, prod(energy, 50))),
      e.anomBuildupRes_.add(sum(-0.07, on(-0.07))), o.anomBuildup_.add(on(pc(15))), o.dazeInc_.add(on(pc(30))),
      ...['anomaly', 'vortex'].map((d) => o.common_dmg_.addWithDmgType(d, on(sum(pc(10), m(2, pc(15)))))), o.atk_.add(m(4, pc(15))),
    ]
  },
}
/** The hits that kits add. */
export const EXTRA: Record<string, Any[]> = {
  Cissia: [{ name: 'CorrodeBoneCore', attribute: 'electric', damageType1: 'basic' }],
  Pyrois: ['UnboundSwordstormCore', 'EternalImprisonmentCore'].map((name) => ({ name, attribute: 'ether', damageType1: 'ult' })),
}
export const WRITTEN = Object.keys(kits)
export const kitData = Object.entries(kits).flatMap(([key, kit]) => register(key as Any, ...kit().flat(3).map((x: Any) => [x])))
