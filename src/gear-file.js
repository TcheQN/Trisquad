// Reads the .json a gear scanner writes, for every game. These files come from other people's tools:
// GOOD (Genshin), ZOD (Zenless) and the HSR-Scanner format (Star Rail). Nothing here runs or needs a scanner.
const FORMATS = [
  { game: "genshin", items: "artifacts", weapons: "weapons", is: (f) => f.format === "GOOD" },
  { game: "zzz", items: "discs", weapons: "wengines", is: (f) => f.format === "ZOD" || f.format === "ZOOD" },
  { game: "hsr", items: "relics", weapons: "light_cones", is: (f) => Array.isArray(f.relics) && (!f.relics.length || "set_id" in Object(f.relics[0])) },
];

/** The text of a file -> { game, items, weapons, source }. Throws a sentence for the player if it is something else. */
export function openGearFile(text) {
  let file;
  try { file = JSON.parse(text.replace(/^\uFEFF/, "")); } catch { throw new Error("This isn't a readable .json file."); }
  const format = file && typeof file === "object" ? FORMATS.find((f) => f.is(file)) : null;
  if (!format) throw new Error("This .json isn't from a scanner the planner knows.");
  const listOf = (k) => (Array.isArray(file[k]) ? file[k] : []), items = listOf(format.items), weapons = listOf(format.weapons);
  if (!items.length && !weapons.length) throw new Error(`This file has no ${format.items} in it. Turn them on in the scanner's export settings.`);
  return { game: format.game, items, weapons, source: typeof file.source === "string" ? file.source.slice(0, 40) : "" };
}

/**
 * Every piece in the reader's shape, checked the same way as a screenshot: { relics, failed: [{ name, why }] }.
 * `scan` is the game's `scanner`, and `catalog` what its load() gave. Its fromFile(item, catalog) turns one item
 * into { relic } with the values the game shows, or { name, why }.
 */
export function readGear(items, scan, catalog) {
  const relics = [], failed = [];
  for (const item of items) {
    let made;
    try { made = scan.fromFile(item, catalog); } catch { made = { name: "A piece", why: "Its details are incomplete." }; }
    if (!made.relic) { failed.push(made); continue; }
    const { preview, ...rest } = made.relic, { relic, issues } = scan.parse(scan.asText({ ...rest, preview: [] }).split("\n"), catalog);
    // The file says how many stars a piece has, so two possible answers are no problem here.
    const wrong = issues.filter((x) => !x.startsWith("This could be"));
    if (!relic || wrong.length) failed.push({ name: `${rest.name || rest.set} +${rest.level}`, why: wrong[0] });
    else relics.push({ ...relic, rarity: rest.rarity, preview, equipped: rest.equipped });
  }
  return { relics, failed };
}
/** The value of `all` closest to `value`, or `value` itself when none is near. Scanners round in different ways. */
export const nearest = (all, value, by) => { const best = all.reduce((a, b) => (Math.abs(b - value) < Math.abs(a - value) ? b : a), Infinity); return Math.abs(best - value) <= by ? best : value; };
