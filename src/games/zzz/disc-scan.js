// Turns the text of the game's Drive Disc panel into a disc, and checks it against the
// values the game can show. Works on text only: ../../relic-ocr.js gets the text from a
// screenshot the player took. Nothing here touches the game, its files or its traffic.
import { closest, different, norm } from "../../scan-text.js";
import { SETS } from "./gear-names.js";

const SET_LIST = Object.entries(SETS).map(([id, s]) => ({ key: norm(s.name), id: Number(id), name: s.name }));
const ELEMENTS = ["Physical", "Fire", "Ice", "Electric", "Ether", "Wind"], S = 5, A = 4;
/** Main stats at level 0, for S-Rank and A-Rank: [S, A]. Each level adds a fifth of that, or a quarter for A-Rank. */
const MAIN = {
  HP: [550, 367], ATK: [79, 53], DEF: [46, 31], "HP%": [7.5, 5], "ATK%": [7.5, 5], "DEF%": [12, 8], "CRIT Rate%": [6, 4], "CRIT DMG%": [12, 8], "Anomaly Proficiency": [23, 15], "PEN Ratio%": [6, 4],
  "Anomaly Mastery%": [7.5, 5], "Impact%": [4.5, 3], "Energy Regen%": [15, 10], ...Object.fromEntries(ELEMENTS.map((e) => [`${e} DMG%`, [7.5, 5]])),
};
/** One roll of each substat. Every roll adds the same. Sources differ on two A-Rank ones, so both count. */
const SUB = { HP: [[112], [75, 79]], ATK: [[19], [13, 15]], DEF: [[15], [10]], "HP%": [[3], [2]], "ATK%": [[3], [2]], "DEF%": [[4.8], [3.2]], PEN: [[9], [6]], "CRIT Rate%": [[2.4], [1.6]], "CRIT DMG%": [[4.8], [3.2]], "Anomaly Proficiency": [[9], [6]] };
const ANY = ["HP%", "ATK%", "DEF%"], SLOT_MAINS = [null, ["HP"], ["ATK"], ["DEF"], [...ANY, "CRIT Rate%", "CRIT DMG%", "Anomaly Proficiency"], [...ANY, "PEN Ratio%", ...ELEMENTS.map((e) => `${e} DMG%`)], [...ANY, "Anomaly Mastery%", "Impact%", "Energy Regen%"]];
const NAMES = [...new Set([...Object.keys(MAIN), ...Object.keys(SUB)].map((k) => k.replace("%", "")))];
const LABEL = new RegExp(`^.{0,6}?(?<![a-z])(${NAMES.toSorted((a, b) => b.length - a.length).map((n) => n.replace(/ /g, "\\s*")).join("|")})(?![a-z])(?:\\s*Bonus)?`, "i");
const at = (rarity) => (rarity === S ? 0 : 1), kind = (s) => `${s.name}${s.percent ? "%" : ""}`, near = (a, b) => Math.abs(a - b) < 0.0501;

/** What a number can stand for. A lost % sign or a lost point can be put back, and the checks below keep what is possible. */
function values(text) {
  const m = /(\d{1,2},\d{3}|\d{1,4}(?:[.,]\d{1,2})?)\s*(%?)(?!.*\d)/.exec(text);
  if (!m) return [];
  const point = /[.,]\d{1,2}$/.test(m[1]), value = Number(point ? m[1].replace(",", ".") : m[1].replace(",", ""));
  // The first 1 of "112" is easily lost. It counts only where 112 is possible and the upgrades agree.
  return [...(point || m[2] ? [] : [{ percent: false, value }, ...(/^\d\d$/.test(m[1]) ? [{ percent: false, value: 100 + value }] : [])]), { percent: true, value }, ...(point || value % 10 === 0 ? [] : [{ percent: true, value: value / 10 }])];
}
/** "CRIT Rate +2 7.2%" -> { name, plus: 2, values }. `plus` is null when the line has none. */
export function readStat(text) {
  const m = LABEL.exec(text);
  if (!m) return null;
  const rest = text.slice(m[0].length), plus = /^\s*\+\s*([1-5])(?=\s|$)/.exec(rest);
  return { name: NAMES.find((n) => norm(n) === norm(m[1])), plus: plus ? Number(plus[1]) : null, values: values(plus ? rest.slice(plus[0].length) : rest) };
}
const readings = (row) => (typeof row === "string" ? [row] : [row.text, ...(row.again || [])]).map((t) => String(t).trim()).filter(Boolean);
const text = (s) => (s.percent ? `${s.value}%` : String(s.value)), label = (s) => `${s.name} ${text(s)}`;
const slotIn = (t) => { const m = /[[({|]\s*([1-6S])\s*[\])}|]/.exec(t); return m && (m[1] === "S" ? 5 : Number(m[1])); };

/** How many rolls give this value, or 0 if the game cannot show it. */
export function rollsFor(s, rarity) {
  for (const one of SUB[kind(s)]?.[at(rarity)] || []) for (let n = 1; n <= 6; n++) if (Math.abs(one * n - s.value) < 0.001) return n;
  return 0;
}

/**
 * Reads one disc from the panel's rows, top to bottom. A row is a string, or
 * { text, again, numbers } with more readings of the row and of its number alone.
 * Returns { relic, issues }. Only a disc without issues should be used.
 */
export function parsePanel(rows) {
  const lines = rows.map((r) => ({ all: readings(r), numbers: r.numbers || [] })).filter((r) => r.all.length), issues = [];
  const stats = lines.map((l) => { const s = l.all.map(readStat).filter(Boolean); return s.length ? { name: s[0].name, plus: [...new Set(s.map((x) => x.plus))], values: different([...s.flatMap((x) => x.values), ...l.numbers.flatMap(values)]) } : null; });
  const first = stats.findIndex(Boolean), head = lines.slice(0, first < 0 ? lines.length : first);
  // Long names take two lines, and the slot's number in brackets comes after them.
  const named = (t) => { const words = t.replace(/[[({|]\s*[1-6S]?\s*[\])}|].*$/, "").split(/\s+/); let hit = null; for (let n = words.length; n && !hit; n--) hit = closest(words.slice(0, n).join(" "), SET_LIST); return hit; };
  let set = null;
  for (const n of [1, 2, 3]) for (let i = 0; i + n <= head.length && !set; i++) for (const k of [0, 1]) set ||= named(head.slice(i, i + n).map((l) => l.all[k] || l.all[0]).join(" "));
  if (!set) return { relic: null, issues: ["No Drive Disc name found. The game must be in English, with one disc's details open."] };
  const relic = { setId: set.id, set: set.name, name: "", slot: null, rarity: null, level: null, main: null, subs: [], preview: [], equipped: false };
  const slots = [...new Set(head.flatMap((l) => l.all).map(slotIn).filter(Boolean))];
  const lv = head.flatMap((l) => l.all).map((t) => /(\d{1,2})\s*\/\s*(15|12|0?9)(?!\d)/.exec(t)).find(Boolean);
  const rarity = lv ? { 15: S, 12: A }[Number(lv[2])] : null, level = lv ? Number(lv[1]) : null;
  if (lv && !rarity) return { relic, issues: ["This is a B-Rank disc. The planner only reads S-Rank and A-Rank ones."] };
  Object.assign(relic, { rarity, level });
  if (!lv) issues.push("The level could not be read.");
  else if (level > Number(lv[2])) issues.push(`Level ${level} is not possible.`);
  if (first < 0) issues.push("The main stat could not be read.");
  const found = [];
  for (let i = first + 1; first >= 0 && i < lines.length && found.length < 4; i++) { if (stats[i]) found.push(stats[i]); else if (lines[i].all.some((t) => /piece\s*set|set\s*effect/i.test(t))) break; }
  relic.main = first >= 0 && stats[first].values[0] ? { name: stats[first].name, ...stats[first].values[0] } : null;
  relic.subs = found.filter((s) => s.values[0]).map((s) => ({ name: s.name, ...s.values[0] }));
  if (issues.length) { relic.slot = slots[0] ?? null; return { relic, issues }; }

  const mains = stats[first].values.map((v) => ({ name: stats[first].name, ...v })).filter((s) => { const base = MAIN[kind(s)]?.[at(rarity)], v = base * (1 + level * (rarity === S ? 0.2 : 0.25)); return base && (s.percent ? near(v, s.value) : Math.floor(v + 1e-6) === s.value); });
  if (!mains.length) issues.push(`${relic.main ? label(relic.main) : stats[first].name} is not a possible main stat at level ${level}.`);
  else relic.main = mains[0];
  // Many main stats exist in one slot only, which proves the number or replaces a missing one.
  const allowed = mains.length ? [1, 2, 3, 4, 5, 6].filter((n) => SLOT_MAINS[n].includes(kind(relic.main))) : [], fit = slots.filter((n) => allowed.includes(n));
  relic.slot = fit[0] ?? (!slots.length && allowed.length === 1 ? allowed[0] : slots[0] ?? null);
  if (mains.length && relic.slot === null) issues.push("The slot's number could not be read. Add it after the name, such as [4].");
  else if (mains.length && !allowed.includes(relic.slot)) issues.push(`${label(relic.main)} is not possible in slot ${relic.slot}.`);
  else if (fit.length > 1) issues.push(`The slot reads as ${fit.join(" or ")}.`);

  let rolls = 0;
  const seen = new Set([kind(relic.main || {})]);
  relic.subs = [];
  for (const s of found) {
    const options = s.values.map((v) => ({ name: s.name, ...v })), possible = different(options.map((o) => ({ ...o, rolls: rollsFor(o, rarity) })).filter((o) => o.rolls)), sure = possible.filter((o) => s.plus.includes(o.rolls - 1 || null)), read = options[0];
    const chosen = sure[0] || possible[0] || read;
    if (!chosen) { issues.push(`The value of ${s.name} could not be read.`); continue; }
    if (!possible.length) issues.push(`${label(chosen)} is not a possible substat value.`);
    else if (!sure.length) issues.push(`Check ${s.name}: ${text(chosen)} takes ${chosen.rolls === 1 ? "no upgrades" : `+${chosen.rolls - 1}`}, but the picture seems to say ${s.plus.map((p) => (p ? `+${p}` : "none")).join(" or ")}.`);
    if (sure.length > 1) issues.push(`Check ${s.name}: it reads as ${sure.map(label).join(" or ")}.`);
    if (seen.has(kind(chosen))) issues.push(`${s.name} appears twice.`);
    seen.add(kind(chosen)); rolls += chosen.rolls || 0;
    relic.subs.push(chosen);
  }
  // S-Rank discs start with 3 or 4 substats, A-Rank ones with 2 or 3. Every third level adds one or upgrades one.
  const steps = Math.floor(level / 3), least = rarity - 2 + steps;
  if (relic.subs.length < Math.min(4, least)) issues.push(`Only ${relic.subs.length} of at least ${Math.min(4, least)} substats could be read.`);
  else if (!issues.length && (rolls < least || rolls > least + 1)) issues.push(`These substats have ${rolls - relic.subs.length} upgrades, which doesn't match level ${level}.`);
  return { relic, issues };
}

/** The panel's text for a disc. parsePanel reads it back, so it doubles as the format for fixing one by hand. */
export const asText = (r) => [`${r.set} [${r.slot ?? ""}]`, `Lv. ${String(r.level ?? "").padStart(2, "0")}/${r.rarity === A ? 12 : 15}`, r.main && label(r.main), ...r.subs.map((s) => `${s.name} ${s.rolls > 1 ? `+${s.rolls - 1} ` : ""}${text(s)}`)].filter(Boolean).join("\n");
/** Two scans of the same disc get the same key. */
export const relicKey = (r) => [r.setId, r.slot, r.rarity, r.level, label(r.main), ...r.subs.map(label).sort()].join("|");
const ZOD_STATS = { hp: "HP", atk: "ATK", def: "DEF", pen: "PEN", pen_: "PEN Ratio", crit_: "CRIT Rate", crit_dmg_: "CRIT DMG", anomProf: "Anomaly Proficiency", anomMas_: "Anomaly Mastery", impact_: "Impact", enerRegen_: "Energy Regen", ...Object.fromEntries(ELEMENTS.map((e) => [`${e.toLowerCase()}_dmg_`, `${e} DMG`])) };
const zodStat = (key) => { const name = ZOD_STATS[key] || ZOD_STATS[key.replace(/_$/, "")]; if (!name) throw new Error(key); return { name, percent: key.endsWith("_") }; };
/** One disc of a ZOD file, see ../../gear-file.js. It has no values, only the number of rolls of each substat. */
export function fromFile(d) {
  const set = SET_LIST.find((s) => s.key === norm(d.setKey)), rarity = { S, A }[d.rarity], slot = Number(d.slotKey), level = Number(d.level), title = `${set?.name || d.setKey} [${slot}] +${level}`;
  if (!rarity) return { name: title, why: "The planner only uses S-Rank and A-Rank discs." };
  if (!set) return { name: title, why: "The planner doesn't know this set yet." };
  const main = zodStat(d.mainStatKey), base = MAIN[kind(main)]?.[at(rarity)], full = base * (1 + level * (rarity === S ? 0.2 : 0.25));
  if (!base) return { name: title, why: "This main stat is not possible." };
  const subs = d.substats.filter((s) => s.key && s.upgrades > 0).map((s) => { const one = zodStat(s.key), rolls = Number(s.upgrades); return { ...one, rolls, value: Math.round(SUB[kind(one)][at(rarity)].at(-1) * rolls * 10) / 10 }; });
  return { relic: { setId: set.id, set: set.name, name: "", slot, rarity, level, main: { ...main, value: main.percent ? Math.round(full * 10 + 1e-6) / 10 : Math.floor(full + 1e-6) }, subs, preview: [], equipped: !!d.location } };
}
/** What ../../relics-ui.js and ../../relic-scan-ui.js need, the same for every game. */
export const scanner = { layout: "zzz", load: async () => null, parse: parsePanel, asText, keyOf: relicKey, fromFile, write: text, sample: "Set name [4]\nLv. 15/15\nCRIT Rate 24%\nATK +2 9%\nPEN 9" };
