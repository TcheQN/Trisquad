// Which endgame cycle is live. Spiral Abyss starts on the 16th of each month and
// Imaginarium Theater on the 1st, both at 04:00 server time. Stygian Onslaught
// comes once per version, so its dates are listed here. `end` is the last full
// day, and a cycle switches at 04:00 the next morning. Sources, read 2026-12-27:
//   https://www.icy-veins.com/genshin-impact/stygian-onslaught
//   https://genshin-build.com/events/spiral-abyss
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const iso = (y, m, d) => new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10);

/** Earlier seasons stay here, so records that are still on HoYoLAB can be told apart. */
export const STYGIAN = [
  { cycle: "Version 7.3", window: { start: "2026-12-23", end: "2027-01-25" } },
];

/** The cycle of a mode that a day belongs to: { cycle, window }, or null when it isn't known. */
export function cycleOf(id, day) {
  const [y, m, d] = day.split("-").map(Number);
  if (id === "imaginarium-theater") return { cycle: `${MONTHS[m - 1]} ${y}`, window: { start: iso(y, m - 1, 1), end: iso(y, m, 0) } };
  if (id === "spiral-abyss") {
    const first = d >= 16 ? m - 1 : m - 2, start = iso(y, first, 16);
    return { cycle: `${MONTHS[(first + 12) % 12]} ${start.slice(0, 4)}`, window: { start, end: iso(y, first + 1, 15) } };
  }
  return STYGIAN.find((s) => s.window.start <= day && day <= s.window.end) || null;
}

const MODES = [
  { id: "spiral-abyss", name: "Spiral Abyss" },
  { id: "imaginarium-theater", name: "Imaginarium Theater" },
  { id: "stygian-onslaught", name: "Stygian Onslaught" },
];
/** Every mode with its cycle on that day. Between two Stygian seasons, the latest one is shown. */
export const currentModes = (day) => MODES.map((m) => {
  const known = cycleOf(m.id, day) || STYGIAN.filter((s) => s.window.start <= day).at(-1) || STYGIAN[0];
  return { ...m, cycle: known.cycle, window: known.window, summary: "", conditions: [], stages: [] };
});
