// What the planner needs from Genshin Optimizer: a squad's stats and the average
// damage of each hit. No page code is used.
import { allStats } from '@genshin-optimizer/gi/stats'
import {
  allArtifactData, getArtSheet, getCharSheet, getWeaponSheet, reactionData, resonanceData,
} from '@genshin-optimizer/gi/sheets'
import { uiDataForTeam } from '@genshin-optimizer/gi/uidata'
import {
  common, dataObjForArtifact, dataObjForCharacterNew, dataObjForWeapon, input, mergeData,
} from '@genshin-optimizer/gi/wr'

type Hit = { path: string; times: number; name?: any; suffix?: string }
type Cond = { path: string[]; states: { key: string; name?: any; times: any[] }[]; team: boolean; name?: any; where: string }

const label = (x: any): any =>
  typeof x === 'string' ? x : x?.props?.key18 ? { ns: x.props.ns, key: x.props.key18, values: x.props.values }
    : x?.props?.children ? [x.props.children].flat().map(label).filter(Boolean) : undefined
const ART_SETS = [2, 4] as const

/** Every damage line and condition of a character, weapon or artifact set, as its page lists them. */
export function describe(kind: 'char' | 'weapon' | 'artifact', key: string) {
  const s: any = kind === 'char' ? getCharSheet(key as any, 'F') : kind === 'weapon' ? getWeaponSheet(key as any) : getArtSheet(key as any)
  if (!s) return null
  const at = new Map<any, string>()
  for (const [a, sub] of Object.entries<any>(s.data.display || {})) for (const [b, node] of Object.entries<any>(sub)) at.set(node, `${a}.${b}`)
  const sections: [string, any[]][] =
    kind === 'char' ? Object.entries<any>(s.sheet).map(([k, v]) => [k, v?.sections || []])
      : kind === 'weapon' ? [['weapon', s.sheet.document || []]]
        : ART_SETS.map((n) => [`${n}`, s.setEffectDocument(n) || []])
  const hits: Hit[] = [], conds: Cond[] = [], times: any[] = []
  const fields = (list: any[], into: any[]) => {
    for (const f of list || []) {
      const node = f?.node
      if (node) {
        const path = at.get(node), info = node.info || {}
        if (path) hits.push({ path, times: info.multi || 1, name: label(info.name), suffix: typeof info.textSuffix === 'string' ? info.textSuffix : undefined })
      } else if (f && typeof f.value !== 'function') into.push([label(f.text), f.value, f.unit])
    }
  }
  for (const [where, docs] of sections)
    for (const d of docs) {
      if (d.fields) fields(d.fields, times)
      const many = d.states && !d.path
      if (d.states && d.path && typeof d.states === 'object')
        conds.push({ path: d.path, team: !!d.teamBuff, name: label(d.name), where,
          states: Object.entries<any>(d.states).map(([k, v]) => { const t: any[] = []; fields(v.fields, t); return { key: k, name: label(v.name), times: t } }) })
      else if (many && typeof d.states === 'object')
        for (const [, v] of Object.entries<any>(d.states))
          if (v?.path) { const t: any[] = []; fields(v.fields, t); conds.push({ path: v.path, team: !!d.teamBuff, name: label(v.name), where, states: [{ key: v.key || 'on', times: t }] }) }
      else if (typeof d.states === 'function') conds.push({ path: d.path, team: !!d.teamBuff, name: label(d.name), where, states: [] })
    }
  return { hits, conds, times }
}

export const stats = allStats as any
export const has = (key: string) => !!getCharSheet(key as any, 'F')
export const hasWeapon = (key: string) => !!getWeaponSheet(key as any)

const STATS = ['hp', 'atk', 'def', 'eleMas', 'enerRech_', 'critRate_', 'critDMG_'] as const

/**
 * One squad at one moment. `conds` is { source: { condition: state } } for the whole squad,
 * `enemy` is { level, res: { cryo: 10, ... } } in percent.
 * Each member: { key, level, ascension, constellation, talent, weapon, artifacts, reaction?, infusion?, conds?, bonus? }.
 * `active` is who is on the field. Answers { key: { stats, hits: { path: { value, element } } } }.
 */
export function squad(members: any[], options: { active: string; enemy: any; conds?: any }) {
  const out = compute(members, options)
  return Object.fromEntries(members.map((m) => {
    const ui = out[m.key].target, hits: any = {}
    for (const [a, sub] of Object.entries<any>(ui.getDisplay())) {
      if (a === 'basic') continue
      for (const [b, n] of Object.entries<any>(sub)) if (n && !n.isEmpty && typeof n.value === 'number') hits[`${a}.${b}`] = { value: n.value, element: n.info?.variant }
    }
    return [m.key, { stats: Object.fromEntries(STATS.map((k) => [k, ui.get((input.total as any)[k]).value])), hits }]
  }))
}
function compute(members: any[], { active, enemy, conds = {} }: { active: string; enemy: any; conds?: any }) {
  const enemyOverride: any = { enemyLevel: enemy.level, enemyDefRed_: enemy.defRed, enemyDefIgn_: enemy.defIgn }
  for (const [el, v] of Object.entries(enemy.res || {})) enemyOverride[`${el}_enemyRes_`] = v
  const team = Object.fromEntries(members.map((m) => {
    const char = getCharSheet(m.key, 'F') as any, weapon = getWeaponSheet(m.weapon.key) as any
    const sheets = mergeData([char.data, weapon.data, allArtifactData])
    return [m.key, [
      ...m.artifacts.map((a: any) => dataObjForArtifact(a)),
      dataObjForCharacterNew({
        level: m.level, constellation: m.constellation, ascension: m.ascension, talent: m.talent,
        infusionAura: m.infusion, customMultiTargets: [], conditional: merge(conds, m.conds), bonusStats: m.bonus || {},
        enemyOverride, hitMode: 'avgHit', reaction: m.reaction,
      } as any),
      dataObjForWeapon({ id: 'w', ...m.weapon }), sheets, common, resonanceData, reactionData,
    ]]
  }))
  return uiDataForTeam(team as any, 'F', active as any) as any
}
/** How many levels a character's constellations add to [auto, skill, burst]. */
export function talentBoosts(key: string, constellation: number) {
  const member = { key, level: 90, ascension: 6, constellation, talent: { auto: 1, skill: 1, burst: 1 }, weapon: { key: 'DullBlade', level: 1, ascension: 0, refinement: 1 }, artifacts: [] }
  const ui = compute([member], { active: key, enemy: { level: 90 } })[key].target
  return (['auto', 'skill', 'burst'] as const).map((k) => ui.get((input.total as any)[k]).value - 1)
}
const merge = (a: any, b: any) => {
  const out: any = {}
  for (const part of [a, b]) for (const [k, v] of Object.entries<any>(part || {})) out[k] = { ...out[k], ...v }
  return out
}
