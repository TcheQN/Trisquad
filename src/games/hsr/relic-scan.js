// Turns the text of the game's relic panel into a relic, and checks it.
// Works on text only. relic-ocr.js gets the text from a screenshot the user took.
// Nothing here, or in relic-ocr.js, touches the game, its files or its traffic.

import { closest, norm } from "../../scan-text.js";

const STORE = "https://raw.githubusercontent.com/Mar-7th/StarRailRes/master/index_new/en/";
const SLOT = { HEAD: "Head", HAND: "Hands", BODY: "Body", FOOT: "Feet", NECK: "Planar Sphere", OBJECT: "Link Rope" };
// Stat label in the game -> [flat property, percent property] in the game data.
const STATS = {
  HP: ["HPDelta", "HPAddedRatio"], ATK: ["AttackDelta", "AttackAddedRatio"], DEF: ["DefenceDelta", "DefenceAddedRatio"],
  SPD: ["SpeedDelta", null], "CRIT Rate": [null, "CriticalChanceBase"], "CRIT DMG": [null, "CriticalDamageBase"],
  "Effect Hit Rate": [null, "StatusProbabilityBase"], "Effect RES": [null, "StatusResistanceBase"], "Break Effect": [null, "BreakDamageAddedRatioBase"],
  "Energy Regeneration Rate": [null, "SPRatioBase"], "Outgoing Healing Boost": [null, "HealRatioBase"],
  "Physical DMG Boost": [null, "PhysicalAddedRatio"], "Fire DMG Boost": [null, "FireAddedRatio"], "Ice DMG Boost": [null, "IceAddedRatio"],
  "Lightning DMG Boost": [null, "ThunderAddedRatio"], "Wind DMG Boost": [null, "WindAddedRatio"],
  "Quantum DMG Boost": [null, "QuantumAddedRatio"], "Imaginary DMG Boost": [null, "ImaginaryAddedRatio"],
};
const LABELS = Object.keys(STATS).map((name) => ({ name, key: norm(name) })).sort((a, b) => b.key.length - a.key.length);
// A label near the start of a line. Icons can be misread as a few characters before it.
const LABEL = new RegExp(`^.{0,6}?(?<![a-z])(${LABELS.map((l) => l.name.replace(/ /g, "\\s*")).join("|")})(?![a-z])`, "i");

/** The game cuts values off after the first decimal, it does not round them. */
const shown = (v, percent) => (percent ? Math.floor(v * 1000 + 1e-6) / 10 : Math.floor(v + 1e-6));

/** `data`: StarRailRes { relics, sets, main, sub }. */
export function buildCatalog({ relics, sets, main, sub }) {
  const pieces = new Map();
  for (const r of Object.values(relics)) {
    const key = norm(r.name);
    if (!pieces.has(key)) pieces.set(key, { key, name: r.name, setId: r.set_id, set: sets[r.set_id]?.name || "", slot: SLOT[r.type], rarities: {} });
    // Some pieces are listed twice, as the usual drop and as a gift with a fixed main stat.
    const known = pieces.get(key).rarities[r.rarity]?.main || [];
    const extra = Object.values(main[r.main_affix_id].affixes).filter((a) => !known.some((k) => k.property === a.property));
    pieces.get(key).rarities[r.rarity] = { maxLevel: r.max_level, main: [...known, ...extra], sub: Object.values(sub[r.sub_affix_id].affixes) };
  }
  return [...pieces.values()];
}

let loading = null;
/** Loads the public relic list once. */
export function loadCatalog() {
  loading ||= Promise.all(["relics", "relic_sets", "relic_main_affixes", "relic_sub_affixes"].map(async (f) => {
    const res = await fetch(`${STORE}${f}.json`);
    if (!res.ok) throw new Error();
    return res.json();
  })).then(([relics, sets, main, sub]) => buildCatalog({ relics, sets, main, sub }))
    .catch(() => { loading = null; throw new Error("Could not load the relic list from GitHub. Try again."); });
  return loading;
}

/** The relic piece a line names. */
export const findPiece = closest;

const number = (text) => {
  const m = String(text ?? "").match(/(?:^|[^\d.,])(\d{1,4}(?:,\d{3})*(?:\.\d)?)\s*(%?)[^\w%]*$/);
  return m && { value: Number(m[1].replace(",", "")), percent: m[2] === "%" || m[1].includes("."), point: m[1].includes(".") };
};

/**
 * "CRIT DMG 17.4%" -> { name, options: [{ name, percent, value }] }. Icons in front of the label are ignored.
 * `again` is one or more extra readings of the value alone. Where they differ, each is an option.
 */
export function readStat(text, again) {
  const m = text.match(LABEL);
  if (!m) return null;
  const name = LABELS.find((l) => l.key === norm(m[1])).name;
  const [flat, ratio] = STATS[name];
  const options = [];
  for (const n of [text.slice(m[0].length), ...[again].flat()].map(number)) {
    if (!n) continue;
    // The game shows percentages with exactly one decimal, so a lost % sign or a lost point can be put back.
    const percent = !flat || (Boolean(ratio) && n.percent);
    const o = { name, percent, value: percent && !n.point ? n.value / 10 : n.value };
    if (!options.some((x) => x.value === o.value && x.percent === o.percent)) options.push(o);
  }
  return { name, options };
}

const property = (s) => STATS[s.name][s.percent ? 1 : 0];

/** Fewest upgrades that give this value, or 0 if the game cannot show it. */
export function rollsFor(stat, rarity) {
  const affix = rarity.sub.find((a) => a.property === property(stat));
  if (!affix) return 0;
  for (let n = 1; n <= 6; n++) {
    for (let k = 0; k <= affix.step_num * n; k++) if (shown(affix.base * n + affix.step * k, stat.percent) === stat.value) return n;
  }
  return 0;
}

const label = (s) => `${s.name} ${s.percent ? `${s.value.toFixed(1)}%` : s.value}`;

/**
 * Reads one relic from the panel's lines, top to bottom: [{ text, again, light }] or plain strings.
 * `again` is one or more extra readings of the line's number, and `light` is how bright the line is.
 * Both are optional. A stat the game has not unlocked yet is shown dimmed.
 * Returns { relic, issues }. Only a relic without issues should be used.
 */
export function parsePanel(lines, catalog) {
  const rows = lines.map((l) => (typeof l === "string" ? { text: l } : l)).filter((l) => l.text.trim());
  const issues = [];
  let piece = null, at = -1;
  for (let i = 0; i < rows.length && !piece; i++) {
    piece = findPiece(rows[i].text, catalog);
    at = i;
    if (!piece && rows[i + 1]) { piece = findPiece(`${rows[i].text} ${rows[i + 1].text}`, catalog); if (piece) at = i + 1; }
  }
  if (!piece) return { relic: null, issues: ["No relic name found. The game must be in English, with one relic's details open."] };

  let level = null;
  const stats = [];
  for (const row of rows.slice(at + 1)) {
    const stat = readStat(row.text, row.again);
    if (stat) { stats.push({ ...stat, light: row.light }); if (stats.length === 5) break; continue; }
    if (stats.length) break;
    const m = row.text.match(/\+\s*(\d{1,2})(?!\d)/);
    if (m && level === null) level = Number(m[1]);
  }
  const equipped = rows.slice(at + 1).some((r) => /\bequipped\b/i.test(r.text));
  const relic = { setId: piece.setId, set: piece.set, name: piece.name, slot: piece.slot, rarity: null, level, main: null, subs: [], preview: [], equipped };
  const [first, ...rest] = stats;
  if (level === null) issues.push("The level could not be read.");
  if (!first) issues.push("The main stat could not be read.");
  relic.main = first?.options[0] || null;
  relic.subs = rest.map((s) => s.options[0]).filter(Boolean);
  if (first && !relic.main) issues.push(`The value of ${first.name} could not be read.`);
  if (issues.length) return { relic, issues };

  // The panel shows rarity only as colour and stars. The main stat's value gives it away.
  const fits = [];
  for (const [rarity, r] of Object.entries(piece.rarities)) for (const main of first.options) {
    const affix = r.main.find((a) => a.property === property(main));
    if (affix && level <= r.maxLevel && shown(affix.base + affix.step * level, main.percent) === main.value) fits.push({ rarity: Number(rarity), main });
  }
  if (!fits.length) { issues.push(`${label(relic.main)} is not possible on this piece at +${level}.`); return { relic, issues }; }
  // Slow boots can match two rarities. The substats decide, if they can.
  const able = fits.filter((f) => rest.every((s) => s.options.some((o) => rollsFor(o, piece.rarities[f.rarity]))));
  const pick = (able.length ? able : fits).sort((a, b) => b.rarity - a.rarity)[0];
  relic.rarity = pick.rarity;
  relic.main = pick.main;
  if (able.length > 1) issues.push(`This could be a ${able.map((f) => `${label(f.main)} ${f.rarity}-star`).join(" or a ")} relic.`);

  const rarity = piece.rarities[relic.rarity];
  let rolls = 0;
  const seen = new Set([property(relic.main)]), subs = [];
  for (const s of rest) {
    const possible = s.options.filter((o) => rollsFor(o, rarity));
    const chosen = possible[0] || s.options[0];
    if (!chosen) { issues.push(`The value of ${s.name} could not be read.`); continue; }
    if (!possible.length) issues.push(`${label(chosen)} is not a possible substat value.`);
    if (possible.length > 1) issues.push(`Check ${s.name}: it reads as ${possible.map(label).join(" or ")}.`);
    if (seen.has(property(chosen))) issues.push(`${s.name} appears twice.`);
    seen.add(property(chosen));
    rolls += rollsFor(chosen, rarity);
    subs.push({ ...chosen, light: s.light });
  }
  const steps = Math.floor(level / 3), last = subs.at(-1);
  if (level < 3 && last?.light != null && subs.length > 1) {
    const others = subs.slice(0, -1).map((s) => s.light).sort((a, b) => a - b);
    if (last.light < others[Math.floor(others.length / 2)] * 0.8) relic.preview = [subs.pop()];
  }
  const clean = ({ name, percent, value }) => ({ name, percent, value });
  relic.subs = subs.map(clean);
  relic.preview = relic.preview.map(clean);
  const least = Math.min(4, relic.rarity - 2 + steps);
  if (relic.subs.length < least) issues.push(`Only ${relic.subs.length} of at least ${least} substats could be read.`);
  if (rolls > relic.rarity - 1 + steps) issues.push(`These substats need more upgrades than +${level} gives.`);
  return { relic, issues };
}

/** The panel's text for a relic. parsePanel reads it back, so it doubles as the format for fixing one by hand. */
export const asText = (r) => [r.name, r.level === null ? "+" : `+${r.level}`, r.main && label(r.main), ...r.subs.map(label), ...r.preview.map(label)].filter(Boolean).join("\n");

/** Two scans of the same relic get the same key. */
export const relicKey = (r) => [r.setId, r.slot, r.rarity, r.level, label(r.main), ...[...r.subs, ...r.preview].map(label).sort()].join("|");

const entry = (s) => ({ key: s.name + (s.percent && s.name !== "SPD" ? "_" : ""), value: s.value });

/**
 * The HSR-Scanner v4 file, which Fribbels Star Rail Optimizer imports.
 * `source` has to be a name the optimizer knows. The relics were read by this planner.
 * Lock marks are not read, and `location` stays empty because the panel shows the wearer only as a picture.
 */
export function toScannerFile(relics) {
  return {
    source: "HSR-Scanner", build: "v1.2.0", version: 4,
    metadata: { uid: null, trailblazer: "Stelle" },
    light_cones: [], characters: [],
    relics: relics.map((r, i) => ({
      set_id: r.setId, name: r.name, slot: r.slot, rarity: r.rarity, level: r.level, mainstat: r.main.name,
      substats: r.subs.map(entry), preview_substats: r.preview.map(entry),
      location: "", lock: false, discard: false, _uid: `relic_${i + 1}`,
    })),
  };
}

/** One relic of an HSR-Scanner or Reliquary Archiver file, see ../../gear-file.js. */
export function fromFile(r, catalog) {
  const piece = catalog.find((p) => String(p.setId) === String(r.set_id) && p.slot === r.slot), level = Number(r.level), rarity = Number(r.rarity), title = `${piece?.name || `${r.name} ${r.slot}`} +${level}`;
  if (!piece) return { name: title, why: "The planner doesn't know this set yet." };
  const able = piece.rarities[rarity], affix = STATS[r.mainstat].map((p) => p && able?.main.find((a) => a.property === p)).find(Boolean);
  if (!affix || level > able.maxLevel) return { name: title, why: `This main stat or level is not possible with ${rarity} stars.` };
  const percent = affix.property === STATS[r.mainstat][1];
  // The game cuts decimals off, and some scanners write them all.
  const subs = (list) => (list || []).filter((s) => s.key && s.value > 0).map((s) => { const name = s.key.replace(/_$/, ""), part = !STATS[name][0] || s.key.endsWith("_"); return { name, percent: part, value: part ? Math.floor(s.value * 10 + 0.01) / 10 : Math.floor(s.value + 0.001) }; });
  return { relic: { setId: piece.setId, set: piece.set, name: piece.name, slot: piece.slot, rarity, level, main: { name: r.mainstat, percent, value: shown(affix.base + affix.step * level, percent) }, subs: subs(r.substats), preview: subs(r.preview_substats), equipped: !!r.location } };
}

/** What ../../relics-ui.js and ../../relic-scan-ui.js need, the same for every game. */
export const scanner = {
  layout: "hsr", load: loadCatalog, parse: parsePanel, asText, keyOf: relicKey, fromFile, sample: "Relic name\n+15\nHP 705\nSPD 2",
  /** A list for another tool, or nothing. */
  file: { label: "Download for Fribbels optimizer", name: "relics.json", make: toScannerFile },
};
