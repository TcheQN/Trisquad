// Settings and their defaults. No page code here, so tests can run it.
export const SQUAD_COUNTS = [3, 5, 10, 20];
export const ENEMY_SOURCES = {
  own: { name: "My corrections", note: "Weaknesses you changed by tapping an element on an enemy." },
  files: { name: "Community game data", note: "Enemies, weaknesses and dates from a public copy that players keep online. It comes with each planner update. Nothing here is read from the game on your PC." },
  notes: { name: "Community guides", note: "Enemies the planner came with. Always used when nothing above has an answer." },
};
const DEFAULTS = { squadCount: 5, ownedOnly: false, avoidUsed: true, enemySources: [["own", true], ["files", true], ["notes", true]] };

/** Saved settings with gaps filled in, so older saves keep working. */
export function withDefaults(saved = {}) {
  const s = { ...structuredClone(DEFAULTS), ...saved };
  const known = (Array.isArray(s.enemySources) ? s.enemySources : []).filter((x) => Array.isArray(x) && ENEMY_SOURCES[x[0]]);
  s.enemySources = [...known, ...DEFAULTS.enemySources.filter(([id]) => !known.some((x) => x[0] === id))].map(([id, on]) => [id, id === "notes" || !!on]);
  return s;
}
/** Moves one source up (-1) or down (1). */
export function moveSource(list, id, by) {
  const i = list.findIndex((x) => x[0] === id), j = i + by, out = [...list];
  if (i < 0 || j < 0 || j >= out.length) return out;
  [out[i], out[j]] = [out[j], out[i]];
  return out;
}
const place = (list, id) => { const i = list.findIndex((x) => x[0] === id && x[1]); return i < 0 ? Infinity : i; };
/** True when source `a` is switched on and ranks above `b`. */
export const outranks = (list, a, b) => place(list, a) < place(list, b);
