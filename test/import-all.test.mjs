import assert from "node:assert/strict";
const data = new Map(); globalThis.localStorage = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, String(v)) };
const { setUid } = await import("../src/uids.js");
const { SOURCES, importFrom } = await import("../src/import-all.js");
const by = (id) => SOURCES.find((x) => x.id === id), hero = (id) => ({ character: { id }, gear: { relics: [] } });

let roster = {}, added = 0, calls = [];
const ctx = { roster: () => roster, readShowcase: async (uid) => { calls.push(uid); return { found: [hero("a"), hero("b")] }; }, addShowcase: (r) => { added++; return `Imported ${r.found.length}`; },
  rolls: async () => ({ importStarDb: async (id, o) => (id === "zzz" && !o?.replace ? { status: "other-account", message: "Different account" } : { status: "done", message: `${id} ${!!o?.replace}` }) }) };
assert.equal((await importFrom(by("showcase"), ctx)).status, "no-uid"); assert.equal(calls.length, 0, "nothing is asked without a UID");
setUid("hsr", "600000001"); setUid("zzz", "1000000002");
assert.deepEqual(await importFrom(by("showcase"), ctx), { status: "done", message: "Imported 2" }); assert.deepEqual(calls, ["600000001"]);
// Characters with the game's own stats are replaced only after a yes
roster = { "hsr:a": { gear: { sheet: { ATK: "1" } } }, "hsr:z": { gear: { sheet: {} } }, "genshin:b": { gear: { sheet: {} } } }; added = 0;
const ask = await importFrom(by("showcase"), ctx); assert.equal(ask.status, "ask"); assert.match(ask.message, /1 of these 2/); assert.equal(added, 0);
assert.equal((await ask.go()).status, "done"); assert.equal(added, 1);
assert.deepEqual(await importFrom(by("rolls-hsr"), ctx), { status: "done", message: "hsr false" });
const other = await importFrom(by("rolls-zzz"), ctx); assert.equal(other.status, "ask"); assert.deepEqual(await other.go(), { status: "done", message: "zzz true" });
assert.equal((await importFrom(by("rolls-genshin"), ctx)).status, "no-uid");
assert.deepEqual(await importFrom(by("showcase"), { ...ctx, readShowcase: async () => { throw new Error("Rate limited."); } }), { status: "failed", message: "Rate limited." });
assert.deepEqual(await importFrom(by("profile-zzz"), { ...ctx, profile: async () => ({ name: "Someone", level: 60 }) }), { status: "done", message: "Someone, level 60." });
assert.equal((await importFrom(by("profile-zzz"), { ...ctx, profile: async () => { throw new Error("404"); } })).status, "failed");
console.log("all import-everything checks passed");
