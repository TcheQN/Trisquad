import assert from "node:assert/strict";
import { CYCLES, ELEMENTS, currentModes } from "../src/games/hsr/data.js";
import { BONUSES } from "../src/games/hsr/bonuses.js";
import { bonusesFor, bonusStatus } from "../src/bonuses.js";

// Apocalyptic Shadow switches cycles by date; the other modes stay put
const names = (day) => Object.fromEntries(currentModes(day).map((m) => [m.id, m.cycle]));
assert.equal(names("2026-12-27")["apocalyptic-shadow"], "Navigator's Netherveil");
assert.equal(names("2026-12-28")["apocalyptic-shadow"], "Militant Celestial");
assert.equal(names("2020-01-01")["apocalyptic-shadow"], "Navigator's Netherveil");
assert.equal(currentModes("2026-12-28").length, 4);

for (const c of CYCLES) {
  assert.ok(!c.window.end || c.window.end > c.window.start, c.cycle);
  assert.equal(new Set(c.stages.map((s) => s.id)).size, c.stages.length, c.cycle);
  for (const s of c.stages) for (const e of s.enemies) {
    assert.ok(e.weaknesses.length, `${e.name} has no weaknesses`);
    for (const w of e.weaknesses) assert.ok(ELEMENTS.includes(w), `${e.name}: ${w}`);
  }
}

// Live bonuses belong to the cycle on show, with the same dates
for (const day of ["2026-12-27", "2026-12-28"]) {
  for (const m of currentModes(day)) {
    const live = bonusesFor(BONUSES, m.id, day).filter((b) => bonusStatus(b, day) === "live");
    assert.ok(live.length, m.name);
    for (const b of live) { assert.equal(b.cycle, m.cycle); assert.deepEqual(b.window, m.window); }
  }
}
console.log("all cycle checks passed");
