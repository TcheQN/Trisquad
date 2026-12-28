import assert from "node:assert/strict";
import { CHECKINS, checkinDay, isDone, mark, nextCheckin } from "../src/checkin.js";
import { GAMES } from "../src/games/index.js";

// Every game has a page on HoYoLAB.
assert.deepEqual(CHECKINS.map((c) => c.id).sort(), Object.keys(GAMES).sort());
for (const c of CHECKINS) { const u = new URL(c.url); assert.equal(u.origin, "https://act.hoyolab.com"); assert.match(u.searchParams.get("act_id"), /^e\d+$/); }

// The day changes at 16:00 UTC, which is midnight in UTC+8.
const before = Date.parse("2026-12-28T15:59:59Z"), after = Date.parse("2026-12-28T16:00:00Z");
assert.equal(checkinDay(before), "2026-12-28");
assert.equal(checkinDay(after), "2026-12-29");
assert.equal(nextCheckin(before), after);
assert.equal(nextCheckin(after), after + 86400000);

// A tick lasts until then, for that game only, and can be taken back.
const saved = mark(undefined, "hsr", true, before);
assert.ok(isDone(saved, "hsr", before)); assert.ok(!isDone(saved, "zzz", before)); assert.ok(!isDone(saved, "hsr", after));
assert.deepEqual(mark({ ...saved, zzz: "2026-12-28" }, "hsr", false, before), { zzz: "2026-12-28" });
assert.ok(!isDone(undefined, "hsr", before));
console.log("checkin: ok");
