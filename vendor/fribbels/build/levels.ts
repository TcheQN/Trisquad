// Skill levels for the damage engine. The optimizer counts every skill as fully
// levelled and only knows two values for each number: at the highest level, and
// with the levels an eidolon adds. The game raises nearly all numbers along the
// same curves, so those two values give the ones at lower levels too.
// Checked against every skill in github.com/Mar-7th/StarRailRes. Healing and
// shields of some other characters follow curves that aren't here, as damage doesn't use them.

/** How many "one level above the highest" steps a number lies below its highest, from level 1. */
const TEN = [5, 4.5, 4, 3.5, 3, 2.5, 1.875, 1.25, 0.625, 0, -0.5, -1]
const SIX = [5, 4, 3, 2, 1, 0, -1]
const DOT = [6.154, 5.769, 5.385, 5, 4.615, 4.038, 3.269, 2.308, 1.154, 0, -0.5, -1]
const DOT_NEW = [6, 5.34, 4.68, 4.02, 3.36, 2.7, 2.1, 1.5, 0.75, 0, -0.5, -1]
const SIX_FLAT = [4, 3.2, 2.4, 1.6, 0.8, 0, -1]
const HEAL = [5, 4.375, 3.75, 3.125, 2.5, 2, 1.5, 1, 0.5, 0, -0.5, -1]
const HEAL_FLAT = [6.667, 5.333, 4.333, 3.333, 2.667, 2, 1.5, 1, 0.5, 0, -0.5, -1]
/** The numbers that follow another curve: character, skill and highest value. */
const OTHER: Record<string, number[]> = {
  '1005b1 ult 2.9': DOT, '1103 skill 1.04': DOT, '1108 talent 0.52': DOT, '1109 skill 0.65': DOT, '1111 skill 3.38': DOT, '1210 skill 2.182': DOT,
  '1307b1 talent 0.12': DOT_NEW, '1307b1 talent 2.4': DOT_NEW, '1410 ult 0.8': DOT_NEW, '1410 talent 0.25': DOT_NEW,
  '1402 talent 0.66': HEAL, '1402 talent 720': HEAL,
  // Hyacine's damage grows with her healing.
  '1409 skill 0.08': HEAL, '1409 ult 0.1': HEAL, '1409 skill 160': HEAL_FLAT, '1409 ult 200': HEAL_FLAT, '1409 ult 600': HEAL_FLAT,
  '1503 basic 0.15': SIX_FLAT, '8003 basic 1.35': SIX_FLAT, '8004 basic 1.35': SIX_FLAT,
}

export type Levels = Partial<Record<string, number>>
let levels: Record<string, Levels | undefined> = {}, current = ''
/** Levels for each character in the next fight, without what eidolons add: { "1308": { skill: 8 } }. */
export const useLevels = (byId: typeof levels) => { levels = byId }
export function asCharacter<T>(id: string, work: () => T): T {
  const before = current
  current = id
  try { return work() } finally { current = before }
}

const SMALL = new Set(['basic', 'memoSkill', 'memoTalent'])
const known = (name: string) => levels[current]?.[name]

/** The optimizer's ability(): the second value from an eidolon on, or the value at a lower level. */
export const levelled = (name: string, upgrade: number) => (eidolon: number, high: any, higher: any): any => {
  const own = known(name), small = SMALL.has(name), raised = eidolon >= upgrade, top = small ? 6 : 10
  if (own === undefined || own >= top) return raised ? higher : high
  const curve = OTHER[`${current} ${name} ${high}`] || (small ? SIX : TEN)
  return high - (higher - high) * curve[Math.max(1, own) + (raised ? (small ? 1 : 2) : 0) - 1]
}
/** The optimizer's tripleAbility(): eidolons 3 and 5 each add one level. */
export const levelledTwice = (name: string) => (eidolon: number, high: number, one: number, two: number): number => {
  const own = known(name), added = eidolon >= 5 ? 2 : eidolon >= 3 ? 1 : 0
  if (own === undefined || own >= 10) return [high, one, two][added]
  return high - (two - high) * TEN[Math.max(1, own) + added - 1]
}
