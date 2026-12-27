// What the planner needs from Genshin Optimizer for Zenless Zone Zero: a squad's
// stats and the average damage, Daze and Anomaly Buildup of each hit.
import { Calculator as Plain, compileTagMapValues, read } from '@genshin-optimizer/pando/engine'
import { allCharacterKeys, allDiscSetKeys, allWengineKeys } from '@genshin-optimizer/zzz/consts'
import { allStats } from '@genshin-optimizer/zzz/stats'
import { Calculator } from 'go:libs/zzz/formula/src/calculator'
import { data, keys } from 'go:libs/zzz/formula/src/data'
import { conditionalEntries, enemy, enemyDebuff, own, ownBuff } from 'go:libs/zzz/formula/src/data/util'
import { conditionals, formulas } from 'go:libs/zzz/formula/src/meta'
import { charTagMapNodeEntries, discTagMapNodeEntries, teamData, wengineTagMapNodeEntries, withMember } from 'go:libs/zzz/formula/src/util'
import { EXTRA, WRITTEN, kitData } from './zzz-kits'

type Any = any
const values = compileTagMapValues(keys, [...data, ...(kitData as Any)])
const chars = allStats.char as Any

export const agents = allCharacterKeys as readonly string[]
export const engines = allWengineKeys as readonly string[]
export const sets = allDiscSetKeys as readonly string[]
/** Agents whose kit isn't Genshin Optimizer's but this planner's, see zzz-kits.ts. */
export const written = WRITTEN
export const agentData = (key: string) => chars[key]
/** The effects of an agent, W-Engine or disc set that come and go: { name: { type, max, list } }. */
export const effects = (key: string) => (conditionals as Any)[key] || {}

const STATS = ['hp', 'atk', 'def', 'impact', 'crit_', 'crit_dmg_', 'enerRegen', 'anomProf', 'anomMas', 'pen_', 'sheerForce'] as const
/** The project's own calculator also records how each number came about, which the planner doesn't show. */
class Fast extends Plain<Any> { override defaultAccu(tag: Any) { return Calculator.prototype.defaultAccu.call(this, tag) } }
const DAMAGE = ['standardDmg', 'sheerDmg', 'sharpDmg', 'dazeBuildup', 'anomBuildup'], tagged: Any = {}
/** What to read for each hit of an agent, with the extra hits of zzz-kits.ts. */
function hitTags(key: string) {
  if (tagged[key]) return tagged[key]
  const out: Any = {}
  for (const { tag } of Object.values<Any>((formulas as Any)[key])) if (DAMAGE.includes(tag.q) && !/(Dmg|daze|Buildup)Inst$/.test(tag.name)) (out[tag.name] ||= []).push(tag)
  for (const h of EXTRA[key] || []) out[h.name] = [{ et: 'own', qt: 'formula', q: 'standardDmg', sheet: key, ...h }]
  return (tagged[key] = out)
}

/**
 * One squad at one moment.
 * Each member: { key, level, promotion, skills, core, mindscape, weapon: { key, level, modification, phase } | null, stats, sets, buffs }.
 * `conds` is [[sheet, owner, name, value]]. `enemy` is { def, res: { fire: 0.2 }, stun, defRed, dmgInc }.
 * The enemy is Stunned. Divide a hit's damage by its `stun` for one that isn't.
 * `times` is what the engine multiplied the hit's multiplier by.
 * Answers { key: { stats, initial, hits: { name: { damage, stun, daze, buildup, element, type, times } }, anomaly, disorder, vortex, abloom } }.
 */
export function squad(members: Any[], { enemy: foe, conds = [], vortexes = false, daze = false, only }: Any) {
  const names = members.map((x) => x.key)
  const entries: Any[] = [
    ...teamData(names),
    ...members.flatMap((x) => withMember(x.key,
      ...charTagMapNodeEntries({ key: x.key, level: x.level, promotion: x.promotion, ...x.skills, core: x.core, mindscape: x.mindscape, potential: 0 }),
      ...wengineTagMapNodeEntries(x.weapon || undefined),
      ...discTagMapNodeEntries(x.stats, x.sets),
      ...Object.entries(x.buffs || {}).flatMap(([k, v]) => { const [, stat, el, type] = /^(\w+)(?:\.(\w+))?(?::(\w+))?$/.exec(k) as Any, all = (ownBuff.combat as Any)[stat], node = el ? all[el] : all; return type ? node.addWithDmgType(type, v) : node.add(v) }),
    )),
    own.common.critMode.add('avg'),
    enemy.common.def.add(foe.def), enemyDebuff.common.stun_.add(foe.stun), enemyDebuff.common.unstun_.add(1),
    enemyDebuff.common.defRed_.add(foe.defRed || 0), enemyDebuff.common.dmgInc_.add(foe.dmgInc || 0),
    ...['electric', 'fire', 'ice', 'physical', 'ether', 'wind', 'lumiflux'].map((el) => (enemy.common.res_ as Any)[el].add(foe.res?.[el] || 0)),
    ...names.map((k) => conditionalEntries('enemy' as Any, k, null)('isStunned', 1)),
    ...conds.flatMap(([sheet, owner, name, value]: Any) => conditionalEntries(sheet, owner, null)(name, value)),
  ].flat()
  const calc = new Fast(keys, values, compileTagMapValues(keys, entries))
  return Object.fromEntries(members.map((x) => {
    const me = calc.withTag({ src: x.key, dst: null } as Any), get = (node: Any) => Number(me.compute(node).val) || 0, d = chars[x.key], hits: Any = {}
    const formula = (tag: Any) => get(read(tag, undefined))
    for (const [name, tags] of Object.entries<Any>(hitTags(x.key))) {
      if (only && !only(x.key, name)) continue
      const h: Any = (hits[name] = { damage: 0, buildup: 0, stun: 1 })
      for (const t of tags) {
        if (t.q === 'dazeBuildup') h.daze = daze ? formula(t) : 0
        else if (t.q === 'anomBuildup') h.buildup = formula(t)
        else {
          h.damage += formula(t); h.element = t.attribute; h.type = t.damageType1
          const same = { name: t.name, attribute: t.attribute, damageType1: t.damageType1, damageType2: t.damageType2, skillType1: t.skillType1 }
          h.times = get(own.dmg.mv_mult_.withTag(same as Any)) || 1
          // Some hits get the Stun DMG Multiplier even when the enemy isn't Stunned.
          if (!(get(own.final.veilVulnerabilityCap_.withTag(same as Any)) > 0)) h.stun = get(own.dmg.stunned_mult_.withTag(same as Any)) || 1
        }
      }
    }
    const own_ = (formulas as Any)[x.key], of = (name: string) => (own_[name] ? formula(own_[name].tag) : 0), vortex: Any = {}
    for (const name of Object.keys(own_)) if (name.startsWith('vortexDmgInst_') && vortexes) vortex[name.slice(14)] = of(name)
    const final = Object.fromEntries(STATS.map((k) => [k, get((own.final as Any)[k])]))
    return [x.key, { stats: final, stun: get(own.dmg.stunned_mult_.withTag({ attribute: d.attribute } as Any)) || 1, hits, vortex, plain: of('sheerDmgInst') || of('standardDmgInst'), anomaly: of('anomalyDmgInst'), abloom: of('abloomDmgInst'),
      disorder: of('disorderDmgInst_frost') || of(`disorderDmgInst_${d.attribute}`), initial: Object.fromEntries(STATS.map((k) => [k, get((own.initial as Any)[k])])) }]
  }))
}
/** Every hit's name of an agent, such as "BasicAttackLeap_0". */
export const hitNames = (key: string) => Object.values(chars[key].skillParams).flatMap((a: Any) => Object.entries<Any[]>(a).flatMap(([n, list]) => list.map((_, i) => `${n}_${i}`)))
