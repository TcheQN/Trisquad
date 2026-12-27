// Writes Shiyu Defense's and Deadly Assault's cycles into src/games/zzz/cycles-shipped.js,
// from Nanoka's copy of the game's data, and lists what is left to do by hand.
//   node tools/update-zenless-endgame.mjs [output file]     (Node 22 or newer; behind a proxy, add NODE_USE_ENV_PROXY=1)
// It takes only cycles that the released game version already has on its calendar.
// Their text comes from the newest copy of the data, because the released one is
// saved before the version starts and misses later corrections. Where the two
// differ it says so: compare those with what players see once the cycle is live.
// The planner shows a cycle only once it has started.
import { readFileSync, writeFileSync } from "node:fs";
import { BONUSES } from "../src/games/zzz/bonuses.js";
import { SHIPPED } from "../src/games/zzz/cycles-shipped.js";
import { FIXES } from "../src/games/zzz/cycles.js";
import { listedFor } from "../src/games/zzz/squads.js";

const DATA = "https://static.nanoka.cc/", target = process.argv[2] || new URL("../src/games/zzz/cycles-shipped.js", import.meta.url);
const get = async (path) => { const res = await fetch(DATA + path); if (!res.ok) throw new Error(`${path} answered ${res.status}`); return res.json(); };
const ELEMENTS = { 200: "Physical", 201: "Fire", 202: "Ice", 203: "Electric", 204: "Wind", 205: "Ether" };
/** Words the data leaves out of its sentences. */
const TERMS = { 2000001: "Corruptive Barrier", 2000003: "Control Skill", 2000004: "Chain Parry", 2000005: "Rift Assault" };
const slug = (name) => name.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const known = (value, what) => { if (!value) throw new Error(`${what} isn't what this script expects. Look at the data and update it.`); return value; };
const elements = (o) => Object.keys(o || {}).map((id) => known(ELEMENTS[id], `Attribute ${id}`)).sort((a, b) => Object.values(ELEMENTS).indexOf(a) - Object.values(ELEMENTS).indexOf(b));
const DAY = 86400000, iso = (ms) => new Date(ms).toISOString().slice(0, 10), today = iso(Date.now()), day = (text) => text.slice(0, 10);
/** The last full day. Cycles end at 03:59:59. */
const lastDay = (text) => iso(Date.parse(day(text)) - DAY);

const unknownTerms = new Set();
/** The game's text without colors and icons, as [title, sentences], or null when it is empty, about points, or only a name. */
function read(b) {
  const points = /Performance Points|DMG Score/.test(b.desc || "");
  const text = (b.desc || "").replace(/<Term:(\d+)><\/Term>/g, (_, id) => TERMS[id] || (points || unknownTerms.add(id), "special attack")).replace(/<[^>]*>/g, "");
  const parts = text.split("\n").map((s) => s.replace(/^\s*·\s*/, "").replace(/\s+/g, " ").trim()).filter((s) => s && !/_Desc|_Title/.test(s));
  if (!parts.length || points) return null;
  return [/_Title$/.test(b.title || "") ? "" : (b.title || "").trim(), parts.map((s) => (/[.!?;]$/.test(s) ? s : `${s}.`)).join(" ")];
}
const said = ([title, text]) => (title ? `${title}: ${text}` : text);

function stageOf(s, id, name) {
  const rooms = Object.values(s.layer_room), room = known(rooms.length === 1 && rooms[0], `${s.name}'s rooms`), foes = Object.values(room.monster_list);
  const boss = [...foes].sort((a, b) => b.stats.hp - a.stats.hp)[0], full = id.startsWith("room") ? boss.name : s.name;
  const texts = Object.values(s.layer_buff).map(read).filter(Boolean), suits = texts.map(([, t]) => /^Suitable for Agents with (.+) specialty\.$/.exec(t)?.[1]).find(Boolean), resists = elements(room.monster_resistance);
  const notes = [resists.length && `Resists ${resists.join(" and ")}.`, suits && `Suits ${suits} agents.`].filter(Boolean);
  return { id, name, buff: texts.filter(([, t]) => !/^Suitable for Agents/.test(t)).map(said).join(" ") || "None.",
    enemies: [{ id: slug(known(full, "A boss's name")), name: full, weaknesses: elements(room.monster_weakness), verified: false, note: notes.join(" "), res: Object.fromEntries(resists.map((el) => [el.toLowerCase(), 20])) }] };
}
const goals = (s) => [s.b_rank_goal, s.a_rank_goal, s.s_rank_goal];
/** Buffs to pick, by name. */
const picks = (s) => Object.values(s.selectable_buff || {}).map(read).filter(Boolean).map(([label, note]) => ({ label, note }));

const MODES = {
  "shiyu-defense": { list: "shiyu", stages: (d) => Object.values(d.zone).filter((s) => /^Room \d$/.test(s.name)).map((s) => [s, slug(s.name), s.name]), count: 3 },
  "deadly-assault": { list: "boss", count: 4, stages: (d) => {
    const of = (type) => Object.values(known(Object.values(d.modes).find((m) => m.zone_type === type), `Mode ${type}`).zone);
    return [...of(1001).map((s) => [s, `trial-${s.stage_num}`, `Trial ${s.stage_num}`]), ...of(1002).map((s) => [s, "adversity", "Adversity"])];
  } },
};
function cycleFrom(id, window, d) {
  const all = MODES[id].stages(d);
  known(all.length === MODES[id].count, `The number of stages in ${id}`);
  return { id, window, goals: goals(all[0][0]), ...(id === "deadly-assault" && { hardGoals: goals(all.at(-1)[0]) }), picks: picks(all[0][0]), stages: all.map((x) => stageOf(...x)) };
}

const { live, latest } = known((await get("manifest.json")).zzz, "The list of versions"), cycles = [], todo = [];
for (const [id, { list }] of Object.entries(MODES)) {
  const all = Object.entries(await get(`zzz/${live}/${list}.json`)).filter(([, c]) => c.begin && lastDay(c.end) >= today
    // Placeholders for later versions run for the whole version
    && Date.parse(day(c.end)) - Date.parse(day(c.begin)) <= 21 * DAY).sort((a, b) => a[1].begin.localeCompare(b[1].begin));
  // Finished cycles stay for four weeks, for the squads listed for them
  cycles.push(...SHIPPED.filter((c) => c.id === id && c.window.end < today && Date.parse(today) - Date.parse(c.window.end) <= 28 * DAY));
  if (!all.length || day(all[0][1].begin) > today) todo.push(`${id}: the data has no cycle for today.`);
  for (const [n, c] of all) {
    const window = { start: day(c.begin), end: lastDay(c.end) }, path = `/en/${list}/${n}.json`;
    const old = cycleFrom(id, window, await get(`zzz/${live}${path}`)), now = latest === live ? old : await get(`zzz/${latest}${path}`).then((d) => cycleFrom(id, window, d), () => old);
    const differs = (what, a, b) => { if (JSON.stringify(a) !== JSON.stringify(b)) todo.push(`${id} ${window.start}, ${what}: the two copies differ, so check it once the cycle is live.\n      released: ${JSON.stringify(a)}\n      newest:   ${JSON.stringify(b)}`); };
    now.picks.forEach((p, i) => differs(`Pick ${p.label}`, old.picks[i], p));
    now.stages.forEach((s, i) => {
      const was = old.stages[i];
      differs(`${s.name}'s boss`, was.enemies, s.enemies);
      if (FIXES[id]?.[window.start]?.[s.id]) { s.buff = was.buff; return; }
      differs(`${s.name}'s effect`, was.buff, s.buff);
      if (s.buff === "None.") s.buff = was.buff;
    });
    cycles.push(now);
  }
}
if (!cycles.some((c) => c.window.end >= today)) throw new Error("The data has no current cycles, so nothing was written.");

const read0 = () => { try { return readFileSync(target, "utf8"); } catch { return ""; } }, before = read0();
const text = `// Written by tools/update-zenless-endgame.mjs from Nanoka's copy of the game's data
// (https://nanoka.cc). Don't edit by hand: corrections go in FIXES in cycles.js.
export const SHIPPED = ${JSON.stringify(cycles, null, 1)};
`;
if (text !== before) writeFileSync(target, text);
console.log(`Game version ${live}, newest data ${latest}. ${text === before ? "Nothing changed." : "Updated cycles-shipped.js."}\n`);
for (const c of cycles.filter((x) => x.window.end >= today)) {
  console.log(`${c.id} ${c.window.start} to ${c.window.end}\n${c.stages.map((s) => `  ${s.name}: ${s.enemies[0].name} (${s.enemies[0].weaknesses.join(", ") || "no weakness"})\n    ${s.buff}`).join("\n")}${c.picks.map((p) => `\n  Pick ${p.label}: ${p.note}`).join("")}\n`);
  if (!BONUSES.some((b) => b.modes.includes(c.id) && b.window.start === c.window.start)) todo.push(`${c.id} ${c.window.start}: no bonuses in bonuses.js.`);
  if (c.window.start <= today && !listedFor(c.id, c.window.start)) todo.push(`${c.id} ${c.window.start}: no squads in squads.js.`);
}
for (const id of unknownTerms) todo.push(`The data uses a term without its word (${id}). Add it to TERMS, or it reads "special attack".`);
console.log(todo.length ? `To do:\n${todo.map((t) => `  - ${t}`).join("\n")}` : "Nothing left to do by hand.");
