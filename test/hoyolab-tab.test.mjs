import assert from "node:assert/strict";
import { hoyolabStatus, oldBookmark } from "../src/hoyolab-status.js";
import { BOOKMARK, PAGES, RECORDS } from "../src/hoyolab-pages.js";
import { capture, script } from "../src/hoyolab-capture.js";
const by = (rows) => Object.fromEntries(rows.map((r) => [r.id, r]));
const modes = [{ id: "memory-of-chaos" }, { id: "pure-fiction" }];

// Nothing yet: everything is missing, with a link for each page
let r = by(hoyolabStatus({ people: [], modes, last: null }));
assert.deepEqual(Object.values(r).map((x) => x.tone), Array(6).fill("none"));
assert.equal(r.characters.link, `${RECORDS}#/hsr/role/all`); assert.equal(r["pure-fiction"].link, `${RECORDS}#/hsr/forgotten_hall/story`);

const relics = Array(6).fill({}), full = (name, more = {}) => ({ name, gear: { sheet: {}, cone: {}, relics, traces: {}, ...more } });
r = by(hoyolabStatus({ last: 5, saved: { avatars: 7 }, modes: [{ id: "memory-of-chaos", result: { stars: 36, max: 36, at: 9, teams: true } }, { id: "pure-fiction", result: { stars: 0, max: 12 } }],
  people: [full("A"), full("B", { cone: null }), full("C", { relics: [{}] }), full("D", { traces: undefined })] }));
assert.equal(r.characters.tone, "ok"); assert.equal(r.characters.at, 7);
assert.equal(r.skills.tone, "part"); assert.match(r.skills.text, /^3 of 4 so far/);
// Empty slots in the game are not something the import missed
assert.equal(r.cones.tone, "ok"); assert.match(r.cones.text, /B had none on/); assert.equal(r.relics.tone, "ok"); assert.match(r.relics.text, /3 of 4 .*C had empty/);
assert.deepEqual([r["memory-of-chaos"].link, r["memory-of-chaos"].at], [undefined, 9]); assert.match(r["memory-of-chaos"].text, /36 of 36 stars, with/);
assert.match(r["pure-fiction"].text, /no result/); assert.equal(r["pure-fiction"].at, 5);
// A character from another source is named, not counted
r = by(hoyolabStatus({ people: [full("A"), { name: "Z", gear: { relics } }], modes: [], last: 5 }));
assert.equal(r.characters.tone, "part"); assert.match(r.characters.text, /^1 character,.*Z came from somewhere else/);
// A hand-ticked mode has no result from HoYoLAB
assert.equal(hoyolabStatus({ people: [], modes: [{ id: "pure-fiction", result: { done: true } }], last: 5 }).at(-1).tone, "none");

assert.deepEqual([oldBookmark(null, {}), oldBookmark(5, {}), oldBookmark(5, { bookmark: 1 }), oldBookmark(5, { bookmark: BOOKMARK }), oldBookmark(5, { bookmark: 0 })], [false, true, true, false, false]);
// The addresses hold nothing about an account, and the script gets them all
assert.ok(PAGES.every((p) => /^#\/hsr\/[a-z_/]+$/.test(p.hash)) && !/\d{6}/.test(RECORDS));
assert.ok(PAGES.every((p) => script("http://localhost:8000/").includes(p.hash)));
assert.ok(!/document\.cookie|localStorage|sessionStorage|indexedDB|setRequestHeader/.test(capture.toString()));
console.log("all HoYoLAB tab checks passed");
