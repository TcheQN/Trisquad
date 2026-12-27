// Zenless endgame cycles as tools/update-zenless-endgame.mjs writes them, and what is added by hand.
import assert from "node:assert/strict";
import { GAMES } from "../src/games/index.js";
import { conditionValues } from "../src/bonuses.js";
import { BONUSES } from "../src/games/zzz/bonuses.js";
import { SHIPPED } from "../src/games/zzz/cycles-shipped.js";
import { FIXES, currentModes, cycleOf } from "../src/games/zzz/cycles.js";
import { listedFor } from "../src/games/zzz/squads.js";

const g = GAMES.zzz, DAY = 86400000, next = (day) => new Date(Date.parse(day) + DAY).toISOString().slice(0, 10);
const COUNT = { "shiyu-defense": 3, "deadly-assault": 4 };

for (const [id, stages] of Object.entries(COUNT)) {
  const list = SHIPPED.filter((c) => c.id === id);
  assert.ok(list.length, id);
  list.forEach((c, i) => {
    const { start, end } = c.window, days = (Date.parse(end) - Date.parse(start)) / DAY + 1;
    assert.ok(days >= 7 && days <= 21, `${id} ${start}: ${days} days`);
    if (i) assert.equal(start, next(list[i - 1].window.end), `${id} ${start} follows the one before`);
    // Found by its first and last day, with every stage filled in
    for (const day of [start, end]) assert.deepEqual(cycleOf(id, day).window, c.window);
    const m = currentModes(start).find((x) => x.id === id);
    assert.equal(m.stages.length, stages); assert.ok(m.summary && m.conditions.length);
    for (const s of m.stages) {
      assert.ok(s.buff && !/[<>]|undefined|special attack|_Title|_Desc/.test(s.buff), `${id} ${start} ${s.id}: ${s.buff}`);
      const [e] = s.enemies;
      assert.ok(s.enemies.length === 1 && e.name && e.weaknesses.length && e.weaknesses.every((x) => g.elements.includes(x)), `${id} ${start} ${s.id}`);
      assert.ok(Object.keys(e.res).every((x) => !e.weaknesses.some((w) => w.toLowerCase() === x)), "nothing is weak to what it resists");
    }
  });
  // After the last known cycle the dates go on in steps of two weeks, and nothing is made up
  const last = list.at(-1).window, after = currentModes(next(last.end)).find((m) => m.id === id);
  assert.equal(after.window.start, next(last.end)); assert.equal(after.stages.length, stages);
  assert.ok(after.stages.every((s) => s.enemies[0].id === "unknown" && !s.enemies[0].weaknesses.length));
}
for (const [id, by] of Object.entries(FIXES)) for (const [start, stages] of Object.entries(by)) {
  const c = SHIPPED.find((x) => x.id === id && x.window.start === start);
  if (c) for (const s of Object.keys(stages)) assert.ok(c.stages.some((x) => x.id === s), `${id} ${start} ${s}`);
}

// A bonus runs exactly as long as its cycle, and belongs to a stage that cycle has
assert.equal(new Set(BONUSES.map((b) => b.id)).size, BONUSES.length);
for (const b of BONUSES) {
  const [mode] = b.modes, c = SHIPPED.find((x) => x.id === mode && x.window.start === b.window.start);
  if (!c) { assert.ok(b.window.end < SHIPPED.filter((x) => x.id === mode)[0].window.start, `${b.id} has no cycle`); continue; }
  assert.deepEqual(b.window, c.window, b.id);
  assert.ok([...c.stages.map((s) => s.name), "Buff to pick"].includes(b.cycle), b.id);
}
// Every cycle's stages have a bonus, or a reason why not, and so do its buffs to pick
for (const c of SHIPPED) {
  const mine = BONUSES.filter((b) => b.modes.includes(c.id) && b.window.start === c.window.start);
  if (!mine.length) continue;
  assert.deepEqual(c.picks.map((p) => p.label).filter((l) => !mine.some((b) => b.name === l)), [], `${c.id} ${c.window.start}`);
}

// Each bonus changes someone's damage
await g.formulas.load();
const squad = (text) => text.split(" ").map((id, slot) => ({ ...g.defaults, ...g.characters.find((c) => c.id === id), slot }));
const squads = ["claret norma rina", "jane burnice yuzuha", "phoenix remielle velina", "yixuan dialyn lucia", "grace yanagi nicole"].map(squad), at = (s, bonuses) => g.estimateSquad(s, { level: 70, weaknesses: [] }, {}, bonuses).total;
const plain = squads.map((s) => at(s, []));
for (const b of BONUSES) {
  if (b.unsupported) continue;
  const conditions = Object.fromEntries(b.conditions.map((c) => [c.id, c.type === "count" ? c.max : true]));
  assert.ok(squads.some((s, i) => Math.abs(at(s, [{ bonus: b, conditions }]) / plain[i] - 1) > 0.002), `${b.id} changes nothing`);
  const off = Object.fromEntries(b.conditions.map((c) => [c.id, c.type === "count" ? 0 : false]));
  assert.equal(Object.keys(b.effect(conditionValues(b, off), squads[0][0]) || {}).length, 0, `${b.id} does nothing when it is off`);
}
// Squads are for cycles that have started
for (const c of SHIPPED) for (const id of Object.keys(listedFor(c.id, c.window.start) || {})) assert.ok(c.stages.some((s) => s.id === id), id);
console.log("all Zenless endgame checks passed");
