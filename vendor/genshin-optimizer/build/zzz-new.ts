// Agents, W-Engines and Drive Disc sets that Genshin Optimizer doesn't have yet: Sunbringer,
// Kafka, Robin and their gear. The skill numbers are in zzz-new.json, written by zzz-new.mjs
// from the game's data. The effects here are written for this planner from the texts in the
// same data, version 3.4. What needs the whole squad's damage, such as Emberburst, is in
// src/games/zzz/formulas.js. Drop an entry once Genshin Optimizer has it.
import { cmpEq, cmpGE, min, prod, subscript, sum } from '@genshin-optimizer/pando/engine'
import { allStats } from '@genshin-optimizer/zzz/stats'
import {
  allBoolConditionals, allNumConditionals, customAnomalyDmg, enemyDebuff, own, ownBuff, register, target, teamBuff,
} from 'go:libs/zzz/formula/src/data/util'
import { dmgDazeAndAnomOverride, entriesForChar, registerAllDmgDazeAndAnom } from 'go:libs/zzz/formula/src/data/char/util'
import { entriesForDisc, registerDisc } from 'go:libs/zzz/formula/src/data/disc/util'
import { cmpSpecialtyAndEquipped, entriesForWengine, registerWengine } from 'go:libs/zzz/formula/src/data/wengine/util'
import { core, coreFlat, m, o, onHit, over, pc, squad } from './zzz-kits'

type Any = any
const { char, initial } = own, t = teamBuff.combat as Any, e = enemyDebuff.common as Any
const skills = (key: string) => (allStats.char as Any)[key].skillParams
/** A skill's number that grows evenly with its level. */
const grows = (level: Any, base: number, step: number) => sum(base, prod(step, level))

/* ---------- agents ---------- */

/** What an electric Disorder of Kafka's own would hit for, with the Shock half over. */
const disorder = prod(own.final.atk, sum(4.5 + 1.25 * 5, own.final.addl_disorder_))
/** Damage that counts as Disorder DMG: a share of a Disorder, and a multiplier on Anomaly Proficiency. */
const surge = (name: string, share: Any, proficiency: Any, ...more: Any[]) => [
  customAnomalyDmg(name, { attribute: 'electric', damageType1: 'disorder' }, prod(disorder, share)),
  ...onHit([name], o.anom_flat_dmg.add(prod(own.final.anomProf, proficiency))), ...more.flatMap((x) => onHit([name], x)),
]
const SURGES = ['LightningSurgeCore', 'LightningSurgeTortureCore', 'LightningSurgeRecitativeCore', 'LightningSurgeChainCore'], POLARITY = ['PolarityEchoCore', 'PolarityUltimateCore']

const agents: Record<string, () => { overrides?: Any[]; kit: Any[] }> = {
  Sunbringer: () => {
    const on = squad('Sunbringer', { is: ['stun', 'defense', 'armorer'] })
    return {
      overrides: [dmgDazeAndAnomOverride(skills('Sunbringer'), 'basic', 'BasicAttackThornbreak', 4, { attribute: 'fire', damageType1: 'maim', skillType1: 'basicSkill' }, 'def')],
      kit: [
        ownBuff.initial.crit_.add(prod(initial.crit_dmg_, 0.35)),
        // Eternal Day lasts 20 seconds and every EX Special Attack brings it back.
        o.crit_.add(core([22, 25, 28, 31, 34, 37, 40])), o.defIgn_.add(core([11, 12.5, 14, 15.5, 17, 18.5, 20])),
        onHit(['AssistFollowUpUnfalteringZeal_0', 'AssistFollowUpUnwaveringDevotion_0'], o.common_dmg_.add(pc(20))),
        t.laceration_dmg_.add(on(cmpEq(target.char.specialty, 'armorer', pc(25)))),
        o.resIgn_.fire.add(m(1, pc(15))), o.common_dmg_.add(m(4, pc(10))), o.defIgn_.add(m(6, pc(15))),
      ],
    }
  },
  Kafka: () => {
    const on = squad('Kafka', { is: ['support', 'anomaly'] }), recitative = ['EXSpecialAttackNocturneHuntRecitative_0', 'EXSpecialAttackNocturneHuntRecitative_1', 'LightningSurgeRecitativeCore'], polar = (level: Any) => grows(level, 14.2, 1.15)
    return {
      kit: [
        o.anomProf.add(coreFlat([45, 53, 60, 68, 75, 83, 90])), o.anomMas.add(on(min(140, prod(over(initial.enerRegen, 1.2), 10 / 0.12)))),
        t.common_dmg_.addWithDmgType('disorder', m(1, pc(25))), onHit(SURGES, o.resIgn_.electric.add(m(1, pc(15)))),
        // Hunter's Overture, and 20 seconds after it.
        o.anomProf.add(m(2, 35)), o.common_dmg_.add(m(2, pc(25))), onHit(recitative, o.defIgn_.add(m(6, pc(30)))),
        surge('LightningSurgeCore', 0.03, core([232, 270, 308, 346, 384, 422, 460])),
        surge('LightningSurgeTortureCore', 0.01, grows(char.basic, 1.1, 0.1)),
        surge('LightningSurgeRecitativeCore', 0.15, grows(char.special, 10.4, 0.8)),
        surge('LightningSurgeChainCore', m(4, 0.6), 0),
        surge('PolarityEchoCore', 0.25, polar(char.basic)), surge('PolarityUltimateCore', 0.25, polar(char.chain)),
      ],
    }
  },
  Robin: () => {
    const on = squad('Robin', { is: ['armorer', 'stun'] }), dmg = { attribute: 'ether', damageType2: 'aftershock', skillType1: 'specialSkill' } as Any, chorus = ['EXSpecialAttackSeismicChorus_0'], all = skills('Robin')
    return {
      overrides: [
        dmgDazeAndAnomOverride(all, 'special', 'SpecialAttackSongsInHarmony', 0, { ...dmg, damageType1: 'special' }, 'atk'),
        dmgDazeAndAnomOverride(all, 'special', 'EXSpecialAttackSeismicChorus', 0, { ...dmg, damageType1: 'exSpecial' }, 'atk'),
      ],
      kit: [
        onHit(chorus, ownBuff.formula.standardDmgBase.add(prod(own.final.hp, grows(char.special, 0.44, 0.08), sum(1, m(6, 1))))), onHit(chorus, o.crit_.add(m(6, 1))),
        // Guardian Aria, with an Accent Beat. It's full at 26,000 HP.
        t.def.add(prod(1.25, min(grows(char.special, 440, 30), prod(over(initial.hp, 16000), 1 / 1000, grows(char.special, 44, 3))))),
        t.common_dmg_.add(core([10, 11.7, 13.3, 15, 16.7, 18.3, 20])), t.atk.add(on(cmpEq(target.char.specialty, 'stun', min(800, sum(80, prod(12, char.lvl)))))),
        t.defIgn_.add(m(1, pc(20))), e.resRed_.add(m(2, pc(15))), o.common_dmg_.add(m(4, pc(10))), t.sharp_dmg_.add(m(6, pc(15))),
      ],
    }
  },
}
const agentData = Object.entries(agents).flatMap(([key, make]) => {
  const { overrides = [], kit } = make()
  return register(key as Any, entriesForChar((allStats.char as Any)[key]), ...registerAllDmgDazeAndAnom(key as Any, skills(key), ...overrides), ...kit.flat(4).map((x: Any) => [x]))
})

/* ---------- W-Engines and Drive Discs ---------- */

/** A value for each phase, in percent. */
const phase = (list: number[]) => pc100(subscript(own.wengine.phase, [0, ...list]))
const pc100 = (n: Any) => prod(n, 1 / 100)
const engine = (key: string, entries: (on: (n: Any) => Any) => Any[]) => registerWengine(key as Any, entriesForWengine(key as Any), ...entries((n) => cmpSpecialtyAndEquipped(key as Any, n)).map((x) => [x]))
const mirage = allBoolConditionals('DragonfireMirage' as Any), requiem = allNumConditionals('RequiemAraneae' as Any, true, 0, 3), song = allBoolConditionals('IridescentStarsong' as Any), songs = allNumConditionals('IridescentStarsong' as Any, true, 0, 2)
const gear = [
  engine('DragonfireMirage', (on) => [
    o.crit_.add(on(phase([20, 22, 24, 26, 28]))),
    o.dmg_.fire.add(on(mirage.exSpecialUsed.ifOn(phase([20, 23, 26, 29, 32])))), o.sharp_dmg_.fire.add(on(mirage.exSpecialUsed.ifOn(phase([10, 11.5, 13, 14.5, 16])))),
  ]),
  engine('RequiemAraneae', (on) => [
    o.anomProf.add(on(prod(requiem.exSpecialStacks, phase([3000, 3500, 3900, 4400, 4800])))),
    o.common_dmg_.add(on(cmpGE(requiem.exSpecialStacks, 3, phase([35, 40.3, 45.5, 50.8, 56])))),
    ...[o.common_dmg_.addWithDmgType('disorder', on(cmpGE(requiem.exSpecialStacks, 3, phase([15, 17, 20, 22, 24]))))].flat(),
  ]),
  engine('IridescentStarsong', (on) => [
    t.laceration_dmg_.add(on(song.grantedShield.ifOn(phase([15, 17.3, 19.5, 21.8, 24])))), t.common_dmg_.add(on(prod(songs.aftershocks, phase([8.5, 9.8, 11, 12.3, 13.6])))),
  ]),
  (() => {
    const key = 'MonumentOfTheStar' as Any, four = (n: Any) => cmpGE(own.common.count.sheet(key), 4, n)
    // The DEF is ignored by Sharp DMG only, which is all that an Armorer deals.
    return registerDisc(key, entriesForDisc(key), [o.crit_.add(four(pc(12)))], [o.defIgn_.fire.add(four(cmpEq(char.specialty, 'armorer', pc(20))))])
  })(),
  (() => {
    const key = 'BloodwingNocturne' as Any, four = (n: Any) => cmpGE(own.common.count.sheet(key), 4, n), { exSpecialOrChain } = allBoolConditionals(key) as Any
    return registerDisc(key, entriesForDisc(key), [o.crit_dmg_.add(four(pc(30)))], [o.dazeInc_.add(four(pc(5)))],
      [t.sharp_dmg_.add(four(exSpecialOrChain.ifOn(cmpEq(char.specialty, 'stun', cmpGE(initial.crit_, 0.5, pc(8))))))])
  })(),
].flat()
const bool = (sheet: string, name: string) => ({ [name]: { sheet, name, type: 'bool' } }), num = (sheet: string, name: string, max: number) => ({ [name]: { sheet, name, type: 'num', int_only: true, min: 0, max } })

export const newData = [...agentData, ...gear] as Any[]
/** The effects that come and go. */
export const NEW_CONDITIONALS: Any = {
  DragonfireMirage: bool('DragonfireMirage', 'exSpecialUsed'), RequiemAraneae: num('RequiemAraneae', 'exSpecialStacks', 3),
  IridescentStarsong: { ...bool('IridescentStarsong', 'grantedShield'), ...num('IridescentStarsong', 'aftershocks', 2) }, BloodwingNocturne: bool('BloodwingNocturne', 'exSpecialOrChain'),
}
/** The hits that aren't an ability's own, as in zzz-kits.ts. */
export const NEW_EXTRA: Record<string, Any[]> = { Kafka: [...SURGES, ...POLARITY].map((name) => ({ name, q: 'anomalyDmg', attribute: 'electric', damageType1: 'disorder' })), Robin: [], Sunbringer: [] }
