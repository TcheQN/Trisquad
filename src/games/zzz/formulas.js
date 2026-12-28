// Damage from each agent's real skills, Core Skill, Mindscapes, W-Engine and Drive
// Discs. The numbers come from Genshin Optimizer (see vendor/genshin-optimizer),
// which has no rotations, so rotations.js says what each agent does in one.
// It loads only when a squad needs it.
import { conditionValues } from "../../bonuses.js";
import { SETS, W_ENGINES } from "./gear-names.js";
import { ABLOOM, NEEDS, OFF, OFF_FIELD, ON_FIELD, ROTATIONS } from "./rotations.js";

let engine = null, loading = null;
export const ready = () => !!engine;
export const load = () => (loading ||= import("../../../vendor/genshin-optimizer/zenless-engine.js").then((m) => { engine = m; }, (err) => { loading = null; throw err; }));

const memo = new Map();
function once(key, work) {
  if (!memo.has(key)) { if (memo.size > 800) memo.clear(); memo.set(key, work()); }
  return memo.get(key);
}
const plain = (name) => name.toLowerCase().replace(/[^a-z0-9]/g, "");
const find = (list, name) => list.find((k) => k.toLowerCase() === plain(name)) || null;
/** The engine's name for an agent, or null when it doesn't know them. Needs load(). */
export const agentOf = (avatar) => once(`agent ${avatar}`, () => engine.agents.find((k) => engine.agentData(k).id === String(avatar)) || null);
const engineOf = (id) => once(`engine ${id}`, () => W_ENGINES[id] && find(engine.engines, W_ENGINES[id].name));
const setOf = (id) => once(`set ${id}`, () => SETS[id] && find(engine.sets, SETS[id].name));

/* ---------- gear in the engine's terms ---------- */

/** Flat and percentage forms of each stat. */
const STAT = { HP: ["hp", "hp_"], ATK: ["atk", "atk_"], DEF: ["def", "def_"], Impact: ["impact", "impact_"], "CRIT Rate": [null, "crit_"], "CRIT DMG": [null, "crit_dmg_"], "PEN Ratio": [null, "pen_"], PEN: ["pen", null],
  "Energy Regen": ["enerRegen", "enerRegen_"], "Anomaly Proficiency": ["anomProf", null], "Anomaly Mastery": ["anomMas", "anomMas_"] };
/** ["ATK", "30%"] as ["atk_", 0.3]. */
export function stat([name, text]) {
  const share = String(text).trim().endsWith("%"), key = STAT[name] ? STAT[name][share ? 1 : 0] : `${name.replace(/ DMG$/, "").toLowerCase()}_dmg_`;
  return key ? [key, parseFloat(text) / (share ? 100 : 1)] : null;
}
function discsOf(relics) {
  const stats = {}, sets = {};
  for (const r of relics) {
    for (const s of [r.main, ...(r.subs || [])]) { const x = s && stat(s); if (x) stats[x[0]] = (stats[x[0]] || 0) + x[1]; }
    const set = setOf(r.set);
    if (set) sets[set] = (sets[set] || 0) + 1;
  }
  return { stats, sets };
}
/** Plain discs without set effects, for agents without saved ones. */
function plainDiscs(d) {
  const main = { anomaly: { anomProf: 92, anomMas_: 0.3 }, stun: { crit_: 0.24, impact_: 0.18 }, support: { atk_: 0.3, enerRegen_: 0.6 }, defense: { atk_: 0.3, enerRegen_: 0.6 }, rupture: { crit_dmg_: 0.48, hp_: 0.3 }, armorer: { crit_: 0.24, def_: 0.48 } }[d.specialty] || { crit_dmg_: 0.48, atk_: 0.3 };
  const stats = { hp: 2200, atk: 316, def: 184, ...main };
  for (const [k, v] of [["crit_", 0.144], ["crit_dmg_", 0.288], ["atk_", 0.12], ["hp_", 0.09], ["pen", 18], ...(d.attribute === "lumiflux" ? [] : [[`${d.attribute}_dmg_`, 0.3]])]) stats[k] = (stats[k] || 0) + v;
  return { stats, sets: {} };
}
/** The highest promotion a level allows. Imports leave it out, and only a few levels fit two. */
const promotionOf = (level) => [10, 20, 30, 40, 50].filter((n) => level > n).length;
const within = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

/** A squad member as the engine's input, or null when the engine doesn't know them. */
export function inputOf(m) {
  const key = agentOf(m.avatar);
  if (!key) return null;
  const level = within(Math.round(Number(m.level)) || 60, 1, 60), w = m.gear?.weapon, weapon = w && engineOf(w.id), s = m.gear?.skills || {}, wLevel = within(w?.level || 60, 0, 60);
  const skills = Object.fromEntries(["basic", "dodge", "special", "chain", "assist"].map((k) => [k, within(s[k] || 11, 1, 12)]));
  return { key, level, promotion: promotionOf(level), skills, core: within(m.gear?.core ?? 6, 0, 6), mindscape: within(Number(m.eidolon) || 0, 0, 6),
    weapon: weapon ? { key: weapon, level: wLevel, modification: promotionOf(wLevel), phase: within(w.rank || 1, 1, 5) } : null,
    ...(m.gear?.relics?.length ? discsOf(m.gear.relics) : plainDiscs(engine.agentData(key))) };
}
/** Parts of someone's gear whose effect the engine doesn't have, in words. */
export function gaps(m) {
  const out = [], w = m.gear?.weapon, count = {};
  if (w?.id && !engineOf(w.id)) out.push(w.name);
  for (const r of m.gear?.relics || []) count[r.set] = (count[r.set] || 0) + 1;
  for (const [id, n] of Object.entries(count)) if (n >= 2 && !setOf(id)) out.push(SETS[id]?.name || `set ${id}`);
  return out;
}

/* ---------- what happens in a rotation ---------- */

const KINDS = /^(EXSpecialAttack|BasicAttack|SpecialAttack|ChainAttack|Ultimate|DashAttack|DodgeCounter|QuickAssist|AssistFollowUp|CounterAssist|EntrySkill|Assist)/;
/** Kinds everyone uses, with the ability's prefix and how often: on the field, and off it. */
const COMMON = { chain: ["ChainAttack", 1, 1], ult: ["Ultimate", 1, 0.5], counter: ["DodgeCounter", 2, 0.5], quick: ["QuickAssist", 1, 1], follow: ["AssistFollowUp", 1, 0.5] };
/** Someone who would like the field but shares it gets this much of their field time. */
const SHARED = 1 / 3;
/** How much of the time the enemy is Stunned, with a Stun agent and without. */
const STUNNED = { yes: 0.3, no: 0.15 };

/** The hits of a rotation: [[name, times]]. */
export function hitsOf(key, active) {
  return once(`hits ${key} ${active}`, () => {
    const [role, text, more = {}] = ROTATIONS[key], names = Object.keys(engine.agentData(key).skillParams).flatMap((k) => Object.keys(engine.agentData(key).skillParams[k])), all = engine.hitNames(key);
    const parse = (t, factor) => {
      const [, name, picks, n = "1"] = /^([^:*]+)(?::([\d,]+))?(?:\*(\d+))?$/.exec(t), times = Number(n) * factor;
      if (name.includes("_") || name.endsWith("Core")) return [[name, times]];
      return names.filter((x) => x === name || x.replace(KINDS, "") === name).flatMap((x) => {
        const list = picks ? picks.split(",").map((i) => `${x}_${i}`).filter((h) => all.includes(h)) : all.filter((h) => h.slice(0, h.lastIndexOf("_")) === x);
        return list.map((h) => [h, /^(BasicAttack|DashAttack|Stance)/.test(h) && role === "dps" && !active ? times * SHARED : times]);
      });
    };
    const out = text.split(" ").flatMap((t) => parse(t, 1));
    for (const [kind, [prefix, on, off]] of Object.entries(COMMON)) {
      const factor = active ? on : off, own = more[kind] || names.find((x) => x.startsWith(prefix))?.slice(prefix.length);
      if (own) out.push(...parse(own.startsWith(prefix) ? own : own.replace(/^/, prefix), factor));
    }
    return out;
  });
}

/** Whether an agent can set off this effect of a W-Engine. */
const canUse = (key, weapon, name) => (NEEDS[weapon]?.[name] || []).every((need) => (Array.isArray(need) ? need.includes(key) : engine.agentData(key).attribute === need));
/** Whether a W-Engine has effects that come and go. */
export const situational = (id) => !!engineOf(id) && Object.keys(engine.effects(engineOf(id))).length > 0;
/** Every situational effect of the squad: [sheet, owner, name, value]. `idle` is someone whose W-Engine's effects are left out. */
function condsOf(team, active, idle) {
  const out = [], main = engine.agentData(active).specialty;
  for (const x of team) {
    const own = ROTATIONS[x.key][2]?.conds || {}, on = x.key === active;
    const sheets = [x.key, x.weapon?.key, ...Object.entries(x.sets).filter(([, n]) => n >= 4).map(([k]) => k)].filter(Boolean);
    for (const sheet of sheets) for (const [name, c] of Object.entries(engine.effects(sheet))) {
      if (OFF.has(name) || (OFF_FIELD.has(name) && on) || (ON_FIELD.has(name) && !on) || (sheet === x.key && own[name] === null)) continue;
      if (sheet === x.weapon?.key && (x.key === idle || !canUse(x.key, sheet, name))) continue;
      const value = sheet === x.key && own[name] !== undefined ? own[name] : name === "prevMember" ? (main === "rupture" ? 2 : 1) : c.type === "num" ? c.max : 1;
      out.push([sheet, x.key, name, value]);
    }
  }
  const elements = new Set(team.map((x) => engine.agentData(x.key).attribute));
  if (elements.has("ice")) out.push(["anomaly", active, "frostbite", 1]);
  if (elements.has("wind")) out.push(["anomaly", active, "windswept", 1]);
  out.push(["anomaly", active, "anomTimePassed", 5]);
  return out;
}

/* ---------- anomalies ---------- */

const upper = (el) => el[0].toUpperCase() + el.slice(1);
/** Hits of one anomaly until it ends. Burn and Corruption hit twice a second for 10 seconds, Shock once. */
const TICKS = { fire: 20, electric: 10, ether: 20, ice: 1, physical: 1, wind: 1 };
/** One hit's multiplier, as the engine has it. */
const MULTIPLIER = { fire: 0.5, electric: 1.25, ether: 0.625, ice: 5, physical: 7.13, wind: 12.5 };
/** With Kafka, Disorder DMG gets this much of a Stun DMG Multiplier while the enemy isn't Stunned, by Core Skill level. */
const KAFKA = [0.18, 0.2, 0.23, 0.26, 0.29, 0.32, 0.35];
/** Buildup a boss takes, and 20% more for Physical. Each anomaly raises it by 2%, up to 10 times, so this is about the middle. */
const THRESHOLD = 3000 * 1.1;
/** The engine keeps an ability's buildup in hundredths of the game's number, except for Afterburn. */
const buildupOf = (name, value) => (name === "core_afterburn_anomBuildup" ? value : value * 100);

/**
 * What builds up and goes off in a rotation: { key: { Anomaly, Disorder, Vortex, Abloom } } in damage.
 * Anomalies use the stats of everyone who built them up, in proportion.
 */
function anomalies(r, team, list, weigh, disorder, extra) {
  const built = {}, out = Object.fromEntries(team.map((x) => [x.key, {}])), add = (key, kind, n) => { if (n > 0) out[key][kind] = (out[key][kind] || 0) + n; };
  for (const x of team) for (const [name, times] of list[x.key]) {
    const h = r[x.key].hits[name], el = engine.agentData(x.key).attribute, of = h?.element || el;
    if (!h?.buildup || of !== el || !TICKS[el]) continue;
    const group = x.key === "Miyabi" ? "frost" : el;
    (built[group] ||= {})[x.key] = (built[group][x.key] || 0) + buildupOf(name, h.buildup) * times;
  }
  const groups = Object.entries(built).map(([group, by]) => {
    const sum = Object.values(by).reduce((s, n) => s + n, 0), el = group === "frost" ? "ice" : group;
    return { group, el, by, sum, times: sum / (THRESHOLD * (el === "physical" ? 1.2 : 1)) };
  });
  const others = groups.filter((g) => g.el !== "wind"), wind = groups.find((g) => g.el === "wind"), all = others.reduce((s, g) => s + g.times, 0);
  // Each Windswept turns one other anomaly into a Vortex. Otherwise two kinds take turns and end each other in a Disorder.
  const vortex = wind && all ? Math.min(1, wind.times / all) : 0;
  const share = (g, x) => (g.by[x.key] || 0) / g.sum, strength = (x, of = "anomaly") => r[x.key][of] / MULTIPLIER[engine.agentData(x.key).attribute];
  // Kafka's Discordant Echo keeps Shock going for 13 seconds with a Support or another Anomaly agent.
  const longer = r.Kafka && team.some((x) => x.key !== "Kafka" && ["support", "anomaly"].includes(engine.agentData(x.key).specialty)), ticks = (el) => TICKS[el] * (longer && el === "electric" ? 1.3 : 1);
  for (const g of groups) for (const x of team) {
    const part = share(g, x), one = r[x.key];
    if (!part) continue;
    const blown = g === wind ? 0 : vortex, ends = g === wind || others.length < 2 ? 0 : Math.min(g.times, all - g.times) * (1 - vortex);
    add(x.key, "Anomaly", weigh(one.anomaly * ticks(g.el), one.stun) * part * g.times * (TICKS[g.el] > 1 ? 1 - blown : 1));
    add(x.key, "Disorder", disorder(one.disorder, one.stun) * part * ends);
    // Alice repeats 2.5% of a squad member's Physical Anomaly about ten times, and sets off two more Assaults herself.
    if (g.el === "physical" && r.Alice) {
      add("Alice", "Core Skill", weigh(one.anomaly, one.stun) * part * g.times * 0.25);
      if (x.key === "Alice") add("Alice", "Anomaly", weigh(one.anomaly, one.stun) * 2);
    }
    if (blown) add(x.key, "Vortex", weigh(one.vortex[g.group] || 0, one.stun) * part * g.times * blown);
  }
  // Abloom repeats the anomaly that is on the enemy, with the stats of whoever made it.
  const mostly = groups.length && [...groups].sort((a, b) => b.times - a.times)[0], up = (g) => Math.min(1, g.times);
  for (const x of team) {
    const make = ABLOOM[x.key], ready = { ...r[x.key], mindscape: x.mindscape, procs: all + (wind?.times || 0) };
    if (make) for (const a of make(ready)) {
      const g = a.only ? groups.find((q) => q.el === a.only.toLowerCase()) : mostly;
      // Luminize takes the anomaly's strength from whoever made it, but Remielle deals it, with their own Anomaly DMG bonus on top.
      const [name, bonus] = a.luminize ? ["Luminize", 1 + r[x.key].anomalyBuff] : ["Abloom", 1];
      if (g) for (const y of team) if (share(g, y)) add(a.luminize ? x.key : y.key, name, bonus * weigh(a.share ? r[y.key].abloom * a.share[upper(g.el)] : strength(y, "abloom") * a.fixed, r[y.key].stun) * share(g, y) * a.times * up(g));
    }
    for (const [name, times] of Object.entries(ROTATIONS[x.key][2]?.abloom || {})) if (mostly) {
      const more = extra(x.key, name);
      for (const y of team) if (share(mostly, y)) add(y.key, "Abloom", weigh(more[y.key].abloom, more[y.key].stun) * share(mostly, y) * times * up(mostly));
    }
  }
  return { damage: out, groups };
}

/* ---------- the squad's fight ---------- */

/**
 * Hugo's Totalize adds to a finishing hit's multiplier, where the engine multiplies it,
 * and it ends the Stun, so one of his two EX Special Attacks gets it and the Ultimate doesn't.
 * Answers the hit without it, and what one Totalize adds.
 */
function totalize(x, name, h) {
  const chain = name.startsWith("Ultimate"), list = Object.values(engine.agentData("Hugo").skillParams[chain ? "chain" : "special"][name.slice(0, name.lastIndexOf("_"))]);
  const level = x.skills[chain ? "chain" : "special"] - 1 + (x.mindscape >= 3 ? 2 : 0) + (x.mindscape >= 5 ? 2 : 0);
  const full = list.reduce((s, p) => s + p.DamagePercentage + p.DamagePercentageGrowth * level, 0), damage = h.damage / h.times;
  return { damage, more: chain ? 0 : (damage * h.times) / full };
}

const TYPES = { basic: "Basic Attack", dash: "Dash Attack", dodgeCounter: "Dodge Counter", special: "Special Attack", exSpecial: "EX Special Attack", chain: "Chain Attack", ult: "Ultimate", quickAssist: "Assists", assistFollowUp: "Assists", counterAssist: "Assists", defensiveAssist: "Assists", entrySkill: "Assists", aftershock: "Aftershock", maim: "Maim", disorder: "Disorder" };
/** Sunbringer's skills that leave the most Embermark. */
const EMBERS = /GatheringBlades|DarknesssDemise|TorchOfEternalDay|^Ultimate/;
/** Enemy DEF by level. It stops growing at level 60. */
const defOf = (level) => { const n = within(level, 1, 60); return 1.2 * (0.1551 * n * n + 3.141 * n + 47.2039); };

/** The squad's main damage dealer: the first one in the slots, or else the first member. */
export const mainOf = (members) => (members.find((m) => ROTATIONS[agentOf(m.avatar)]?.[0] === "dps") || members.find((m) => agentOf(m.avatar)))?.avatar;

/** The planner's enemy, extra buffs and bonuses in the engine's terms. */
function against(target, team, bonuses, members, active) {
  const pen = team.resPen || 0, res = Object.fromEntries(Object.entries(target.res || {}).map(([k, v]) => [k, v / 100]));
  for (const el of target.weaknesses || []) res[el.toLowerCase()] = -0.2;
  for (const el of ["physical", "fire", "ice", "electric", "ether", "wind", "lumiflux"]) res[el] = (res[el] || 0) - pen;
  const buffs = { all: { common_dmg_: team.dmgBoost || 0, defIgn_: team.defIgnore || 0 } };
  for (const { bonus: b, conditions } of bonuses) if (!b.unsupported)
    for (const m of members) for (const [k, v] of Object.entries(b.effect(conditionValues(b, conditions), { ...m, active: m.avatar === active }) || {})) { const own = (buffs[m.avatar] ||= {}); own[k] = (own[k] || 0) + v; }
  return { enemy: { def: defOf(target.level), stun: 1 + (target.stun ?? 50) / 100, res, defRed: team.defReduction || 0, dmgInc: team.vulnerability || 0 }, buffs };
}

/** The squad's fight, for trying changes. null when nobody is known. */
function fightOf(members, target, team = {}, bonuses = []) {
  const known = members.filter((m) => inputOf(m)), lead = mainOf(known);
  if (!lead) return null;
  const active = agentOf(lead), { enemy, buffs } = against(target, team, bonuses, known, lead), stunner = members.some((m) => m.specialty === "Stun"), stunned = stunner ? STUNNED.yes : STUNNED.no;
  const inputs = known.map((m) => {
    const x = inputOf(m), sum = { ...buffs.all };
    for (const [k, v] of Object.entries(buffs[m.avatar] || {})) sum[k] = (sum[k] || 0) + v;
    return { ...x, buffs: Object.fromEntries(Object.entries(sum).filter(([, v]) => v)) };
  });
  /** `change` is { key: engine input to replace }. `idle`: see condsOf(). */
  const at = (change = {}, idle = null) => {
    const now = inputs.map((x) => (change[x.key] ? { ...x, ...change[x.key] } : x));
    return once(JSON.stringify([now, active, enemy, stunner, idle]), () => outcome(now, (options) => engine.squad(now, options), idle));
  };
  /** Everyone's damage. `squad` asks the engine, with the options of engine.squad(). */
  const outcome = (now, squad, idle) => {
    const list = Object.fromEntries(now.map((x) => [x.key, hitsOf(x.key, x.key === active)])), wanted = Object.fromEntries(now.map((x) => [x.key, new Set(list[x.key].map(([n]) => n))])), conds = condsOf(now, active, idle);
    const vortexes = now.some((x) => engine.agentData(x.key).attribute === "wind"), r = squad({ enemy, conds, vortexes, only: (key, name) => wanted[key].has(name) }, "");
    const weigh = (damage, stun, share = stunned) => damage * share + (damage / (stun || 1)) * (1 - share);
    const kafka = now.find((x) => x.key === "Kafka"), disorder = (damage, stun) => weigh(damage, stun) + (kafka ? (damage / (stun || 1)) * (1 - stunned) * KAFKA[kafka.core] : 0);
    const sun = now.find((x) => x.key === "Sunbringer"), from = (n) => (sun?.mindscape >= n ? 1 : 0);
    let ember = 0;
    const extra = (key, name) => squad({ enemy, conds: [...conds, [key, key, name, 1]], only: () => false }, `${key} ${name}`), more = anomalies(r, now, list, weigh, disorder, extra);
    const rows = Object.fromEntries(now.map((x) => {
      const steps = {}, add = (name, damage) => { if (damage > 0) (steps[name] ||= { name, count: 1, damage: 0 }).damage += damage; };
      for (const [name, times] of list[x.key]) {
        let h = r[x.key].hits[name];
        if (!h?.damage) continue;
        if (x.key === "Hugo" && h.times > 1) {
          const { damage, more: extra } = totalize(x, name, h);
          h = { ...h, damage }; add("Totalize", extra * (stunner ? 1 : 0.5));
        }
        const chain = h.type === "chain", last = chain || h.type === "ult";
        const dealt = (h.type === "disorder" ? disorder(h.damage, h.stun) : weigh(h.damage, h.stun, last ? (stunner || chain ? 1 : 0.5) : stunned)) * times * (chain && !stunner ? 0.5 : 1);
        add(TYPES[h.type] || "Core Skill", dealt);
        if (sun) ember += dealt * (h.type === "maim" ? 0.4 : x.key !== "Sunbringer" ? 0 : EMBERS.test(name) ? 0.6 : from(2) * 0.3);
      }
      // Sunna's Cat's Gaze hits with the stats of the agent on the field, about four times.
      if (x.key === active && now.some((y) => y.key === "Sunna")) {
        const s = r[x.key].stats, rate = within(s.crit_, 0, 1), anomaly = engine.agentData(x.key).specialty === "anomaly", part = now.find((y) => y.key === "Sunna").mindscape >= 2 ? [5, 7.8] : [3, 4.8];
        if (anomaly) add("Cat's Gaze", 4 * weigh(r[x.key].plain * (part[1] / 1.5) * (1 + s.crit_dmg_ + 1.5) / (1 + rate * s.crit_dmg_), r[x.key].stun));
        else if (engine.agentData(x.key).specialty === "attack") add("Cat's Gaze", 4 * weigh(r[x.key].plain * (part[0] / 1.5), r[x.key].stun));
      }
      for (const [name, damage] of Object.entries(more.damage[x.key])) add(name, damage);
      return [x.key, { steps: Object.values(steps), stats: r[x.key].stats, sheet: r[x.key].initial, total: Object.values(steps).reduce((s, h) => s + h.damage, 0), procs: more.groups }];
    }));
    if (ember) {
      // Emberburst repeats part of the damage dealt. M6 repeats 80% of the bursts of one Ultimate, about half of them.
      // M4's bonus comes once in three minutes, so it isn't counted.
      const damage = ember * (1 + from(2) * 0.35) * (1 + from(6) * 0.4);
      rows.Sunbringer.steps.push({ name: "Emberburst", count: 1, damage }); rows.Sunbringer.total += damage;
    }
    return rows;
  };
  return { outcome, known, active, inputs, at, all: (r) => Object.values(r).reduce((s, m) => s + m.total, 0) };
}
/** Whether an agent's W-Engine is one the engine has. */
export const covers = (id) => !!engineOf(id);
/**
 * Whether an agent is measured by the squad's damage instead of their own. Anomalies are
 * made together, and much of what Anomaly agents do shows up in someone else's damage.
 */
export const forSquad = (m, others) => m.specialty === "Anomaly" && others.some((o) => agentOf(o.avatar));
/** Whether an agent does next to nothing alone, because the anomalies they strengthen are made by others. */
export const needsSquad = (m, others) => m.element === "Lumiflux" && !others.some((o) => agentOf(o.avatar));
/** Whether an agent deals damage from the field. */
export const leads = (avatar) => ROTATIONS[agentOf(avatar)]?.[0] === "dps";
/** A W-Engine at level 60 as a change for bench(). */
export const holding = (id, phase) => ({ weapon: { key: engineOf(id), level: 60, modification: 5, phase } });
/**
 * One agent in their squad, for trying changes to them: { mindscape } or holding().
 * score() is their own damage and the squad's, without their W-Engine's situational
 * effects if `idle`. null when the engine doesn't know them.
 */
export function bench(m, others, target, team = {}, bonuses = []) {
  const f = fightOf([m, ...others].sort((a, b) => (a.slot || 0) - (b.slot || 0)), target, team, bonuses), key = agentOf(m.avatar);
  if (!key || !f) return null;
  return { assumed: !m.gear?.relics?.length, stats: (change = {}) => f.at({ [key]: change })[key].stats,
    score: (change = {}, idle = false) => { const r = f.at({ [key]: change }, idle ? key : null); return { own: r[key].total, squad: f.all(r) }; } };
}
const SHEET = { HP: "hp", ATK: "atk", DEF: "def", Impact: "impact", "CRIT Rate": "crit_", "CRIT DMG": "crit_dmg_", "PEN Ratio": "pen_", "Sheer Force": "sheerForce", "Energy Regen": "enerRegen", "Anomaly Proficiency": "anomProf", "Anomaly Mastery": "anomMas" };
/** Drive Discs one at a time as findBest() in best-discs.js wants them: { set, stats }. Without a `set` the formulas don't have it. */
export const relicsFor = (relics) => relics.map((r) => ({ set: setOf(r.set), stats: discsOf([r]).stats }));
/**
 * One agent in their squad, for trying many Drive Discs on them. `score(discs)` takes
 * relicsFor()'s shape and returns { combo, own, squad, energy }: the damage to rank by, their
 * own, the squad's, and their Energy Regen. `whole` says that `combo` is the squad's. `ranks` is false for agents who aren't there for their damage.
 * `sets` and `stats` name everything the discs can bring. null when the engine doesn't know them.
 */
export function relicBench(m, others, target, team = {}, bonuses = [], { sets = engine.sets, stats = [...new Set([...Object.values(STAT).flat().filter(Boolean), ...["physical", "fire", "ice", "electric", "ether", "wind"].map((el) => `${el}_dmg_`)])] } = {}) {
  const f = fightOf([m, ...others].sort((a, b) => (a.slot || 0) - (b.slot || 0)), target, team, bonuses), key = agentOf(m.avatar), whole = forSquad(m, others);
  if (!key || !f) return null;
  // Each set counts as complete here, so that its effect is in the formulas. How many are worn decides if it works.
  const now = f.inputs.map((x) => (x.key === key ? { ...x, stats: {}, sets: Object.fromEntries(sets.map((s) => [s, 4])) } : x)), open = new Map(), fixed = new Map();
  /** The fight with these sets, as a function of the stats. */
  const wearing = (counts) => {
    // One disc of a set does nothing, and a third nothing more.
    const count = Object.fromEntries(Object.entries(counts).filter(([k, n]) => n >= 2 && sets.includes(k)).map(([k, n]) => [k, n >= 4 ? 4 : 2]).sort()), name = JSON.stringify(count);
    if (!fixed.has(name)) {
      const runs = new Map();
      fixed.set(name, (given) => f.outcome(now, (options, which) => {
        if (!open.has(which)) open.set(which, engine.openSquad(now, options, { who: key, stats, sets }));
        if (!runs.has(which)) runs.set(which, open.get(which)(count));
        return runs.get(which)(given);
      }, null));
    }
    return fixed.get(name);
  };
  const run = (discs) => {
    const counts = {}, given = {};
    for (const d of discs) { if (d.set) counts[d.set] = (counts[d.set] || 0) + 1; for (const k in d.stats) given[k] = (given[k] || 0) + d.stats[k]; }
    return wearing(counts)(given);
  };
  return {
    whole, alone: needsSquad(m, others),
    ranks: !["Stun", "Support", "Defense"].includes(m.specialty), sets,
    /** On the agent's own screen, without what a fight adds. */
    stats: (discs) => { const s = run(discs)[key].sheet; return Object.fromEntries(Object.entries(SHEET).filter(([, k]) => k !== "sheerForce" || m.specialty === "Rupture").map(([name, k]) => [name, s[k]])); },
    score: (discs) => { const r = run(discs), own = r[key].total, squad = f.all(r); return { combo: whole ? squad : own, own, squad, energy: r[key].stats.enerRegen }; },
  };
}
/** Everything about one squad's fight, for checks. */
export const details = (members, target) => fightOf(members, target).at();

/**
 * Damage of each member over one rotation with the others as teammates.
 * target: { level, res: { fire: 20, ... } in percent, weaknesses, stun }. Rows have
 * `steps` (what the rotation is made of), `assumed` when they have no saved Drive
 * Discs, and `missing` with gear whose effects aren't counted.
 */
export function estimateSquad(members, target, team = {}, bonuses = []) {
  const f = fightOf(members, target, team, bonuses), now = f?.at();
  const without = new Map(bonuses.map((b) => [b, f && fightOf(members, target, team, bonuses.filter((x) => x !== b))]));
  const rows = members.map((m) => {
    const key = agentOf(m.avatar), isWeak = (target.weaknesses || []).includes(m.element), base = { id: m.id, name: m.name, element: m.element, isWeak, turns: 1, bonuses: [] };
    if (!now?.[key]) return { ...base, total: 0, steps: [], pace: 0, unknown: true };
    const { steps, total } = now[key];
    return { ...base, total, pace: total, steps, assumed: !m.gear?.relics?.length, missing: gaps(m), main: key === f.active,
      bonuses: bonuses.filter((b) => Math.abs(total - without.get(b).at()[key].total) > 0.5).map((b) => b.bonus.id) };
  });
  return { rows, total: rows.reduce((s, r) => s + r.total, 0) };
}
