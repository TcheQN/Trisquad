import assert from "node:assert/strict";
const data = new Map(); globalThis.localStorage = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, String(v)) };
const { setUid } = await import("../src/uids.js");
const { fetchProfile, lookUp, profileOf, refreshProfile } = await import("../src/profiles.js");
let calls = [], fail = false;
const answers = [[/\/api\/hsr\//, { detailInfo: { nickname: "Star", level: 70, headIcon: 11 } }], [/\/api\/zzz\//, { PlayerInfo: { SocialDetail: { ProfileDetail: { Nickname: "Proxy", Level: 60, ProfileId: 22 } } } }],
  [/\/api\/genshin\//, { playerInfo: { nickname: "Wind", level: 58, profilePicture: { id: 33 } } }], [/avatars\.json/, { 11: { icon: "icon/avatar/11.png" } }], [/zzz\/pfps/, { 22: { Icon: "/ui/zzz/P22.png" } }], [/gi\/pfps/, { 33: { IconPath: "https://evil.example/x.png" } }]];
globalThis.fetch = async (url) => { calls.push(url); const hit = !fail && answers.find(([re]) => re.test(url)); return { ok: !!hit, status: hit ? 200 : 404, json: async () => hit[1] }; };

assert.deepEqual(await fetchProfile("hsr", "600000001"), { name: "Star", level: 70, icon: "https://raw.githubusercontent.com/Mar-7th/StarRailRes/master/icon/avatar/11.png" });
assert.equal((await fetchProfile("zzz", "1000000002")).icon, "https://enka.network/ui/zzz/P22.png");
assert.equal((await fetchProfile("genshin", "600000001")).icon, null, "a picture from anywhere else is left out");
calls = []; assert.equal(await refreshProfile("hsr"), false); assert.equal(calls.length, 0, "nothing is asked without a UID");
setUid("hsr", "600000001"); assert.equal(await refreshProfile("hsr"), true); assert.equal(profileOf("hsr").name, "Star");
calls = []; assert.equal(await refreshProfile("hsr"), false); assert.equal(calls.length, 0, "a fresh one is kept");
// A failed look keeps the name, and another UID never shows it
fail = true; await refreshProfile("hsr", true); assert.equal(profileOf("hsr").name, "Star"); await assert.rejects(lookUp("hsr"));
setUid("hsr", "600000009"); assert.equal(profileOf("hsr"), null); await refreshProfile("hsr"); assert.equal(profileOf("hsr").name, "");
setUid("hsr", ""); await refreshProfile("hsr"); assert.equal(profileOf("hsr"), null);
console.log("all profile checks passed");
