import assert from "node:assert/strict";
import { CHANGES } from "../src/changelog.js";
import { byDay } from "../src/changelog-ui.js";

assert.ok(CHANGES.length);
CHANGES.forEach((c, i) => {
  assert.match(c.date, /^\d{4}-\d\d-\d\d$/); assert.ok(!Number.isNaN(Date.parse(c.date)), c.date);
  assert.ok(c.title && c.items.length && c.items.every((x) => typeof x === "string" && x.trim()), c.title);
  assert.ok(!i || CHANGES[i - 1].date >= c.date, "newest first");
  // A UID in an entry would be a real player's.
  assert.doesNotMatch(JSON.stringify(c), /\b\d{9,10}\b/);
});
// One patch note for each day, with every update in the same order.
const days = byDay(CHANGES);
assert.equal(new Set(days.map((d) => d.date)).size, days.length);
assert.deepEqual(days.flatMap((d) => d.updates), CHANGES);
assert.deepEqual(byDay([{ date: "2026-01-02", title: "b" }, { date: "2026-01-02", title: "a" }, { date: "2026-01-01", title: "c" }]).map((d) => [d.date, d.updates.length]), [["2026-01-02", 2], ["2026-01-01", 1]]);
console.log("all changelog checks passed");
