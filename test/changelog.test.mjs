import assert from "node:assert/strict";
import { CHANGES } from "../src/changelog.js";

assert.ok(CHANGES.length);
CHANGES.forEach((c, i) => {
  assert.match(c.date, /^\d{4}-\d\d-\d\d$/); assert.ok(!Number.isNaN(Date.parse(c.date)), c.date);
  assert.ok(c.title && c.items.length && c.items.every((x) => typeof x === "string" && x.trim()), c.title);
  assert.ok(!i || CHANGES[i - 1].date >= c.date, "newest first");
  // A UID in an entry would be a real player's.
  assert.doesNotMatch(JSON.stringify(c), /\b\d{9,10}\b/);
});
console.log("all changelog checks passed");
