// Damage from each character's real talents, Constellations, weapon and
// artifacts. The numbers come from Genshin Optimizer (see vendor/genshin-optimizer).
// It has no rotations, so rotations.js says what each character does in one.
// It loads only when a squad needs it.
import { conditionValues } from "../../bonuses.js";
import { SETS, WEAPONS } from "./gear-names.js";
import { LUNAR_KINDS, REACTION_NAMES, lunar, reactionHits } from "./reactions.js";
import { ROTATIONS, STELLAR } from "./rotations.js";
import { idleEffects } from "./set-rules.js";

let engine = null, loading = null;
export const ready = () => !!engine;
export const load = () => (loading ||= import("../../../vendor/genshin-optimizer/engine.js").then((m) => { engine = m; }, (err) => { loading = null; throw err; }));

const PIECES = [null, "flower", "plume", "sands", "goblet", "circlet"];
const STAT = { HP: ["hp", "hp_"], ATK: ["atk", "atk_"], DEF: ["def", "def_"], "CRIT Rate": [null, "critRate_"], "CRIT DMG": [null, "critDMG_"], "Energy Recharge": [null, "enerRech_"], "Healing Bonus": [null, "heal_"], "Elemental Mastery": ["eleMas", null] };
const STEPS = { normal: "Normal Attack", charged: "Charged Attack", plunging: "Plunging Attack", skill: "Elemental Skill", burst: "Elemental Burst" };
const ELEMENTS = ["pyro", "hydro", "electro", "cryo", "anemo", "geo", "dendro"];
const TALENT = 9;
/** A hit that comes up to this often per rotation gets its full reaction. Of the rest, every third does. */
const FULL = 3, SHARE = 1 / 3;

const memo = new Map();
function once(key, work) {
  if (!memo.has(key)) { if (memo.size > 800) memo.clear(); memo.set(key, work()); }
  return memo.get(key);
}

/** ["ATK", "46.6%"] as ["atk_", 46.6], in the engine's names. */
export function stat([name, text]) {
  const percent = String(text).trim().endsWith("%"), key = STAT[name] ? STAT[name][percent ? 1 : 0] : `${name.replace(/ DMG$/, "").toLowerCase()}_dmg_`;
  return key ? [key, parseFloat(text)] : null;
}
/** The highest ascension a level allows. Imports leave it out, and only a few levels fit two. */
const ascensionOf = (level) => [20, 40, 50, 60, 70, 80].filter((n) => level > n).length;

const piece = (slot, set, main, subs = []) => ({ id: `a${slot}`, setKey: set, slotKey: PIECES[slot], level: 20, rarity: 5, mainStatKey: main, substats: subs });
export const artifactsOf = (list = []) => list.filter((r) => PIECES[r.slot] && SETS[r.set] && r.main).map((r) => ({
  id: `a${r.slot}`, setKey: SETS[r.set].key, slotKey: PIECES[r.slot], level: Math.min(r.level, r.rarity * 4), rarity: r.rarity, mainStatKey: stat(r.main)?.[0],
  substats: (r.subs || []).map(stat).filter(Boolean).map(([key, accurateValue]) => ({ key, accurateValue })),
})).filter((a) => a.mainStatKey);

/** Which talents a Constellation raises by 3 levels. */
const raisedBy = (key, constellation) => once(`raised ${key} ${constellation}`, () => engine.talentBoosts(key, constellation));

/** A squad member as the engine's input, or null when the engine doesn't know them. */
export function inputOf(m) {
  if (!m.key || !engine.has(m.key)) return null;
  const level = Math.min(100, Math.max(1, Number(m.level) || 90)), constellation = Math.min(6, Math.max(0, Number(m.eidolon) || 0)), w = m.gear?.weapon, known = w && WEAPONS[w.id];
  let talents = m.gear?.talents || [TALENT, TALENT, TALENT];
  if (m.gear?.raised) { const up = raisedBy(m.key, constellation); talents = talents.map((n, i) => Math.max(1, n - up[i])); }
  const wLevel = Math.min(90, w?.level || 90), artifacts = artifactsOf(m.gear?.relics);
  return { key: m.key, level, ascension: ascensionOf(level), constellation, talent: { auto: Math.min(10, talents[0]), skill: Math.min(10, talents[1]), burst: Math.min(10, talents[2]) },
    weapon: known ? { key: known.key, level: wLevel, ascension: ascensionOf(wLevel), refinement: w.rank || 1 } : { key: STARTER[m.weapon], level: 1, ascension: 0, refinement: 1 },
    artifacts: artifacts.length ? artifacts : null };
}
/** What someone without a saved weapon holds. */
const STARTER = { Sword: "DullBlade", Claymore: "WasterGreatsword", Polearm: "BeginnersProtector", Bow: "HuntersBow", Catalyst: "ApprenticesNotes" };

/* ---------- artifacts for characters without saved ones ---------- */

const SUBS = [["critRate_", 35], ["critDMG_", 60], ["atk_", 20], ["hp_", 20], ["def_", 25], ["eleMas", 60], ["enerRech_", 20]].map(([key, accurateValue]) => ({ key, accurateValue }));
const standard = (sands, goblet, circlet) => [piece(1, "", "hp", SUBS), piece(2, "", "atk"), piece(3, "", sands), piece(4, "", goblet), piece(5, "", circlet)].map((a, i) => ({ ...a, setKey: PLAIN[i] }));
// One piece of each, so no set effect counts.
const PLAIN = ["GladiatorsFinale", "NoblesseOblige", "WanderersTroupe", "BloodstainedChivalry", "ViridescentVenerer"];
/** Plain artifacts with the main stats that suit the character best on their own. */
function withArtifacts(input) {
  if (input.artifacts) return input;
  return once(`standard ${JSON.stringify(input)}`, () => {
    const el = engine.stats.char.data[input.key]?.ele || input.key.replace("Traveler", "").toLowerCase();
    let best = null, most = -1;
    const top = (list) => { for (const mains of list) { const x = { ...input, artifacts: standard(...mains) }, s = total(run([x], { active: input.key, enemy: PLAIN_ENEMY }), x, true); if (s > most) { most = s; best = mains; } } };
    top(["atk_", "hp_", "def_", "eleMas"].flatMap((s) => [`${el}_dmg_`, "physical_dmg_", s].map((g) => [s, g, "critDMG_"])));
    top([[best[0], best[1], "critRate_"], [best[0], best[1], best[0]]]);
    return { ...input, artifacts: standard(...best) };
  });
}
const PLAIN_ENEMY = { level: 100, res: {} };

/* ---------- situational effects ---------- */

const elementOf = (key) => engine.stats.char.data[key]?.ele || key.replace("Traveler", "").toLowerCase();
/** Which Stellar reactions the squad can make. */
export function stellarOf(keys) {
  const has = new Set(keys.map(elementOf)), on = keys.some((k) => STELLAR.has(k));
  return { sc: on && has.has("cryo") && has.has("electro"), ss: on && has.has("cryo") && has.has("anemo") };
}
/** The usual state of one effect, or null to leave it off. Stacks count as full, except in weaponState(). */
export function pick(path, states, squad) {
  const name = path.at(-1), { elements, main, stellar } = squad, keys = states.map((s) => s.key), has = (k) => keys.includes(k);
  if (!keys.length || /below|under|c4BelowHP/i.test(name) || name.startsWith("override")) return null;
  if (/StellarRadiance/i.test(name)) return stellar.sc && (has("sc") || has("on")) ? (has("sc") ? "sc" : "on") : stellar.ss && has("ss") ? "ss" : null;
  if (has("avg")) return "avg";
  if (keys.every((k) => ELEMENTS.includes(k) && !/^\d/.test(k))) return keys.find((k) => k === main && elements.has(k)) || ["pyro", "hydro", "electro", "cryo", "dendro", "geo", "anemo"].find((k) => has(k) && elements.has(k)) || null;
  const swirled = /swirl|absorb/i.test(name) && ELEMENTS.find((e) => name.toLowerCase().endsWith(e));
  if (swirled) return elements.has(swirled) ? keys[0] : null;
  for (const k of ["above", "higher", "above3"]) if (has(k)) return k;
  return keys.every((k) => /^[\d.]+$/.test(k)) ? keys.at(-1) : keys[0];
}
const described = (kind, key) => once(`about ${kind} ${key}`, () => engine.describe(kind, key));

/** Whether a weapon has effects that come and go. */
export const situational = (key) => !!described("weapon", key)?.conds?.length;

/** CRIT Rate per stack of the Royal weapons at refinement 1 to 5, in percent. A CRIT clears the stacks, so they never stay full. */
const ROYAL = [8, 10, 12, 14, 16];
const royal = (key) => key.startsWith("Royal");
/** What Royal stacks add to a CRIT Rate on average: one more per hit, up to 5, until a hit crits. All in percent. */
export function royalCrit(rate, refinement) {
  let reach = 1, hits = 0;
  for (let i = 0; i < 5; i++) { hits += reach; reach *= 1 - Math.min(1, (rate + i * ROYAL[refinement - 1]) / 100); }
  const full = Math.min(1, (rate + 5 * ROYAL[refinement - 1]) / 100);
  return 100 / (hits + reach / full) - rate;
}
/** How many of the four kinds of attack someone's rotation has. Some Skills replace Normal and Charged Attacks. */
function attacks(key, active) {
  const [, hits, more] = ROTATIONS[key], paths = parsed(!active && more?.off ? more.off : hits).map(([path]) => path);
  return [/^normal\.|^skill\.(normal|spear)/, /^charged\.|^skill\.charged/, /^skill\.(?!normal|spear|charged)/, /^burst\./].filter((kind) => paths.some((p) => kind.test(p))).length;
}
/** Weapons whose stacks don't stay full in a fight with one enemy: their usual state, or null for none. */
function weaponState(x, active, squad) {
  const { key } = x.weapon;
  if (royal(key)) return null; // averaged in run()
  if (key.startsWith("Blackcliff")) return null; // needs kills
  if (key === "Predator") return null; // PlayStation only
  if (key === "AlleyHunter" && active) return null; // builds up off the field
  if (key === "FadingTwilight") return "afterglow"; // the middle one of three that take turns
  if (key === "PolarStar") return String(attacks(x.key, active) || 1); // one stack per kind of attack
  if (key === "SurfsUp" && !squad.elements.has("pyro")) return "1"; // Normal Attacks use the stacks up, Vaporize gives them back
  return undefined;
}

/** Every situational effect of the squad's characters, weapons and sets. `idle` is a weapon to leave out. */
function condsOf(team, active, idle) {
  const keys = team.map((x) => x.key), squad = { elements: new Set(keys.map(elementOf)), main: elementOf(active), stellar: stellarOf(keys) }, out = {};
  const put = (path, v) => { if (v !== null && v !== undefined) (out[path[0]] ||= {})[path.slice(1).join(".")] = String(v); };
  const sheet = (d) => { for (const c of d?.conds || []) if (!(out[c.path[0]] && c.path[1] in out[c.path[0]])) put(c.path, pick(c.path, c.states, squad)); };
  for (const x of team) {
    const more = ROTATIONS[x.key]?.[2], own = { ...more?.conds, ...(x.key !== active ? more?.offConds : {}) };
    sheet(described("char", x.key));
    put([x.key, "moonsignAfterSkillBurst"], "on");
    for (const [k, v] of Object.entries(own)) if (v === null) delete out[x.key]?.[k]; else put([x.key, k], v);
    const state = weaponState(x, x.key === active, squad), effects = described("weapon", x.weapon.key);
    if (x.weapon.key !== idle && state !== null) { if (state) for (const c of effects?.conds || []) put(c.path, state); sheet(effects); }
    const sets = { ...x.sets };
    for (const a of x.artifacts || []) sets[a.setKey] = (sets[a.setKey] || 0) + 1;
    for (const [s, n] of Object.entries(sets)) if (n >= 2) sheet(described("artifact", s));
  }
  Object.assign(out, { resonance: { ShatteringIce: "on", EnduringRock: "on", EnduringRockHit: "on", SprawlingCanopy2ele: "on", ...(squad.elements.has("electro") || squad.elements.has("hydro") ? { SprawlingCanopy3ele: "on" } : {}) } });
  if (squad.stellar.sc) out.reaction = { polestarStacks: "8", oppInsidePole: "on" };
  else if (squad.elements.has("cryo") && squad.elements.has("electro")) out.reaction = { superconduct: "on" };
  return out;
}

/** Set effects a member wears but can't trigger, switched off for them alone: { set: { effect: undefined } }. */
function idleSets(x, team, active) {
  const keys = team.map((m) => m.key), elements = new Set(keys.map(elementOf)), out = {};
  const q = { keys, elements, active, stellar: stellarOf(keys), lunar: LUNAR_KINDS.some((k) => lunar(k, keys, elements)), role: (k) => ROTATIONS[k]?.[0], charged: (k) => { const [, hits, more] = ROTATIONS[k]; return /(^| )(skill\.)?charged/.test(k !== active && more?.off ? more.off : hits); } };
  for (const set of new Set([...Object.keys(x.sets || {}), ...(x.artifacts || []).map((a) => a.setKey)])) {
    const off = idleEffects(set, (described("artifact", set)?.conds || []).map((c) => c.path.slice(1).join(".")), { key: x.key, element: elementOf(x.key), weapon: x.weapon.key }, q);
    if (off.length) out[set] = Object.fromEntries(off.map((c) => [c, undefined]));
  }
  return out;
}

/* ---------- one rotation ---------- */

/** The reaction a hit of this element can take part in, with the best one first. */
const REACTS = { pyro: [["cryo", "melt"], ["hydro", "vaporize"]], hydro: [["pyro", "vaporize"]], cryo: [["pyro", "melt"]], electro: [["dendro", "aggravate"]], dendro: [["electro", "spread"]] };
const reactionOf = (el, elements) => REACTS[el]?.find(([other]) => elements.has(other))?.[1] || null;

/** What the engine needs for a squad: its members without and with the reactions its elements make, and the rest. `reacted` is null when there are none. */
function setup(team, { active, enemy, idle, bonus = {} }) {
  const elements = new Set(team.map((x) => elementOf(x.key))), some = team.some((x) => reactionOf(elementOf(x.key), elements));
  const idleOf = new Map(team.map((x) => [x, idleSets(x, team, active)]));
  const members = (react) => team.map((x) => ({ ...x, conds: idleOf.get(x), bonus: { ...bonus.all, ...bonus[x.key] }, reaction: react ? reactionOf(elementOf(x.key), elements) || undefined : undefined }));
  return { plain: members(false), reacted: some ? members(true) : null, options: { active, enemy, conds: condsOf(team, active, idle) } };
}
const stacking = (x, idle) => royal(x.weapon.key) && x.weapon.key !== idle;
const royalOf = (x, stats) => royalCrit(Math.min(100, Math.max(0, stats.critRate_ * 100)), x.weapon.refinement);
/** The bonuses with the average CRIT Rate of Royal stacks, for everyone but `not`. */
function withRoyal(team, options, not) {
  const list = team.filter((x) => stacking(x, options.idle) && x.key !== not), { bonus = {} } = options;
  if (!list.length) return bonus;
  const s = setup(team, options), before = engine.squad(s.plain, s.options), out = { ...bonus };
  for (const x of list) out[x.key] = { ...out[x.key], critRate_: (out[x.key]?.critRate_ ?? out.all?.critRate_ ?? 0) + royalOf(x, before[x.key].stats) };
  return out;
}
/** The squad once without and once with the reactions its elements make. */
function run(team, options) {
  const s = setup(team, { ...options, bonus: withRoyal(team, options) }), plain = engine.squad(s.plain, s.options);
  return { plain, reacted: s.reacted ? engine.squad(s.reacted, s.options) : plain };
}
const parsed = (text) => once(`hits ${text}`, () => text.split(" ").filter(Boolean).flatMap((t) => {
  const [path, n = "1"] = t.split("*"), normals = /^N(\d)$/.exec(path);
  return normals ? Array.from({ length: Number(normals[1]) }, (_, i) => [`normal.${i}`, Number(n)]) : [[path, Number(n)]];
}));
const linesOf = (key) => once(`lines ${key}`, () => Object.fromEntries(described("char", key).hits.map((h) => [h.path, h.times])));

/** One member's hits in a rotation: [{ path, count, damage, element }]. `keys` is the squad, whose elements decide which Lunar hits happen. */
function hitsOf(result, x, active, keys = [x.key]) {
  const [, hits, more] = ROTATIONS[x.key], text = !active && more?.off ? more.off : hits, times = linesOf(x.key), { plain, reacted } = result, elements = new Set(keys.map(elementOf)), off = LUNAR_KINDS.filter((k) => !lunar(k, keys, elements));
  return parsed(text).map(([path, n]) => {
    const a = plain[x.key].hits[path], b = reacted[x.key].hits[path];
    if (!a || !(a.value > 0) || off.includes(a.element)) return null;
    const share = n <= FULL ? 1 : SHARE, one = a.value * (1 - share) + Math.max(a.value, b?.value || 0) * share;
    return { path, count: n, damage: one * n * (times[path] || 1), element: a.element };
  }).filter(Boolean);
}
const total = (result, x, active) => hitsOf(result, x, active).reduce((s, h) => s + h.damage, 0);

/* ---------- the planner's side ---------- */

const RES = 10;
/** The planner's enemy and extra buffs in the engine's terms. */
function against(target, team, bonuses, members, active) {
  const pen = (team.resPen || 0) * 100, res = Object.fromEntries([...ELEMENTS, "physical"].map((el) => [el, (target.res?.[el] ?? RES) - pen]));
  const bonus = { all: {} }, add = (into, k, v) => { into[k] = (into[k] || 0) + v; };
  if (team.dmgBoost) add(bonus.all, "all_dmg_", team.dmgBoost * 100);
  for (const { bonus: b, conditions } of bonuses) {
    if (b.unsupported) continue;
    for (const m of members) for (const [k, v] of Object.entries(b.effect(conditionValues(b, conditions), { ...m, active: m.key === active }) || {})) add((bonus[m.key] ||= {}), k, v * 100);
  }
  return { enemy: { level: target.level, res, defRed: (team.defReduction || 0) * 100, defIgn: (team.defIgnore || 0) * 100 }, bonus, taken: 1 + (team.vulnerability || 0) };
}
/** One member's hits, for checks. */
export const details = (members, target, key) => fightOf(members, target).at()[key].hits;
/** The squad's main damage dealer: the first one in the slots, or else the first member. */
export const mainOf = (members) => (members.find((m) => ROTATIONS[m.key]?.[0] === "dps") || members[0])?.key;

const ALL_SETS = Object.fromEntries(Object.values(SETS).map((s) => [s.key, 4]));
/** The squad's fight, for trying changes. null when nobody is known. */
function fightOf(members, target, team = {}, bonuses = []) {
  const known = members.filter((m) => inputOf(m)), active = mainOf(known);
  if (!active) return null;
  const inputs = known.map((m) => withArtifacts(inputOf(m))), keys = inputs.map((x) => x.key), { enemy, bonus, taken } = against(target, team, bonuses, known, active);
  /** Everyone's hits and stats from the engine's numbers. */
  const outcome = (r) => {
    const own = inputs.map((x) => ({ key: x.key, element: elementOf(x.key), hits: hitsOf(r, x, x.key === active, keys), one: (kind) => r.plain[x.key].hits[`reaction.${kind}`]?.value || 0 }));
    const more = reactionHits(own, stellarOf(keys).ss);
    return Object.fromEntries(own.map((m) => [m.key, { hits: [...m.hits, ...more[m.key]], stats: r.plain[m.key].stats }]));
  };
  /** `change` is { key: engine input to replace }. */
  const at = (change = {}, idle = null) => {
    const list = inputs.map((x) => (change[x.key] ? { ...x, ...change[x.key] } : x));
    return once(JSON.stringify([list, active, enemy, bonus, idle]), () => outcome(run(list, { active, enemy, idle, bonus })));
  };
  /** The same fight as a function of one member's artifacts, { stat or set: total }, for trying many. */
  const open = (key) => {
    const me = inputs.find((x) => x.key === key), bare = inputs.map((x) => (x === me ? { ...x, artifacts: null, sets: ALL_SETS } : x)), s = setup(bare, { active, enemy, bonus: withRoyal(inputs, { active, enemy, bonus }, key) });
    const want = Object.fromEntries(keys.map((k) => { const [, hits, more] = ROTATIONS[k]; return [k, [...new Set(parsed(k !== active && more?.off ? more.off : hits).map(([path]) => path)), ...[...Object.keys(REACTION_NAMES), "pyroSwirl", "hydroSwirl", "electroSwirl", "cryoSwirl"].map((kind) => `reaction.${kind}`)]]; }));
    const plain = engine.openSquad(s.plain, s.options, want), reacted = s.reacted && engine.openSquad(s.reacted, s.options, want), rate = stacking(me) && engine.openSquad(s.plain, s.options, {});
    return (given) => {
      const now = rate ? { ...given, critRate_: (given.critRate_ || 0) + royalOf(me, rate(given)[key].stats) / 100 } : given, a = plain(now);
      return outcome({ plain: a, reacted: reacted ? reacted(now) : a });
    };
  };
  const damage = (r, key) => r[key].hits.reduce((s, h) => s + h.damage, 0) * taken;
  return { known, active, inputs, taken, at, open, damage, all: (r) => known.reduce((s, m) => s + damage(r, m.key), 0) };
}

/**
 * Damage of each member over one rotation with the others as teammates.
 * target: { level, res: { pyro: 10, ... } in percent, weaknesses }. Rows have
 * `steps` (what the rotation is made of) and `assumed` when they have no saved artifacts.
 */
export function estimateSquad(members, target, team = {}, bonuses = []) {
  const f = fightOf(members, target, team, bonuses), now = f?.at();
  const without = new Map(bonuses.map((b) => [b, f && fightOf(members, target, team, bonuses.filter((x) => x !== b))]));
  const rows = members.map((m) => {
    const isWeak = (target.weaknesses || []).includes(m.element), base = { id: m.id, name: m.name, element: m.element, isWeak, turns: 1, bonuses: [] };
    if (!now?.[m.key]) return { ...base, total: 0, steps: [], pace: 0, unknown: true };
    const steps = {};
    for (const h of now[m.key].hits) { const [part, kind] = h.path.split("."), own = part === "reaction", name = own ? REACTION_NAMES[kind] : STEPS[part] || "Passives and Constellations", s = (steps[name] ||= { name, count: own ? h.count : 1, damage: 0 }); s.damage += h.damage * f.taken; }
    const sum = f.damage(now, m.key);
    return { ...base, total: sum, pace: sum, steps: Object.values(steps), assumed: !m.gear?.relics?.length, main: m.key === f.active,
      bonuses: bonuses.filter((b) => { const o = without.get(b); return Math.abs(sum - o.damage(o.at(), m.key)) > 0.5; }).map((b) => b.bonus.id) };
  });
  return { rows, total: rows.reduce((s, r) => s + r.total, 0) };
}

/**
 * One character's fight, for trying weapons and Constellations on it. score(change, idle)
 * gives { own, squad }, the character's damage and everyone's. `change` is engine
 * input to replace, such as { weapon } or { constellation }.
 */
export function bench(m, others, target, team = {}, bonuses = []) {
  const f = fightOf([m, ...others].sort((a, b) => (a.slot || 0) - (b.slot || 0)), target, team, bonuses), input = f?.inputs.find((x) => x.key === m.key);
  if (!input) return null;
  return { input, active: f.active, assumed: !m.gear?.relics?.length, stats: (change = {}) => f.at({ [m.key]: change })[m.key].stats,
    score: (change = {}, idle = null) => { const r = f.at({ [m.key]: change }, idle); return { own: f.damage(r, m.key), squad: f.all(r) }; } };
}

/** Artifacts in the engine's shape: [{ set, stats }]. A piece's `set` is null when the formulas don't have it. */
export const relicsFor = (relics) => relics.map((r) => {
  const known = SETS[r.set], [a] = artifactsOf([known ? r : { ...r, set: Object.keys(SETS)[0] }]);
  return a ? { ...engine.artifactStats(a), ...(known ? {} : { set: null }) } : { set: null, stats: {} };
});
/** The stats the game lists for a character, by the engine's names. */
const SHEET = { HP: "hp", ATK: "atk", DEF: "def", "CRIT Rate": "critRate_", "CRIT DMG": "critDMG_", "Energy Recharge": "enerRech_", "Elemental Mastery": "eleMas" };
/**
 * One character in their squad, for trying many artifacts on them. `score(pieces)` takes
 * relicsFor()'s shape and returns { combo, own, squad, energy }: what to compare, their own
 * damage, the squad's, and their Energy Recharge. The main damage dealer is compared by their
 * own damage, as guides do. For anyone else `whole` is true and it's the squad's, because part
 * of what they do shows up in the main damage dealer's hits. `ranks` is false for characters who aren't there for their damage.
 * null when the engine doesn't know them.
 */
export function relicBench(m, others, target, team = {}, bonuses = []) {
  const f = inputOf(m) && fightOf([m, ...others].sort((a, b) => (a.slot || 0) - (b.slot || 0)), target, team, bonuses);
  if (!f) return null;
  const whole = f.active !== m.key, fight = f.open(m.key), solo = fightOf([m], PLAIN_ENEMY).open(m.key);
  const given = (pieces) => { const out = {}; for (const p of pieces) { if (p.set) out[p.set] = (out[p.set] || 0) + 1; for (const k in p.stats) out[k] = (out[k] || 0) + p.stats[k]; } return out; };
  return {
    ranks: m.role === "dps", whole,
    /** Without the squad's buffs. */
    stats: (pieces) => { const s = solo(given(pieces))[m.key].stats; return Object.fromEntries(Object.entries(SHEET).map(([name, k]) => [name, s[k]])); },
    score: (pieces) => { const r = fight(given(pieces)); const own = f.damage(r, m.key), squad = f.all(r); return { combo: whole ? squad : own, own, squad, energy: r[m.key].stats.enerRech_ }; },
  };
}
