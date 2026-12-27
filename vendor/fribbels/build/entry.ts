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

const relicsOf = (relics: any[] = [], extra: [string, number][] = []) => {
  const out: any = {}
  for (const part of PARTS) out[part] = { set: '', condensedStats: [] }
  for (const r of relics) out[r.part] = { set: r.set, condensedStats: r.stats.map(([s, v]: any) => [KEY[s], v]) }
  for (const [s, v] of extra) out.Head.condensedStats.push([KEY[s], v])
  return out
}
const formOf = (m: any, teammate: boolean) => generateFullDefaultForm(m.id, m.cone ?? undefined, m.eidolon ?? 0, m.rank ?? 1, teammate,
  m.ex ? (getCharacterConfig(m.id) as any)?.supportedExFlags ?? 0 : 0) as any
const teamSets = (m: any) => calculateTeammateSets(
  { id: m.id, equipped: Object.fromEntries((m.relics || []).map((r: any) => [r.part, r.part])) } as any,
  Object.fromEntries((m.relics || []).map((r: any) => [r.part, { set: r.set }])) as any)

/**
 * Everything about a fight that doesn't depend on the relics worn, so many
 * relic sets can be tried on it with run().
 * member, teammates: { id, eidolon, ex, cone, rank, relics, combat }. enemy: { level, count, weak, broken }.
 * buffs: { BOOST, VULNERABILITY, RES_PEN, DEF_PEN }. typed: [{ key, value, damageType }], where 0 is every type.
 */
export function prepare(member: any, teammates: any[] = [], enemy: any = {}, buffs: any = {}, typed: any[] = []) {
  const form = formOf(member, false)
  teammates.slice(0, 3).forEach((m, i) => {
    const t = formOf(m, true)
    Object.assign(t, teamSets(m))
    // Buffs that grow with the teammate's own stats use the real ones when known.
    for (const [k, v] of Object.entries(t.characterConditionals)) if (k in OWN && typeof v === 'number' && m.combat?.[k] > 0) t.characterConditionals[k] = m.combat[k]
    form[`teammate${i}`] = t
  })
  form.enemyLevel = enemy.level ?? 95
  form.enemyCount = enemy.count ?? 1
  form.enemyElementalWeak = enemy.weak ?? true
  form.enemyWeaknessBroken = !!enemy.broken
  Object.assign(form.combatBuffs, buffs)
  form.typedBuffs = typed
  const turns = form.comboTurnAbilities.filter((t: string) => /^(END|WHOLE)_/.test(t)).length
  return { context: generateContext(form), turns: turns || 1 }
}

/** relics: [{ part, set, stats: [[stat, value]] }]. extra: stats to add on top. brief: only the total, SPD and Energy Regen. */
export function run({ context }: any, relics: any[], extra: [string, number][] = [], brief = false) {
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
