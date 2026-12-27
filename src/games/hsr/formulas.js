// Damage from each character's real skills, eidolons, traces, light cone and
// relics. The numbers come from Fribbels' HSR Optimizer (see vendor/fribbels).
// It loads only when a squad needs it. Characters without saved gear fall back
// to the rough estimate in damage.js.
import { conditionValues } from "../../bonuses.js";
import { estimateSquad as roughSquad } from "./damage.js";
import { setName } from "./gear.js";

let engine = null, loading = null;
export const ready = () => !!engine;
export const load = () => (loading ||= import("../../../vendor/fribbels/engine.js").then((m) => { engine = m; }, (err) => { loading = null; throw err; }));

const PARTS = [null, "Head", "Hands", "Body", "Feet", "PlanarSphere", "LinkRope"];
const LONG = { "Energy Regen": "Energy Regeneration Rate", "Healing Boost": "Outgoing Healing Boost" };
// Below these differences, the game's sheet and the engine agree apart from rounding.
const ROUNDING = { HP: 12, ATK: 12, DEF: 12, SPD: 1.6 };
/** The stats a player can correct on a character's card. */
const CARD = { atk: "ATK", critRate: "CRIT Rate", critDmg: "CRIT DMG" };
/** Damage types: the name bonuses use, and the engine's number for it. */
const TYPES = { "Basic ATK": 1, Skill: 2, Ultimate: 4, "Follow-up": 8, DoT: 16, Memosprite: 128, Elation: 512 };
const BUFF = { dmgBoost: "BOOST", vulnerability: "VULNERABILITY", resPen: "RES_PEN", defReduction: "DEF_PEN", defIgnore: "DEF_PEN", elation: "ELATION" };
export const STEP_NAMES = { BASIC: "Basic ATK", SKILL: "Skill", ULT: "Ultimate", FUA: "Follow-up", DOT: "DoT", BREAK: "Break", MEMO_SKILL: "Memosprite skill", MEMO_TALENT: "Memosprite talent", ELATION_SKILL: "Elation skill", UNIQUE: "Special" };

/** ["ATK", "43.2%"] as ["ATK%", 0.432], in the engine's names. */
export function stat([name, text]) {
  const percent = String(text).trim().endsWith("%"), value = parseFloat(text) / (percent ? 100 : 1);
  if (["HP", "ATK", "DEF"].includes(name)) return [percent ? `${name}%` : name, value];
  if (name.endsWith(" DMG") && name !== "CRIT DMG") return [`${name} Boost`, value];
  return [LONG[name] || name, value];
}
/** Relics in the shape the engine reads. */
export const relicsFor = (list = []) => list.filter((r) => PARTS[r.slot]).map((r) => ({
  part: PARTS[r.slot], set: setName(r.set), stats: [r.main, ...(r.subs || [])].filter(Boolean).map(stat).filter(([, v]) => Number.isFinite(v)) }));

const memo = new Map();
function once(key, work) {
  if (!memo.has(key)) { if (memo.size > 600) memo.clear(); memo.set(key, work()); }
  return memo.get(key);
}

const SKILLS = { "001": "basic", "002": "skill", "003": "ult", "004": "talent", 301: "memoSkill", 302: "memoTalent", 420: "elationSkill" };
/** What isn't fully levelled, in the engine's terms. Anything unknown is left out and counts as maxed. */
function levelsOf(m, id) {
  const out = {}, traces = m.gear?.traces, level = Number(m.level), cone = Number(m.gear?.cone?.level);
  if (level > 0 && level < 80) out.level = level;
  if (cone > 0 && cone < 80) out.coneLevel = cone;
  if (!traces) return out;
  out.skills = Object.fromEntries(Object.entries(SKILLS).filter(([k]) => k in traces).map(([k, name]) => [name, traces[k]]));
  const missing = engine.minorTraces(id).map((t) => t.point).filter((p) => !traces[p]);
  if (missing.length) out.missing = missing;
  return out;
}

/** A squad member as the engine's input, or null when there is no gear to work from. */
function inputOf(m) {
  const id = m.avatar && engine.currentId(String(m.avatar));
  if (!id || !m.gear?.relics?.length) return null;
  const cone = m.gear.cone, known = cone && engine.knowsCone(String(cone.id));
  const base = { id, eidolon: Number(m.eidolon) || 0, ex: !!m.gear.ex, cone: known ? String(cone.id) : null, rank: cone?.rank || 1, relics: relicsFor(m.gear.relics), ...levelsOf(m, id) };
  // Stats from a UID import leave out light cone and set effects, so only the
  // game's own sheet and stats the player typed (`fixed`) can correct the engine.
  const typed = Object.entries(CARD).filter(([k]) => m.fixed?.[k]).map(([k, name]) => [name, m[k]]);
  const target = { ...Object.fromEntries(Object.entries(m.gear.sheet || {}).map(([k, v]) => stat([k, String(v)]))), ...Object.fromEntries(typed) };
  return once(JSON.stringify([base, target]), () => {
    const fight = engine.prepare(base), plain = engine.run(fight, base.relics);
    // The game's own sheet corrects what the planner doesn't know, such as traces an old import left out.
    const extra = Object.entries(target).filter(([k, v]) => k in plain.basic && k !== "Energy Regeneration Rate" && Number.isFinite(v) && Math.abs(v - plain.basic[k]) > (ROUNDING[k] || 0.006))
      .map(([k, v]) => [k, v - plain.basic[k]]);
    // What teammates' buffs grow with, such as a support's own CRIT DMG.
    const combat = extra.length ? engine.run(fight, base.relics, extra).combat : plain.combat;
    return { ...base, extra, combat };
  });
}

/** Buffs for the engine: some count for every damage type, some for one. */
function buffsOf(team, bonuses, m) {
  const every = {}, typed = [];
  const add = (into, mods = {}, less = {}) => { for (const [k, v] of Object.entries(mods || {})) { const d = v - (less?.[k] || 0); if (d && BUFF[k]) into(BUFF[k], d); } };
  const all = (k, v) => { if (k === "ELATION") typed.push({ key: k, value: v, damageType: 0 }); else every[k] = (every[k] || 0) + v; };
  add(all, team);
  for (const { bonus, conditions } of bonuses) {
    if (bonus.unsupported) continue;
    const c = conditionValues(bonus, conditions), plain = bonus.effect(c, { ...m, dmgType: null });
    add(all, plain);
    for (const [name, damageType] of Object.entries(TYPES)) {
      add((key, value) => { if (key === "ELATION") all(key, value); else typed.push({ key, value, damageType }); }, bonus.effect(c, { ...m, dmgType: name }), plain);
    }
  }
  return { every, typed };
}

function fight(me, mates, enemy, { every, typed }) {
  return once(JSON.stringify([me, mates, enemy, every, typed]), () => {
    const f = engine.prepare(me, mates, enemy, every, typed), r = engine.run(f, me.relics, me.extra);
    const steps = {};
    for (const s of r.steps) if (STEP_NAMES[s.type]) { const x = (steps[s.type] ||= { name: STEP_NAMES[s.type], count: 0, damage: 0 }); x.count++; x.damage += s.damage; }
    return { total: r.combo, turns: f.turns, speed: r.combat.teammateSPDValue, steps: Object.values(steps) };
  });
}

/**
 * Damage of each member over one rotation with the others as teammates.
 * target: { level, weaknesses, broken, count }. team and bonuses: see damage.js.
 * Rows have `steps` (what the rotation is made of) and `pace` (damage per turn,
 * scaled by speed, to compare characters), or `rough: true` without gear.
 */
export function estimateSquad(members, target, team = {}, bonuses = []) {
  const inputs = members.map(inputOf);
  const rows = members.map((m, i) => {
    const me = inputs[i], isWeak = target.weaknesses.includes(m.element);
    if (!me) return { ...roughSquad([m], target, team, bonuses).rows[0], rough: true };
    const mates = members.map((x, j) => (j === i ? null : inputs[j] || bare(x))).filter(Boolean);
    const enemy = { level: target.level, count: target.count || 1, weak: isWeak, broken: !!target.broken };
    const run = (list) => fight(me, mates, enemy, buffsOf(team, list, m));
    const r = run(bonuses), without = bonuses.length ? run([]) : r;
    const counted = bonuses.length === 1 ? (Math.abs(r.total - without.total) > 0.5 ? bonuses : []) : bonuses.filter((b) => Math.abs(run([b]).total - without.total) > 0.5);
    return { id: m.id, name: m.name, element: m.element, isWeak, total: r.total, steps: r.steps, turns: r.turns, pace: (r.total / r.turns) * (r.speed / 100), bonuses: counted.map((b) => b.bonus.id) };
  });
  return { rows, total: rows.reduce((s, r) => s + r.total, 0) };
}
/**
 * One character's fight, for trying many relics on it. `score(relics)` takes
 * relics in the engine's shape and returns { combo, speed, energy }. `ranks` is
 * false when the character has no damage rotation of their own. null when the
 * engine doesn't know the character.
 */
export function relicBench(m, others, target, team = {}, bonuses = []) {
  const me = inputOf(m) || bare(m);
  if (!me) return null;
  const mates = others.map((x) => inputOf(x) || bare(x)).filter(Boolean), { every, typed } = buffsOf(team, bonuses, m);
  const f = engine.prepare(me, mates, { level: target.level, count: target.count || 1, weak: target.weaknesses.includes(m.element), broken: !!target.broken }, every, typed);
  const steps = engine.run(f, me.relics, me.extra).steps.filter((s) => STEP_NAMES[s.type]);
  return {
    ranks: steps.length > 1,
    score: (relics) => engine.run(f, relics, me.extra, true),
    stats: (relics) => engine.run(f, relics, me.extra).basic,
  };
}

/**
 * One character's fight, for trying changes to the character. `score(change)`
 * takes engine input to replace, such as { skills } or { cone, rank }, and
 * returns the damage. A support's own damage says little, so theirs is the
 * damage of the squad's damage dealers: `through` lists them, and is empty when
 * there are none to measure with. `names` says whose damage counts. null when there is no gear to work from.
 */
export function upgradeBench(m, others, target, team = {}, bonuses = []) {
  const me = inputOf(m);
  if (!me) return null;
  const mates = others.map((x) => ({ who: x, input: inputOf(x) || bare(x) })).filter((x) => x.input);
  const enemyOf = (x) => ({ level: target.level, count: target.count || 1, weak: target.weaknesses.includes(x.element), broken: !!target.broken });
  const fightOf = (x, input, rest) => { const { every, typed } = buffsOf(team, bonuses, x); return engine.prepare(input, rest, enemyOf(x), every, typed); };
  const ranks = (x, input, rest) => engine.run(fightOf(x, input, rest), input.relics, input.extra).steps.filter((s) => STEP_NAMES[s.type]).length > 1;
  const damage = (x, input, rest) => engine.run(fightOf(x, input, rest), input.relics, input.extra, true).combo;
  const own = ranks(m, me, mates.map((x) => x.input));
  const helps = !!m.role && m.role !== "dps";
  const dealers = own && !helps ? [] : mates.filter((x) => x.input.relics.length && ranks(x.who, x.input, [me, ...mates.filter((y) => y !== x).map((y) => y.input)]));
  // Supports who also deal damage count with the damage dealers they help.
  const alone = own && !dealers.length;
  return {
    own: alone, through: dealers.map((x) => x.who), names: [...(own ? [m.name] : []), ...dealers.map((x) => x.who.name)], input: me, path: engine.pathOf(me.id), traces: m.gear.traces || null,
    /** The character's own SPD and Energy Regen with a change. */
    stats(change = {}) {
      const next = { ...me, ...change }, { speed, energy } = engine.run(engine.prepare(next), next.relics, next.extra, true);
      return { speed, energy };
    },
    score(change = {}) {
      const next = { ...me, ...change };
      const mine = own ? damage(m, next, mates.map((x) => x.input)) : 0;
      if (alone) return mine;
      next.combat = engine.run(engine.prepare(next), next.relics, next.extra).combat;
      return dealers.reduce((sum, x) => sum + damage(x.who, x.input, [next, ...mates.filter((y) => y !== x).map((y) => y.input)]), mine);
    },
  };
}
/** Every light cone in the game: [{ id, name, path, rarity }]. */
export const cones = () => engine.cones();

/** A teammate without gear still brings the buffs of their kit. */
function bare(m) {
  const id = m.avatar && engine.currentId(String(m.avatar));
  return id ? { id, eidolon: Number(m.eidolon) || 0, cone: null, rank: 1, relics: [], ...levelsOf(m, id) } : null;
}
