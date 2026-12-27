import assert from "node:assert/strict";

const data = new Map();
globalThis.localStorage = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, String(v)) };
const put = (k, v) => data.set(k, JSON.stringify(v)), at = (k) => JSON.parse(data.get(k));

// UIDs from older versions move over, and everything else stays
put("squad-planner:v1", { uid: "600000001", roster: { a: 1 } });
put("gacha-planner:v1", { hsr: { uid: "600000002", wallet: { jade: 5 } }, genshin: { uid: "1800000003" }, zzz: { uid: "12" }, server: "asia" });
const { getUid, moveOldUids, setUid } = await import("../src/uids.js");
assert.equal(getUid("hsr"), "600000001", "the squad planner's UID wins");
assert.equal(getUid("genshin"), "1800000003");
assert.equal(getUid("zzz"), "", "not a UID");
assert.deepEqual(at("squad-planner:v1"), { roster: { a: 1 } });
assert.deepEqual(at("gacha-planner:v1"), { hsr: { wallet: { jade: 5 } }, genshin: {}, zzz: {}, server: "asia" });

// A saved UID is not replaced by an old copy
put("gacha-planner:v1", { hsr: { uid: "600000009" } });
moveOldUids();
assert.equal(getUid("hsr"), "600000001");

assert.equal(setUid("zzz", " 1000000004 "), true);
assert.equal(getUid("zzz"), "1000000004");
assert.equal(setUid("zzz", "123"), false);
assert.equal(setUid("zzz", "12345678a"), false);
assert.equal(getUid("zzz"), "1000000004", "a bad UID changes nothing");
assert.equal(setUid("zzz", ""), true);
assert.equal(getUid("zzz"), "");
assert.equal(getUid("hsr"), "600000001", "the others stay");
console.log("uids: ok");
