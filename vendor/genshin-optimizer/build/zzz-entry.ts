// What the planner needs from Genshin Optimizer for Zenless Zone Zero: a squad's
// stats and the average damage, Daze and Anomaly Buildup of each hit.
import { usedNames, usedQ } from '@genshin-optimizer/game-opt/engine'
import { Calculator as Plain, calculation, compileTagMapKeys, compileTagMapValues, read } from '@genshin-optimizer/pando/engine'
import { allCharacterKeys, allDiscSetKeys, allWengineKeys } from '@genshin-optimizer/zzz/consts'
import { allStats } from '@genshin-optimizer/zzz/stats'
import { Calculator } from 'go:libs/zzz/formula/src/calculator'
import { data } from 'go:libs/zzz/formula/src/data'
import { fixedTags, queryTypes } from 'go:libs/zzz/formula/src/data/util'
import { conditionalEntries, enemy, enemyDebuff, own, ownBuff } from 'go:libs/zzz/formula/src/data/util'
import { conditionals as goConditionals, formulas as goFormulas } from 'go:libs/zzz/formula/src/meta'
import { charTagMapNodeEntries, discTagMapNodeEntries, teamData, wengineTagMapNodeEntries, withMember } from 'go:libs/zzz/formula/src/util'
import { EXTRA, WRITTEN, kitData as filled } from './zzz-kits'
import { NEW_CONDITIONALS, NEW_EXTRA, newData } from './zzz-new'

type Any = any
const DAMAGE = ['standardDmg', 'sheerDmg', 'sharpDmg', 'dazeBuildup', 'anomBuildup']
const kitData = [...(filled as Any[]), ...(newData as Any[])], extra: Any = { ...EXTRA, ...NEW_EXTRA }, conditionals: Any = { ...goConditionals, ...NEW_CONDITIONALS }
/** What Genshin Optimizer's own list of formulas would say about agents it doesn't have: { agent: { hit: { tag } } }. */
const formulas: Any = { ...goFormulas }
for (const { tag, value } of newData as Any[]) if (tag.qt === 'listing' && tag.q === 'formulas' && value.op === 'tag' && value.tag.name) {
  const all: Any = { ...value.tag, ...value.x[0]?.tag, sheet: tag.sheet }, list = (formulas[tag.sheet] ||= {})
  list[DAMAGE.includes(all.q) ? `${all.name}:${all.q}` : all.name] = { tag: all }
}
// The project's own keys, made again here because they have to know the names of the planner's kits too.
const keys = compileTagMapKeys([{ category: 'qt', values: queryTypes }, { category: 'q', values: usedQ }, undefined, ...Object.entries(fixedTags).map(([category, v]) => ({ category, values: new Set(v as Any) })), { category: 'name', values: usedNames }] as Any)
const values = compileTagMapValues(keys, [...data, ...(kitData as Any)])
const chars = allStats.char as Any

export const agents = allCharacterKeys as readonly string[]
export const engines = allWengineKeys as readonly string[]
export const sets = allDiscSetKeys as readonly string[]
/** Agents whose kit isn't Genshin Optimizer's but this planner's, see zzz-kits.ts. */
export const written = [...WRITTEN, ...Object.keys(NEW_EXTRA)]
export const agentData = (key: string) => chars[key]
/** The effects of an agent, W-Engine or disc set that come and go: { name: { type, max, list } }. */
export const effects = (key: string) => conditionals[key] || {}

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
/** A number that depends on Drive Discs still to be chosen, as the operation that gives it. `of` is what it works on. */
class Later { constructor(public op: string, public of: Any[], public ex?: Any) {} }
const isLater = (v: Any): v is Later => v instanceof Later
/** An operation on numbers and Laters. What is known already is worked out now. For a choice, the branches follow the `n` it depends on. */
function work(op: string, of: Any[], ex?: Any, n = 0): Any {
  if (op === 'unique') return of[0]
  if (branching[op]) {
    const on = of.slice(0, n), to = of.slice(n)
    if (!on.some(isLater)) return to[branching[op](on, ex)]
    return to.every((x) => x === to[0]) ? to[0] : new Later(op, of, { table: ex, n })
  }
  if (op === 'subscript') return isLater(of[0]) ? new Later(op, of, ex) : ex[of[0]]
  const later = of.filter(isLater)
  if (!later.length) return arithmetic[op](of)
  if (op === 'sumfrac') return new Later(op, of)
  const known = arithmetic[op](of.filter((x) => !isLater(x))), none = arithmetic[op]([])
  if (op === 'prod' && known === 0) return 0
  return known === none ? (later.length === 1 ? later[0] : new Later(op, later)) : new Later(op, [...later, known])
}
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
  get(node: Any) { const v = this.value(node, this.at); return isLater(v) ? v : Number(v) || 0 }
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
      case 'later': return n.ex
      case 'sum': case 'prod': case 'min': case 'max': case 'sumfrac': return work(n.op, n.x.map((x: Any) => this.value(x, at)))
      case 'thres': case 'match': case 'lookup': {
        const on = n.br.map((x: Any) => this.value(x, at))
        return on.some(isLater) ? work(n.op, [...on, ...n.x.map((x: Any) => this.value(x, at))], n.ex, on.length) : this.value(n.x[branching[n.op](on, n.ex)], at)
      }
      case 'subscript': return work('subscript', [this.value(n.br[0], at)], n.ex)
      case 'vtag': return at.tag[n.ex] ?? ''
      case 'tag': return this.value(n.x[0], this.move(at, n.tag))
      case 'dtag': return this.value(n.x[0], at.with(Object.fromEntries(n.br.map((x: Any, i: number) => [n.ex[i], this.value(x, at)]))))
      case 'read': {
        const to = this.move(at, n.tag), got = this.gather(to), ex = n.ex ?? (to.accu ??= defaultAccu(to.tag) ?? 'unique')
        return (got[ex] ??= work(ex, got.pre))
      }
    }
    throw new Error(`Unknown operation ${n.op}`)
  }
}
const tagged: Any = {}
/** What to read for each hit of an agent, with the extra hits of zzz-kits.ts. */
function hitTags(key: string) {
  if (tagged[key]) return tagged[key]
  const out: Any = {}
  for (const { tag } of Object.values<Any>(formulas[key])) if (DAMAGE.includes(tag.q) && !/(Dmg|daze|Buildup)Inst$/.test(tag.name)) (out[tag.name] ||= []).push(tag)
  for (const h of extra[key] || []) out[h.name] = [{ et: 'own', qt: 'formula', q: 'standardDmg', sheet: key, ...h }]
  return (tagged[key] = out)
}

/**
 * One squad at one moment.
 * Each member: { key, level, promotion, skills, core, mindscape, weapon: { key, level, modification, phase } | null, stats, sets, buffs }.
 * `conds` is [[sheet, owner, name, value]]. `enemy` is { def, res: { fire: 0.2 }, stun, defRed, dmgInc }.
 * The enemy is Stunned. Divide a hit's damage by its `stun` for one that isn't.
 * `times` is what the engine multiplied the hit's multiplier by.
 * Answers { key: { stats, initial, hits: { name: { damage, stun, daze, buildup, element, type, times } }, anomaly, disorder, vortex, abloom, anomalyBuff } }.
 */
function measure(members: Any[], { enemy: foe, conds = [], vortexes = false, daze = false, only }: Any): Any {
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
  return members.map((x) => {
    const me = calc.withTag({ src: x.key, dst: null } as Any), get = (node: Any) => me.get(node), d = chars[x.key], hits: Any[] = []
    const formula = (tag: Any) => get(read(tag, undefined))
    for (const [name, tags] of Object.entries<Any>(hitTags(x.key))) {
      if (only && !only(x.key, name)) continue
      hits.push([name, tags.map((t: Any) => {
        if (t.q === 'dazeBuildup') return { t, of: daze ? formula(t) : 0 }
        if (t.q === 'anomBuildup') return { t, of: formula(t) }
        const same = { name: t.name, attribute: t.attribute, damageType1: t.damageType1, damageType2: t.damageType2, skillType1: t.skillType1 }
        return { t, of: formula(t), times: get(own.dmg.mv_mult_.withTag(same as Any)), veil: get(own.final.veilVulnerabilityCap_.withTag(same as Any)), stun: get(own.dmg.stunned_mult_.withTag(same as Any)) }
      })])
    }
    const own_ = formulas[x.key], of = (name: string) => (own_[name] ? formula(own_[name].tag) : 0), vortex: Any = {}
    for (const name of Object.keys(own_)) if (name.startsWith('vortexDmgInst_') && vortexes) vortex[name.slice(14)] = of(name)
    const stats = (from: Any) => Object.fromEntries(STATS.map((k) => [k, get(from[k])]))
    return { key: x.key, stats: stats(own.final), stun: get(own.dmg.stunned_mult_.withTag({ attribute: d.attribute } as Any)), hits, vortex, sheer: of('sheerDmgInst'), standard: of('standardDmgInst'), anomaly: of('anomalyDmgInst'), abloom: of('abloomDmgInst'), anomalyBuff: get(own.final.buff_.withTag({ damageType1: 'anomaly' } as Any)),
      frost: of('disorderDmgInst_frost'), disorder: of(`disorderDmgInst_${d.attribute}`), initial: stats(own.initial) }
  })
}
/** squad()'s answer from measure()'s. `num` gives the number of each value. */
function finish(measured: Any[], num: (v: Any) => number): Any {
  const every = (o: Any) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, num(v)]))
  return Object.fromEntries(measured.map((x) => {
    const hits: Any = {}
    for (const [name, tags] of x.hits) {
      const h: Any = (hits[name] = { damage: 0, buildup: 0, stun: 1 })
      for (const { t, of, times, veil, stun } of tags) {
        if (t.q === 'dazeBuildup') h.daze = num(of)
        else if (t.q === 'anomBuildup') h.buildup = num(of)
        else {
          h.damage += num(of); h.element = t.attribute; h.type = t.damageType1; h.times = num(times) || 1
          // Some hits get the Stun DMG Multiplier even when the enemy isn't Stunned.
          if (!(num(veil) > 0)) h.stun = num(stun) || 1
        }
      }
    }
    return [x.key, { stats: every(x.stats), stun: num(x.stun) || 1, hits, vortex: every(x.vortex), plain: num(x.sheer) || num(x.standard), anomaly: num(x.anomaly), abloom: num(x.abloom), anomalyBuff: num(x.anomalyBuff), disorder: num(x.frost) || num(x.disorder), initial: every(x.initial) }]
  }))
}
export const squad = (members: Any[], options: Any) => finish(measure(members, options), (v) => v)

/** Every Later behind some values, each after the ones it works on. */
function inOrder(values: Later[]) {
  const seen = new Set<Later>(), out: Later[] = []
  const visit = (v: Later) => { if (seen.has(v)) return; seen.add(v); for (const x of v.of) if (isLater(x)) visit(x); out.push(v) }
  values.forEach(visit)
  return out
}
/**
 * The same squad with many different Drive Discs on one member, `who`. The formulas are
 * worked through once with the discs left open, which takes as long as a few calls of
 * squad(). `stats` and `sets` name what a disc may bring. The answer takes the set counts, and gives
 * a function from stats to what squad() would say, about a thousand times faster than squad().
 */
export function openSquad(members: Any[], options: Any, { who, stats, sets }: { who: string; stats: string[]; sets: string[] }) {
  const open = (kind: string, names: string[]) => Object.fromEntries(names.map((k) => [k, { op: 'later', ex: new Later(kind, [], k) }]))
  const count = open('set', sets)
  // A set's effects that come and go need four of its discs. Some sheets leave that check to whoever switches them on.
  const conds = options.conds.map(([sheet, owner, name, value]: Any) => [sheet, owner, name, owner === who && count[sheet] ? { op: 'later', ex: new Later('thres', [count[sheet].ex, 4, value, 0], { n: 2 }) } : value])
  const measured = measure(members.map((x) => (x.key === who ? { ...x, stats: open('stat', stats), sets: count } : x)), { ...options, conds })
  const found = new Set<Later>(), collect = (v: Any) => { if (isLater(v)) found.add(v); else if (v && typeof v === 'object') Object.values(v).forEach(collect) }
  collect(measured)
  const all = inOrder([...found])
  return (count: Record<string, number>) => {
    // With the set counts known, most of it is known too.
    const now = new Map<Later, Any>(), at = (v: Any) => (isLater(v) ? now.get(v) : v)
    for (const v of all) now.set(v, v.op === 'set' ? count[v.ex] || 0 : v.op === 'stat' ? v : branching[v.op] ? work(v.op, v.of.map(at), v.ex.table, v.ex.n) : work(v.op, v.of.map(at), v.ex))
    const left = inOrder([...found].map(at).filter(isLater)), place = new Map(left.map((v, i) => [v, i])), values: Any[] = Array(left.length)
    const steps = left.map((v) => ({ op: v.op, ex: v.ex, of: v.of.map((x) => (isLater(x) ? place.get(x)! : -1)), known: v.of.map((x) => (isLater(x) ? 0 : x)) }))
    const num = (v: Any) => { const x = at(v); return isLater(x) ? Number(values[place.get(x)!]) || 0 : Number(x) || 0 }
    return (given: Record<string, number>) => {
      for (let i = 0; i < steps.length; i++) {
        const { op, ex, of, known } = steps[i], n = of.length, get = (j: number) => (of[j] < 0 ? known[j] : values[of[j]])
        let v: Any
        switch (op) {
          case 'stat': v = given[ex] || 0; break
          case 'sum': v = 0; for (let j = 0; j < n; j++) v += get(j); break
          case 'prod': v = 1; for (let j = 0; j < n; j++) v *= get(j); break
          case 'min': v = Infinity; for (let j = 0; j < n; j++) v = Math.min(v, get(j)); break
          case 'max': v = -Infinity; for (let j = 0; j < n; j++) v = Math.max(v, get(j)); break
          case 'sumfrac': v = get(0) / (get(0) + get(1)); break
          case 'thres': v = get(get(0) >= get(1) ? 2 : 3); break
          case 'match': v = get(get(0) === get(1) ? 2 : 3); break
          case 'lookup': v = get(1 + (ex.table[get(0)] ?? 0)); break
          case 'subscript': v = ex[get(0)]; break
          default: throw new Error(`Unknown operation ${op}`)
        }
        values[i] = v
      }
      return finish(measured, num)
    }
  }
}
/** Every hit's name of an agent, such as "BasicAttackLeap_0". */
export const hitNames = (key: string) => Object.values(chars[key].skillParams).flatMap((a: Any) => Object.entries<Any[]>(a).flatMap(([n, list]) => list.map((_, i) => `${n}_${i}`)))
