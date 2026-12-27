// A small, plain-data interface to the damage engine of Fribbels' HSR Optimizer.
import { Sets, Stats } from 'lib/constants/constants'
import { getCharacterConfig } from 'lib/conditionals/resolver/characterConfigRegistry'
import { generateContext } from 'lib/optimization/context/calculateContext'
import { BasicStatsArrayCore } from 'lib/optimization/basicStatsArray'
import { GlobalRegister, StatKey } from 'lib/optimization/engine/config/keys'
import { calculateTeammateSets } from 'lib/optimization/teammateSetUtils'
import { simulateBuild } from 'lib/simulations/simulateBuild'
import { generateFullDefaultForm } from 'lib/simulations/utils/benchmarkForm'
import { getGameMetadata } from 'lib/state/gameMetadata'
import { LightConeConditionalsResolver } from 'lib/conditionals/resolver/lightConeConditionalsResolver'
import { useLevels } from './levels'
import { Metadata } from 'lib/state/metadataInitializer'

Metadata.initialize()

const PARTS = ['Head', 'Hands', 'Body', 'Feet', 'PlanarSphere', 'LinkRope']
// The order the engine keeps relic stats in.
const STATS: string[] = [Stats.HP_P, Stats.ATK_P, Stats.DEF_P, Stats.SPD_P, Stats.HP, Stats.ATK, Stats.DEF, Stats.SPD, Stats.CR, Stats.CD, Stats.EHR, Stats.RES, Stats.BE, Stats.ERR, Stats.OHB,
  Stats.Physical_DMG, Stats.Fire_DMG, Stats.Ice_DMG, Stats.Lightning_DMG, Stats.Wind_DMG, Stats.Quantum_DMG, Stats.Imaginary_DMG, Stats.Elation]
const KEY = Object.fromEntries(STATS.map((s, i) => [s, i]))
const OWN: Record<string, number> = { teammateHPValue: StatKey.HP, teammateATKValue: StatKey.ATK, teammateCDValue: StatKey.CD, teammateBeValue: StatKey.BE, teammateSPDValue: StatKey.SPD, teammateElationValue: StatKey.ELATION }

const db = () => getGameMetadata() as any
export const setNames: string[] = Object.values(Sets)
export const statNames = STATS
/** The version of a character the game uses now: some were reworked and have a second entry. */
export const currentId = (id: string) => (db().characters[`${id}b1`] ? `${id}b1` : db().characters[id] ? String(id) : null)
export const knowsCone = (id: string) => !!db().lightCones[id]

/** Released on 23 December 2026, but the optimizer's data still marks them as upcoming. */
const OUT_NOW = ['23066', '23067']
/** Light cones the game has now, as { id, name, path, rarity }. */
export const cones = () => Object.values(db().lightCones).filter((c: any) => !c.unreleased || OUT_NOW.includes(String(c.id))).map(({ id, name, path, rarity }: any) => ({ id: String(id), name, path, rarity }))
export const pathOf = (id: string) => db().characters[id]?.path
/** Minor traces of a character, as [{ point, stat, value }]. `point` is the last three digits of the trace's number. */
export function minorTraces(id: string) {
  const out: any[] = [], walk = (list: any[] = []) => list.forEach((t) => { out.push({ point: String(t.id).slice(-3), stat: t.stat, value: t.value }); walk(t.children) })
  walk(db().characters[id]?.traceTree)
  return out
}

// Base stats at a level, as a share of level 80. One rule fits every character and one every light cone.
const share = (level: number, step: number, promotions: number[]) => {
  const at = (l: number) => 1 + promotions[l <= 20 ? 0 : Math.min(6, Math.ceil((l - 20) / 10))] + step * (l - 1)
  return at(Math.max(1, Math.min(80, level))) / at(80)
}
const CHARACTER = [0, 0.4, 0.8, 1.2, 1.6, 2, 2.4], CONE = [0, 1.2, 2.8, 4.4, 6, 7.6, 9.2]
const scaled = (stats: any, by: number) => ({ ...stats, HP: stats.HP * by, ATK: stats.ATK * by, DEF: stats.DEF * by })
/** Runs `work` with the member's own level, light cone level and unlocked minor traces. */
function asLevelled<T>(m: any, work: () => T): T {
  const c = db().characters[m.id], l = db().lightCones[m.cone], was = [c.stats, c.traces, l?.stats]
  const missing = m.missing || []
  if (m.level < 80) c.stats = scaled(c.stats, share(m.level, 0.05, CHARACTER))
  if (missing.length) {
    c.traces = { ...c.traces }
    for (const t of minorTraces(m.id)) if (missing.includes(t.point)) c.traces[t.stat] -= t.value
  }
  if (l && m.coneLevel < 80) l.stats = scaled(l.stats, share(m.coneLevel, 0.15, CONE))
  try { return work() } finally { c.stats = was[0]; c.traces = was[1]; if (l) l.stats = was[2] }
}

const relicsOf = (relics: any[] = [], extra: [string, number][] = []) => {
  const out: any = {}
  for (const part of PARTS) out[part] = { set: '', condensedStats: [] }
  for (const r of relics) out[r.part] = { set: r.set, condensedStats: r.stats.map(([s, v]: any) => [KEY[s], v]) }
  for (const [s, v] of extra) out.Head.condensedStats.push([KEY[s], v])
  return out
}
const formOf = (m: any, teammate: boolean) => {
  const form = generateFullDefaultForm(m.id, m.cone ?? undefined, m.eidolon ?? 0, m.rank ?? 1, teammate,
    m.ex ? (getCharacterConfig(m.id) as any)?.supportedExFlags ?? 0 : 0) as any
  if (m.idle && m.cone) form.lightConeConditionals = switchedOff(m, form.lightConeConditionals)
  return form
}
/** A light cone's situational effects at their lowest: switches off, stacks at the minimum. */
function switchedOff(m: any, values: any) {
  const c = db().characters[m.id], l = db().lightCones[m.cone]
  const controller = LightConeConditionalsResolver.get({ lightCone: m.cone, lightConeSuperimposition: m.rank ?? 1, lightConePath: l.path, path: c.path, element: c.element, characterId: m.id, baseEnergy: c.max_sp } as any) as any
  const items = Object.fromEntries([...(controller.content?.() ?? []), ...(controller.teammateContent?.() ?? [])].map((x: any) => [x.id, x]))
  const lowest = (k: string) => items[k]?.min ?? Math.min(...(items[k]?.options?.map((o: any) => Number(o.value)) ?? [0]))
  return Object.fromEntries(Object.entries(values).map(([k, v]) => [k, typeof v === 'boolean' ? false : typeof v === 'number' ? lowest(k) : v]))
}
const teamSets = (m: any) => calculateTeammateSets(
  { id: m.id, equipped: Object.fromEntries((m.relics || []).map((r: any) => [r.part, r.part])) } as any,
  Object.fromEntries((m.relics || []).map((r: any) => [r.part, { set: r.set }])) as any)

/**
 * Everything about a fight that doesn't depend on the relics worn, so many
 * relic sets can be tried on it with run().
 * member, teammates: { id, eidolon, ex, cone, rank, relics, combat }, and when known
 * skills: { basic, skill, ult, talent, memoSkill, memoTalent, elationSkill } without eidolon levels.
 * member also takes level, coneLevel and missing (minor traces not unlocked). Left out, all count as maxed.
 * idle: the light cone's situational effects are off.
 * enemy: { level, count, weak, broken }.
 * buffs: { BOOST, VULNERABILITY, RES_PEN, DEF_PEN }. typed: [{ key, value, damageType }], where 0 is every type.
 */
export function prepare(member: any, teammates: any[] = [], enemy: any = {}, buffs: any = {}, typed: any[] = []) {
  const levels = Object.fromEntries([...teammates.slice(0, 3), member].map((m) => [m.id, m.skills]))
  useLevels(levels)
  const form = formOf(member, false)
  teammates.slice(0, 3).forEach((m, i) => {
    const t = formOf(m, true)
    Object.assign(t, teamSets(m))
    // Buffs that grow with the teammate's own stats use the real ones when known.
    for (const [k, v] of Object.entries(t.characterConditionals)) if (k in OWN && typeof v === 'number' && m.combat?.[k] > 0) t.characterConditionals[k] = m.combat[k]
    form[`teammate${i}`] = t
  })
  // The engine's own level is always 80. A higher enemy level gives the same DEF ratio as a lower own level.
  form.enemyLevel = member.level < 80 ? ((enemy.level ?? 95) + 20) * 100 / (member.level + 20) - 20 : enemy.level ?? 95
  form.enemyCount = enemy.count ?? 1
  form.enemyElementalWeak = enemy.weak ?? true
  form.enemyWeaknessBroken = !!enemy.broken
  Object.assign(form.combatBuffs, buffs)
  form.typedBuffs = typed
  const turns = form.comboTurnAbilities.filter((t: string) => /^(END|WHOLE)_/.test(t)).length
  return { context: asLevelled(member, () => generateContext(form)), turns: turns || 1, levels }
}

/** relics: [{ part, set, stats: [[stat, value]] }]. extra: stats to add on top. brief: only the total, SPD and Energy Regen. */
export function run({ context, levels }: any, relics: any[], extra: [string, number][] = [], brief = false) {
  useLevels(levels)
  const c = new BasicStatsArrayCore(false)
  const r = simulateBuild(relicsOf(relics, extra), context, c, null, false, 0, brief) as any
  const combo = r.x.getGlobalRegisterValue(GlobalRegister.COMBO_DMG)
  if (brief) return { combo, speed: (c as any).a[KEY[Stats.SPD]], energy: (c as any).a[KEY[Stats.ERR]] }
  const a = r.x.a
  return {
    combo,
    steps: r.rotationDamage.filter((s: any) => s.actionType !== 'NULL').map((s: any) => ({ type: s.actionType, damage: s.damage })),
    actions: r.actionDamage,
    basic: Object.fromEntries(STATS.map((s, i) => [s, (c as any).a[i]])),
    combat: Object.fromEntries(Object.entries(OWN).map(([k, i]) => [k, a[i as number]])),
  }
}
