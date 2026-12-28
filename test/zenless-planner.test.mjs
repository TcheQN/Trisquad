// The Zenless squad planner's data, damage estimates and suggestions, with made-up agents.
import assert from "node:assert/strict";
import { GAMES } from "../src/games/index.js";
import { hitsOf, stat } from "../src/games/zzz/formulas.js";
import { ROTATIONS } from "../src/games/zzz/rotations.js";
import { listed } from "../src/games/zzz/squads.js";
import { icons } from "../src/games/zzz/icons.js";
import { currentModes } from "../src/games/zzz/cycles.js";
import { buildSquad, suggestSquad } from "../src/suggest.js";

const g = GAMES.zzz, ids = new Set(g.characters.map((c) => c.id)), known = (c) => Object.keys(ROTATIONS).some((k) => k.toLowerCase() === c.id.replaceAll("-", ""));
assert.deepEqual(Object.keys(GAMES.genshin.words).filter((k) => !(k in g.words)), [], "the games have the same words");
assert.deepEqual(g.characters.filter((c) => !known(c)).map((c) => c.id), [], "agents without a rotation");
for (const c of g.characters) assert.ok(g.roles[g.roleOf(c)], c.id);
assert.deepEqual(["miyabi", "burnice", "nicole", "qingyi", "sunbringer", "caesar"].map((id) => g.roleOf(g.characters.find((c) => c.id === id))), ["dps", "support", "support", "stun", "dps", "support"]);

// Both modes run for two weeks and switch on their own day
const windows = (day) => g.cyclesFor(day).map((m) => [m.window.start, m.window.end]);
assert.deepEqual(windows("2026-12-27"), [["2026-12-25", "2027-01-07"], ["2026-12-18", "2026-12-31"]]);
assert.deepEqual(windows("2027-01-08"), [["2027-01-08", "2027-01-21"], ["2027-01-01", "2027-01-14"]]);
assert.equal(g.cyclesFor("2026-12-27")[0].cycle, "December 25, 2026");
for (const day of ["2026-12-20", "2026-12-27", "2027-01-03", "2027-06-01"]) for (const m of g.cyclesFor(day)) for (const s of m.stages) {
  assert.ok(s.name && s.buff && s.enemies.length);
  for (const e of s.enemies) assert.ok(e.weaknesses.every((x) => g.elements.includes(x)) && Object.keys(e.res || {}).every((x) => g.elements.some((y) => y.toLowerCase() === x)), e.id);
}
// Listed squads fit the stages and use agents the planner knows, main damage dealer first
for (const { id } of g.modes) {
  const d = await g.fetchSquads(id), m = g.cyclesFor(d.start).find((x) => x.id === id);
  assert.deepEqual([d.cycle, d.start, Object.keys(d.stages)], [m.cycle, m.window.start, m.stages.map((s) => s.id)]);
  for (const [team] of Object.values(d.stages).flat()) assert.ok(new Set(team).size === 3 && team.every((x) => ids.has(x)) && g.roleOf(g.characters.find((c) => c.id === team[0])) === "dps", team.join());
}
assert.equal(listed("velina")[0], "phoenix");

// Gear in the engine's terms
assert.deepEqual([stat(["ATK", "30%"]), stat(["ATK", 316]), stat(["Fire DMG", "30%"]), stat(["PEN", 9])], [["atk_", 0.3], ["atk", 316], ["fire_dmg_", 0.3], ["pen", 9]]);

await g.formulas.load();
const by = (id, slot = 0, more = {}) => ({ ...g.defaults, ...g.characters.find((c) => c.id === id), slot, ...more }), squad = (text) => text.split(" ").map((id, i) => by(id, i));
const target = { level: 70, weaknesses: [] }, near = (a, b, msg) => assert.ok(Math.abs(a / b - 1) < 0.001, `${msg}: ${a} and ${b}`);

// Everyone's rotation names real hits and does damage
const { agents, hitNames } = await import("../vendor/genshin-optimizer/zenless-engine.js");
assert.equal(agents.length, Object.keys(ROTATIONS).length);
for (const key of agents) for (const on of [true, false]) for (const [name, times] of hitsOf(key, on)) assert.ok(times > 0 && (/^core_|Core$/.test(name) || hitNames(key).includes(name)), `${key} ${name}`);
const solo = Object.fromEntries(g.characters.filter(known).map((c) => [c.id, g.estimateSquad([by(c.id)], target).rows[0].total]));
for (const [id, total] of Object.entries(solo)) assert.ok(total > 5e4 && total < 2e6, `${id} ${total}`);

// Weaknesses, resistances, Mindscapes and gear change the damage
const one = (more, at = target) => g.estimateSquad([by("ellen", 0, more)], at).total, bare = one({});
near(one({}, { ...target, weaknesses: ["Ice"] }), bare * 1.2, "weakness");
near(one({}, { ...target, res: { ice: 20 } }), bare * 0.8, "resistance");
assert.ok(one({ eidolon: 6 }) > bare * 1.1);
const w = (id, name) => ({ gear: { weapon: { id, name, level: 60, rank: 1 }, relics: [] } });
assert.ok(one(w(14119, "Deep Sea Visitor")) > bare * 1.2);
// Gear the engine doesn't have is named, and an agent it doesn't have is marked
const odd = g.estimateSquad([by("ellen", 0, w(19999, "Not Yet Known")), { ...by("robin", 1), id: "nobody", avatar: 9999 }], target).rows;
assert.deepEqual([odd[0].missing, odd[0].assumed, odd[1].unknown, odd[1].total], [["Not Yet Known"], true, true, 0]);
assert.deepEqual(g.estimateSquad([{ ...by("robin"), id: "nobody", avatar: 9999 }], target).rows.map((r) => r.unknown), [true]);

// Teammates' buffs count, and a second element adds Disorder, Vortex and Abloom
const row = (r, name) => r.rows.find((x) => x.name.includes(name)), has = (r, name) => row(r, name).steps.map((s) => s.name);
const team = g.estimateSquad(squad("ellen lycaon soukaku"), target);
assert.ok(row(team, "Ellen").total > bare * 1.5 && row(team, "Ellen").main);
assert.ok(has(g.estimateSquad(squad("jane burnice seth"), target), "Jane").includes("Disorder"));
const wind = has(g.estimateSquad(squad("phoenix remielle velina"), target), "Phoenix");
assert.ok(wind.includes("Vortex") && wind.includes("Abloom") && !wind.includes("Disorder"));
assert.ok(has(g.estimateSquad(squad("hugo lycaon"), target), "Hugo").includes("Totalize"));

// Endgame effects reach only the damage they name
const b = (id, conditions = {}) => [{ bonus: g.bonuses.find((x) => x.id === id), conditions }], total = (text, bonuses) => g.estimateSquad(squad(text), target, {}, bonuses);
const fire = total("evelyn lycaon", b("shiyu-fire"));
assert.ok(row(fire, "Evelyn").total > row(total("evelyn lycaon"), "Evelyn").total * 1.1);
assert.deepEqual(fire.rows.map((r) => r.bonuses), [["shiyu-fire"], []]);
assert.ok(total("yixuan", b("shiyu-sheer")).total > solo.yixuan * 1.2);
near(total("ellen", b("shiyu-sheer")).total, solo.ellen, "Sheer DMG only helps Rupture agents");
assert.ok(total("jane", b("assault-kelim")).total < solo.jane && total("jane", b("assault-shadow")).total > total("jane", b("assault-shadow", { stacks: 1 })).total);
for (const x of g.bonuses) assert.ok(total("jane burnice", [{ bonus: x, conditions: {} }]).total > 0, x.id);

// The kits written for this planner: every hit keeps its own damage, and what one agent adds to the squad's hits is there
{
  const sun = g.estimateSquad(squad("sunbringer trigger robin"), target), kafka = g.estimateSquad(squad("kafka vivian yuzuha"), target), damage = (r, name, step) => row(r, name).steps.find((s) => s.name === step).damage;
  const steps = row(sun, "Sunbringer").steps, others = steps.filter((s) => s.name !== "Emberburst");
  assert.ok(new Set(others.map((s) => s.damage)).size === others.length);
  // Emberburst repeats 60% of the main skills and 40% of Maim, so it is well below the rest
  const share = damage(sun, "Sunbringer", "Emberburst") / others.reduce((n, s) => n + s.damage, 0); assert.ok(share > 0.1 && share < 0.6, `${share}`);
  assert.ok(row(g.estimateSquad([by("sunbringer", 0, { eidolon: 2 }), ...squad("sunbringer trigger robin").slice(1)], target), "Sunbringer").steps.find((s) => s.name === "Emberburst").damage > damage(sun, "Sunbringer", "Emberburst") * 1.35);
  assert.ok(damage(kafka, "Kafka", "Disorder") > 0);
}

// Suggestions: a squad whose damage isn't known stays in, and without a listed squad the best teammates are found
const pool = (text) => text.split(" ").map((id) => { const c = g.characters.find((x) => x.id === id); return { id, role: g.roleOf(c), element: c.element, power: 1, ready: 1 }; }), weak = new Set(["Fire"]);
const damageOf = (ids) => { const { rows } = g.estimateSquad(ids.map((id, i) => by(id, i)), target); return ids.includes("sunbringer") || rows.some((r) => r.unknown) ? null : rows.reduce((t, r) => t + r.total, 0); };
const lists = [["sunbringer trigger robin".split(" "), null, null], ["claret norma rina".split(" "), null, null]], all = pool("sunbringer trigger robin claret norma rina");
assert.equal(suggestSquad({ pool: all, weak, teams: lists, damageOf, size: 3, unrated: 0.8 }).team, 0);
assert.equal(suggestSquad({ pool: all, weak, teams: lists, damageOf, size: 3 }).team, 1);
const built = await buildSquad({ pool: pool("ellen soukaku lycaon ben pulchra"), weak: new Set(["Ice"]), damageOf });
assert.deepEqual([built.ids[0], built.ids.length, new Set(built.ids).size], ["ellen", 3, 3]);
assert.ok(damageOf(built.ids) >= damageOf(["ellen", "ben", "pulchra"]));
assert.equal(await buildSquad({ pool: pool("lycaon ben"), weak, damageOf }), null);
assert.deepEqual((await buildSquad({ pool: pool("ellen"), weak, damageOf })).ids, ["ellen"]);
// Every mode has a picture on its button
assert.ok(currentModes("2026-12-27").every((m) => icons.mode(m.id).length === 1));
console.log("ok");
