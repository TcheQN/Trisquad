// What the planner needs from Genshin Optimizer for Zenless Zone Zero: a squad's
// stats and the average damage, Daze and Anomaly Buildup of each hit.
import { Calculator as Plain, calculation, compileTagMapValues, read } from '@genshin-optimizer/pando/engine'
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
const { arithmetic, branching } = calculation as Any, defaultAccu = Calculator.prototype.defaultAccu as (tag: Any) => string
/** The game's formulas, sorted once for every squad. */
const fixed: Any = (new Plain<Any>(keys, values) as Any).nodes
/** The parts of a tag that say which hit it is. Most numbers, such as ATK, are the same for all of them. */
const HIT = ['attribute', 'damageType1', 'damageType2', 'skillType1', 'name']
const bitsOf = (tag: Any) => HIT.reduce((n, k, i) => (tag && tag[k] !== undefined ? n | (1 << i) : n), 0)
/** What makes a difference to a number: for each part of HIT the values its formulas ask for. "*" is any value. */
type Asks = Set<string>[]
const nothing = (): Asks => HIT.map(() => new Set())
/**
 * For each number ("qt q"), what its own formulas ask for, and which numbers they read:
 * { "qt q": the parts of HIT that such a read sets itself, as bits }. "qt *" is for every q, and
 * `all` is what formulas for any number ask for.
 */
function looks(entries: Any[]) {
  const asks = new Map<string, Asks>(), reads = new Map<string, [string, number][]>(), all = nothing()
  for (const { tag, value } of entries) {
    const own = tag.qt ? `${tag.qt} ${tag.q || '*'}` : ''
    if (own && !asks.has(own)) { asks.set(own, nothing()); reads.set(own, []) }
    const mine = own ? asks.get(own)! : all, any = () => mine.forEach((x) => x.add('*'))
    HIT.forEach((k, i) => { if (tag[k] != null) mine[i].add(tag[k]) })
    const walk = (n: Any, qt: Any, q: Any, set: number) => {
      if (n.op === 'vtag') { const i = HIT.indexOf(n.ex); if (i >= 0) { if (!(set & (1 << i))) mine[i].add('*') } else if (n.ex === 'q' || n.ex === 'qt') any() }
      if (n.tag) { qt = n.tag.qt ?? qt; q = n.tag.q ?? q; set |= bitsOf(n.tag) }
      if (n.op === 'dtag' && n.ex.some((k: string) => k === 'q' || k === 'qt')) any()
      if (n.op === 'read' || n.op === 'reread') { if (own) reads.get(own)!.push([`${qt} ${q || '*'}`, set]); else if (n.tag.qt || n.tag.q) any() }
      for (const x of [...(n.x || []), ...(n.br || [])]) walk(x, qt, q, set)
    }
    walk(value, tag.qt, tag.q, 0)
  }
  return { asks, reads, all }
}
// teamData() passes numbers between members, in the same way for every squad.
const general = looks([...data, ...(kitData as Any), ...teamData(['Ellen', 'Lycaon', 'Soukaku'])])
const forAny = (k: string) => `${k.split(' ')[0]} *`
/** Every number that one reads, directly or not, each with the parts of HIT set on the way. */
const reach = new Map<string, [string, number][]>()
function reached(from: string) {
  let out = reach.get(from)
  if (!out) {
    const seen = new Set([`${from}|0`])
    out = [[from, 0]]
    for (const [k, set] of out) for (const [on, more] of [...(general.reads.get(k) || []), ...(general.reads.get(forAny(k)) || [])]) { const to = on.replace('*', k.split(' ')[1]), id = `${to}|${set | more}`; if (!seen.has(id)) { seen.add(id); out.push([to, set | more]) } }
    reach.set(from, out)
  }
  return out
}
function gathered(from: string, { asks, all }: Any): Asks {
  const out: Asks = all.map((x: Any) => new Set(x))
  for (const [k, set] of reached(from)) for (const at of [k, forAny(k)]) asks.get(at)?.forEach((x: Any, i: number) => { if (!(set & (1 << i))) for (const v of x) out[i].add(v) })
  return out
}
const usual = new Map<string, Asks>()
/** Every tag met so far, with the formulas that fit it. The squads that follow use it again. */
let tags = new Plain<Any>(keys).cache as Any, met = 0
/** The same answers as the project's own calculator, which also records how each number came about. This one is several times faster. */
class Fast {
  own: Any; done = new Map<Any, Any>(); at: Any; more: Any; keep = new Map<string, Asks[]>()
  constructor(entries: Any[]) {
    if (met > 150000) { tags = new Plain<Any>(keys).cache; met = 0 }
    this.own = (new Plain<Any>(keys, compileTagMapValues(keys, entries)) as Any).nodes
    this.more = looks(entries)
    this.at = tags
  }
  withTag(tag: Any): Fast { return Object.assign(Object.create(Fast.prototype), this, { at: this.at.with(tag) }) }
  get(node: Any) { return Number(this.value(node, this.at)) || 0 }
  /** The tag `at` with the changes of `tag`, which is one of the formulas' own objects. */
  move(at: Any, tag: Any) {
    const known = (at.next ||= new WeakMap())
    let to = known.get(tag)
    if (!to) known.set(tag, (to = at.with(tag)))
    return to
  }
  /** The tag without the parts of HIT that can't matter to its number, so that the number is worked out once. */
  plain(at: Any) {
    const { qt, q } = at.tag
    if (!qt || !q) return at
    const key = (at.key ??= `${qt} ${q}`)
    let mine = this.keep.get(key)
    if (!mine) {
      if (!usual.has(key)) usual.set(key, gathered(key, general))
      this.keep.set(key, (mine = [usual.get(key)!, gathered(key, this.more)]))
    }
    let drop = 0
    for (let i = 0; i < HIT.length; i++) { const v = at.tag[HIT[i]]; if (v !== undefined && !mine.some((x) => x[i].has(v) || x[i].has('*'))) drop |= 1 << i }
    return drop ? ((at.plain ||= [])[drop] ||= at.with(Object.fromEntries(HIT.filter((_, i) => drop & (1 << i)).map((k) => [k, null])))) : at
  }
  gather(at: Any): Any {
    at = this.plain(at)
    let got = this.done.get(at)
    if (got) return got
    if (!at.fits) { at.fits = fixed.entries(at.id); met++ }
    const pre: Any[] = []
    for (const list of [at.fits, this.own.entries(at.id)]) for (const { value: n } of list) {
      if (n.op === 'reread') pre.push(...this.gather(this.move(at, n.tag)).pre)
      else pre.push(this.value(n, at))
    }
    this.done.set(at, (got = { pre }))
    return got
  }
  value(n: Any, at: Any): Any {
    switch (n.op) {
      case 'const': return n.ex
      case 'sum': case 'prod': case 'min': case 'max': case 'sumfrac': return arithmetic[n.op](n.x.map((x: Any) => this.value(x, at)))
      case 'thres': case 'match': case 'lookup': return this.value(n.x[branching[n.op](n.br.map((x: Any) => this.value(x, at)), n.ex)], at)
      case 'subscript': return n.ex[this.value(n.br[0], at)]
      case 'vtag': return at.tag[n.ex] ?? ''
      case 'tag': return this.value(n.x[0], this.move(at, n.tag))
      case 'dtag': return this.value(n.x[0], at.with(Object.fromEntries(n.br.map((x: Any, i: number) => [n.ex[i], this.value(x, at)]))))
      case 'read': {
        const to = this.move(at, n.tag), got = this.gather(to), ex = n.ex ?? (to.accu ??= defaultAccu(to.tag) ?? 'unique')
        return (got[ex] ??= arithmetic[ex](got.pre))
      }
    }
    throw new Error(`Unknown operation ${n.op}`)
  }
}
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
  const calc = new Fast(entries)
  return Object.fromEntries(members.map((x) => {
    const me = calc.withTag({ src: x.key, dst: null } as Any), get = (node: Any) => me.get(node), d = chars[x.key], hits: Any = {}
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
