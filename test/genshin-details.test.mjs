// The bookmark reading every character's artifacts on Genshin's HoYoLAB page, with made-up
// answers. The page behaves as the site's own code does (read 2026-12-27): its first page loads
// the list and the first character, and a pressed picture loads that character and nothing else.
import assert from "node:assert/strict";
import { capture } from "../src/hoyolab-capture.js";
import { SITES } from "../src/hoyolab-pages.js";
import { importRecords } from "../src/games/genshin/records.js";

const site = SITES.find((s) => s.id === "genshin"), api = (path) => `https://sg-public-api.hoyolab.com/event/game_record/genshin/api/${path}`, answer = (data, retcode = 0) => JSON.stringify({ retcode, data });
// The site puts the characters chosen for the profile first, whatever their level.
const list = [[10000046, 70, true], [10000149, 90], [10000005, 20], [10000025, 40], [10000032, 1], [10000052, 80]].map(([id, level, is_chosen = false]) => ({ id, level, is_chosen, element: "Geo", actived_constellation_num: 0, side_icon: `https://x/${id}.png`, weapon: { id: 11401, level: 90, affix_level: 1 } }));
const relic = { pos: 1, rarity: 5, level: 20, set: { id: 2150011 }, main_property: { property_type: 2, value: "4,780" }, sub_property_list: [] };

/** `refuse` is how many answers come before HoYoLAB refuses one, `broken` a page without pictures. */
function open({ refuse = Infinity, broken = false, silent = [] } = {}) {
  const nodes = [], el = () => { const n = { style: {}, children: [], append() {}, replaceChildren() {}, setAttribute() {}, remove() {} }; nodes.push(n); return n; }, asked = [], pages = [];
  const { origin, pathname, href } = new URL(site.records); let hash = "#/ys", shown = "", sent = "", count = 0;
  const w = { fetch: async (url, more) => { const body = !more ? answer({ list }) : ++count === refuse + 1 ? answer(null, 10101) : silent.includes(more) ? answer(null) : answer({ list: [{ base: list.find((a) => a.id === more), relics: [relic] }] }); return { clone: () => ({ text: async () => body }) }; } };
  const show = (id) => { asked.push(id); w.fetch(api("character/detail"), id); };
  const page = { origin, pathname, href, get hash() { return hash; }, set hash(h) { hash = h; pages.push(h); setTimeout(() => { shown = h; w.fetch(api("character/list")); if (h === "#/ys") show(list[0].id); }, 1); } };
  const pictures = () => (shown === "#/ys" && !broken ? [...list.map((a) => ({ click: () => show(a.id), querySelector: () => ({ getAttribute: () => a.side_icon }) })), { querySelector: () => null }] : []);
  const names = { window: w, location: page, document: { body: { children: [], append() {} }, createElement: el, querySelectorAll: (q) => { assert.equal(q, ".tabs-wrapper > div"); return pictures(); } }, XMLHttpRequest: { prototype: { open() {} } }, addEventListener() {},
    navigator: { clipboard: { writeText: async (x) => { sent = x; } } }, setTimeout: (f, ms) => setTimeout(f, ms / 100), clearTimeout };
  new Function(...Object.keys(names), `(${capture})("http://localhost:8000/", ${JSON.stringify(SITES)}, 7)`)(...Object.values(names));
  const button = (text) => nodes.find((n) => n.onclick && n.style.display !== "none" && text.test(n.textContent));
  const until = async (text) => { for (let i = 0; i < 300 && !button(text); i++) await new Promise((r) => setTimeout(r, 10)); return button(text); };
  return { asked, pages, button, until, said: (text) => nodes.some((n) => text.test(n.textContent)), async copy() { await button(/Copy/).onclick(); return sent; } };
}
const start = async (how) => { const x = open(how); x.button(/^Next: Characters/).onclick(); assert.ok(await x.until(/^Read 4 characters' artifacts/), "from level 40"); return x; };

// One page and one request per character, the highest first. The page's own first character isn't asked for again.
const p = await start();
await p.button(/^Read 4/).onclick();
assert.deepEqual(p.asked, [10000046, 10000149, 10000052, 10000025]); assert.equal(p.pages.filter((h) => h === "#/ys").length, 1);
// The rest only when the player wants them
assert.ok(!p.button(/^Read \d/)); await p.button(/^Read the other 2 too/).onclick();
assert.deepEqual(p.asked.slice(4), [10000005, 10000032]); assert.ok(!p.button(/^Read/));
const sent = await p.copy(); assert.ok(!/x\/1000|side_icon|is_chosen/.test(sent));
const r = importRecords(JSON.parse(sent), () => Date.now()); assert.equal(r.found.length, 6); assert.ok(r.found.every((f) => f.gear.relics.length === 1));

// It stops at a refusal, and the next press goes on with the others
const no = await start({ refuse: 2 });
await no.button(/^Read 4/).onclick();
assert.deepEqual(no.asked, [10000046, 10000149, 10000052]); assert.ok(no.said(/refused the last character \(code 10101\).*2 of 4 characters/));
await no.button(/^Read 2/).onclick(); assert.deepEqual(no.asked.slice(3), [10000025]); await no.button(/^Read 1/).onclick(); assert.equal(no.asked.at(-1), 10000052);
// It stops when pressed again, when the pictures aren't there, and after three empty answers in a row
const quit = await start(), going = quit.button(/^Read 4/).onclick(); quit.button(/^Stop/).onclick(); await going; assert.ok(quit.asked.length <= 1);
const none = await start({ broken: true }); await none.button(/^Read 4/).onclick(); assert.ok(none.asked.length <= 1 && none.said(/stopped answering/));
const quiet = await start({ silent: list.map((a) => a.id) }); await quiet.button(/^Read 4/).onclick(); assert.equal(quiet.asked.length, 4, "the page's own first one and three more"); assert.ok(quiet.said(/stopped answering/));
console.log("all Genshin artifact import checks passed");
