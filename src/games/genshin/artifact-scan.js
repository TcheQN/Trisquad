// Turns the text of the game's artifact panel into an artifact, and checks it against
// every value the game can show. Works on text only: ../../relic-ocr.js gets the text
// from a screenshot the player took. Nothing here touches the game, its files or its traffic.
import { nearest } from "../../gear-file.js";
import { closest, different, norm } from "../../scan-text.js";
import { MAINS, PIECES, SUBS } from "./artifact-scan-data.js";
import { SETS } from "./gear-names.js";

const ELEMENTS = ["Pyro", "Hydro", "Electro", "Cryo", "Anemo", "Geo", "Dendro"], PLACES = ["Flower of Life", "Plume of Death", "Sands of Eon", "Goblet of Eonothem", "Circlet of Logos"];
const CATALOG = PIECES.flatMap(([set, rarities, names]) => names.map((name, i) => name && { key: norm(name), name, set, slot: i + 1, rarities }).filter(Boolean));
const SET_LIST = Object.entries(SETS).map(([id, s]) => ({ key: norm(s.name), id: Number(id) })), PLACE_LIST = PLACES.map((p, i) => ({ key: norm(p), slot: i + 1 }));
/** Main stats of each slot, as [name, whether it is a percentage]. */
const WHOLE = [["HP", true], ["ATK", true], ["DEF", true], ["Elemental Mastery", false]];
const SLOT_MAINS = [null, [["HP", false]], [["ATK", false]], [...WHOLE, ["Energy Recharge", true]], [...WHOLE, ["Physical DMG", true], ...ELEMENTS.map((e) => [`${e} DMG`, true])], [...WHOLE, ["CRIT Rate", true], ["CRIT DMG", true], ["Healing Bonus", true]]];
const NAMES = ["HP", "ATK", "DEF", "CRIT Rate", "CRIT DMG", "Elemental Mastery", "Energy Recharge", "Healing Bonus", "Physical DMG", ...ELEMENTS.map((e) => `${e} DMG`)];
// A label near the start of a line. Icons and bullets can be misread as a few characters before it.
const LABEL = new RegExp(`^.{0,6}?(?<![a-z])(${NAMES.toSorted((a, b) => b.length - a.length).map((n) => n.replace(/ /g, "\\s*")).join("|")})(?![a-z])(?:\\s*Bonus)?`, "i");
const table = (all, rarity, name, percent) => all[rarity][`${/^(?!Physical).* DMG$/.test(name) && !name.startsWith("CRIT") ? "Elemental DMG" : name}${percent ? "%" : ""}`];

/** The values a text can stand for: "14.0%" is 14 percent, and "140%" too, because the game always shows one decimal. */
function values(text) {
  const m = /(\d{1,2},\d{3}|\d{1,4}(?:[.,]\d)?)\s*(%?)(?!.*\d)/.exec(text);
  if (!m) return [];
  const point = /[.,]\d$/.test(m[1]), value = Number(point ? m[1].replace(",", ".") : m[1].replace(",", ""));
  return point ? [{ percent: true, value }] : m[2] ? [{ percent: true, value: value / 10 }] : [{ percent: false, value }];
}
/** "CRIT DMG+29.5%" -> { name, sub: true, values: [{ percent, value }] }. Main stats have no plus sign. */
export function readStat(text) {
  const m = LABEL.exec(text);
  if (!m) return null;
  const rest = text.slice(m[0].length).replace(/\(?\s*un\s*activated.*$/i, "");
  return { name: NAMES.find((n) => norm(n) === norm(m[1])), sub: /^\s*\+\s*\d/.test(rest), values: values(rest) };
}
const readings = (row) => (typeof row === "string" ? [row] : [row.text, ...(row.again || [])]).map((t) => String(t).trim()).filter(Boolean);
const label = (s) => `${s.name} ${text(s)}`, text = (s) => (s.percent ? `${s.value.toFixed(1)}%` : String(s.value));

/**
 * Reads one artifact from the panel's rows, top to bottom. A row is a string, or
 * { text, again } with more readings of the same row. Where readings differ, the one the game's values allow counts.
 * Returns { relic, issues }. Only an artifact without issues should be used.
 */
export function parsePanel(rows) {
  const lines = rows.map(readings).filter((r) => r.length), issues = [];
  let piece = null, at = -1;
  for (let i = 0; i < lines.length && !piece; i++) {
    for (const t of lines[i]) { piece ||= closest(t, CATALOG); at = i; }
    if (!piece && lines[i + 1]) for (const a of lines[i]) for (const b of lines[i + 1]) if (!piece && (piece = closest(`${a} ${b}`, CATALOG))) at = i + 1;
  }
  // A long name can be cut off at the end.
  for (const [i, r] of lines.entries()) for (const t of r) { const start = norm(t).slice(0, -3), hits = start.length > 11 && !piece ? CATALOG.filter((p) => p.key.startsWith(start)) : []; if (hits.length === 1) [piece, at] = [hits[0], i]; }
  if (!piece) return { relic: null, issues: ["No artifact name found. The game must be in English, with one artifact's details open."] };
  const relic = { setId: piece.set, set: SETS[piece.set].name, name: piece.name, slot: piece.slot, rarity: null, level: null, main: null, subs: [], preview: [], equipped: lines.flat().some((t) => /\bequipped\s*:/i.test(t)) };

  // Substats have a plus sign and stand together. Everything between the name and them is the main stat and the level.
  const body = lines.slice(at + 1), stats = body.map((r) => r.map(readStat).filter(Boolean)), isSub = (i) => stats[i]?.some((s) => s.sub);
  const first = body.findIndex((_, i) => isSub(i)), top = first < 0 ? body : body.slice(0, first), found = [];
  for (let i = first; i >= 0 && i < body.length && found.length < 4; i++) {
    if (!isSub(i)) { if (body[i].some((t) => /^\W*\(?un\s*activated/i.test(t)) && found.length) found.at(-1).locked = true; if (stats[i].length || body[i].some((t) => /piece\s*set/i.test(t) || closest(t.replace(/\(\d\)?\W*$/, ""), SET_LIST))) break; continue; }
    found.push({ options: stats[i].filter((s) => s.sub), locked: body[i].some((t) => /un\s*activated/i.test(t)) });
  }
  // The panel names the slot and the set too, so a wrong name does not go unnoticed.
  const place = top.flat().map((t) => closest(t, PLACE_LIST)).find(Boolean), set = body.slice(Math.max(0, first)).flat().map((t) => closest(t.replace(/\(\d\)?\W*$/, ""), SET_LIST)).find(Boolean);
  if ((place && place.slot !== piece.slot) || (set && set.id !== piece.set)) issues.push(`The name reads as ${piece.name}, but the rest of the panel is about another artifact.`);

  const levels = new Set(), numbers = [], named = new Set();
  for (const r of top) for (const t of r) {
    const level = /^\D{0,4}\+\s*(\d{1,2})(?![\d.,%])/.exec(t), s = readStat(t);
    if (s) { named.add(s.name); numbers.push(...s.values); }
    else if (level) { if (Number(level[1]) <= 20) levels.add(Number(level[1])); }
    else if (/^\W{0,3}\d[\d.,]*\s*%?(?:\s+\D{0,4})?$/.test(t)) numbers.push(...values(t));
  }
  const mains = SLOT_MAINS[piece.slot].filter(([n]) => piece.slot < 3 || !named.size || named.has(n)), fits = [];
  for (const rarity of piece.rarities) for (const [name, percent] of mains) table(MAINS, rarity, name, percent).forEach((value, level) => {
    if ((!levels.size || levels.has(level)) && numbers.some((n) => n.percent === percent && n.value === value)) fits.push({ rarity, level, main: { name, percent, value } });
  });
  const rollsOf = (o, rarity) => table(SUBS, rarity, o.name, o.percent)?.[o.value] || 0, choices = found.map((f) => different(f.options.flatMap((s) => s.values.map((v) => ({ name: s.name, ...v })))));
  const problems = (fit) => {
    const out = [], seen = new Set([label({ ...fit.main, value: 0 })]), subs = [], steps = Math.floor(fit.level / 4), least = Math.min(4, fit.rarity - 2 + steps);
    let rolls = 0;
    choices.forEach((options, i) => {
      const possible = options.filter((o) => rollsOf(o, fit.rarity)), s = possible[0] || options[0];
      if (!s) { out.push("The value of a substat could not be read."); return; }
      if (!possible.length) out.push(`${label(s)} is not a possible substat value.`);
      if (possible.length > 1) out.push(`Check ${s.name}: it reads as ${possible.map(label).join(" or ")}.`);
      const kind = label({ ...s, value: 0 });
      if (seen.has(kind)) out.push(`${s.name} appears twice.`);
      seen.add(kind); subs.push({ name: s.name, percent: s.percent, value: s.value, locked: found[i].locked });
      if (!found[i].locked) rolls += rollsOf(s, fit.rarity);
    });
    const open = subs.filter((s) => !s.locked);
    if (open.length < least) out.push(`Only ${open.length} of at least ${least} substats could be read.`);
    if (rolls > fit.rarity - 1 + steps) out.push(`These substats need more upgrades than +${fit.level} gives.`);
    return { ...fit, subs, out };
  };
  const tried = fits.map(problems).sort((a, b) => a.out.length - b.out.length || b.rarity - a.rarity), good = tried.filter((t) => !t.out.length);
  if (!numbers.length) issues.push("The main stat's value could not be read.");
  else if (!fits.length) issues.push(`${[...named].join(" or ") || "The main stat"} ${different(numbers).map(text).join(" or ")} is not possible on this ${PLACES[piece.slot - 1].split(" ")[0].toLowerCase()}${levels.size ? ` at +${[...levels].join(" or +")}` : ""}.`);
  const kinds = different(good.map((t) => t.main.name));
  if (kinds.length > 1) issues.push(named.size ? `The main stat reads as ${kinds.join(" or ")}.` : "The main stat's name could not be read. Add it in front of its value.");
  else if (good.length > 1) issues.push(`This could be ${good.map((t) => `${t.rarity}-star +${t.level}`).join(" or ")}.`);
  const best = tried[0] || problems({ rarity: Math.max(...piece.rarities), level: [...levels][0] ?? 0, main: { name: [...named][0] || mains[0][0], ...(numbers[0] || { percent: false, value: 0 }) } });
  if (tried.length) issues.push(...best.out);
  const clean = ({ name, percent, value }) => ({ name, percent, value });
  Object.assign(relic, { rarity: best.rarity, level: tried.length || levels.size ? best.level : null, main: numbers.length ? best.main : null, subs: best.subs.filter((s) => !s.locked).map(clean), preview: best.subs.filter((s) => s.locked).map(clean) });
  return { relic, issues };
}

/** The panel's text for an artifact. parsePanel reads it back, so it doubles as the format for fixing one by hand. */
export const asText = (r) => [r.name, r.main ? label(r.main) : "", r.level === null ? "+" : `+${r.level}`, ...r.subs.map((s) => `${s.name}+${text(s)}`), ...r.preview.map((s) => `${s.name}+${text(s)} (unactivated)`)].filter(Boolean).join("\n");
/** Two scans of the same artifact get the same key. */
export const relicKey = (r) => [r.setId, r.slot, r.rarity, r.level, label(r.main), ...[...r.subs, ...r.preview].map(label).sort()].join("|");
const GOOD_SLOTS = [null, "flower", "plume", "sands", "goblet", "circlet"], GOOD_SETS = new Map(Object.entries(SETS).map(([id, s]) => [norm(s.key), Number(id)]));
const GOOD_STATS = { hp: "HP", atk: "ATK", def: "DEF", eleMas: "Elemental Mastery", enerRech_: "Energy Recharge", critRate_: "CRIT Rate", critDMG_: "CRIT DMG", heal_: "Healing Bonus", ...Object.fromEntries(["Physical", ...ELEMENTS].map((e) => [`${e.toLowerCase()}_dmg_`, `${e} DMG`])) };
const goodStat = (key) => { const percent = key.endsWith("_"), name = GOOD_STATS[key] || GOOD_STATS[key.replace(/_$/, "")]; if (!name) throw new Error(key); return { name, percent }; };
/** One artifact of a GOOD file, see ../../gear-file.js. */
export function fromFile(a) {
  const set = GOOD_SETS.get(norm(a.setKey)), slot = GOOD_SLOTS.indexOf(a.slotKey), level = Number(a.level), rarity = Number(a.rarity), title = `${SETS[set]?.name || a.setKey} ${a.slotKey} +${level}`;
  if (rarity < 3) return { name: title, why: "The planner only uses artifacts with 3 stars or more." };
  const piece = CATALOG.find((p) => p.set === set && p.slot === slot);
  if (!piece) return { name: title, why: "The planner doesn't know this set yet." };
  const main = goodStat(a.mainStatKey), value = table(MAINS, rarity, main.name, main.percent)?.[level];
  if (value === undefined) return { name: title, why: `This main stat or level is not possible with ${rarity} stars.` };
  const subs = (list) => (list || []).filter((s) => s.key && s.value > 0).map((s) => { const one = goodStat(s.key); return { ...one, value: nearest(Object.keys(table(SUBS, rarity, one.name, one.percent) || {}).map(Number), s.value, one.percent ? 0.051 : 0.51) }; });
  return { relic: { setId: set, set: SETS[set].name, name: piece.name, slot, rarity, level, main: { ...main, value }, subs: subs(a.substats), preview: subs(a.unactivatedSubstats), equipped: !!a.location } };
}
/** What ../../relics-ui.js and ../../relic-scan-ui.js need, the same for every game. */
export const scanner = { layout: "genshin", load: async () => null, parse: parsePanel, asText, keyOf: relicKey, fromFile, sample: "Artifact name\nHP 4780\n+20\nCRIT Rate+3.9%\nATK+19" };
