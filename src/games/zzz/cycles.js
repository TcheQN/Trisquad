// Which endgame cycle is live. Shiyu Defense and Deadly Assault each run for about
// two weeks and switch at 04:00 server time, one week apart. `end` is the last full
// day. Dates, bosses and effects are in cycles-shipped.js, which
// tools/update-zenless-endgame.mjs writes. `weaknesses` take 20% more damage. `res`
// is a resistance in percent.
import { SHIPPED } from "./cycles-shipped.js";

/** Stage effects that the data has wrong, as { mode: { first day: { stage: text } } }, with the source. */
export const FIXES = {
  // zenlesscodes.com/endgame/deadly-assault-2026-12-18/, read 2026-12-27 (credits the ZZZ Wiki, CC BY-SA 3.0). The data still has the cycle before.
  "deadly-assault": { "2026-12-18": { "trial-1": "The boss takes 40% less Anomaly DMG. A Shutdown on its Control Skill raises its Stun DMG Multiplier by 35% and the squad's Laceration DMG by 30%. While it is Stunned, the squad deals 15% more Laceration DMG." } },
};

const DAY = 86400000, RUN = 14 * DAY;
const MODES = [{ id: "shiyu-defense", name: "Shiyu Defense" }, { id: "deadly-assault", name: "Deadly Assault" }];
const iso = (ms) => new Date(ms).toISOString().slice(0, 10), number = (n) => n.toLocaleString("en-US");
const targets = (list) => `${number(list[0])}, ${number(list[1])} and ${number(list[2])}`;
const known = (id) => SHIPPED.filter((c) => c.id === id);
const UNKNOWN = [{ id: "unknown", name: "Not added yet", weaknesses: [], note: "The planner doesn't have this cycle's enemies yet. Tap the weaknesses you see in the game." }];
const STAGES = { "shiyu-defense": ["Room 1", "Room 2", "Room 3"], "deadly-assault": ["Trial 1", "Trial 2", "Trial 3", "Adversity"] };

/** The first and last day of the cycle a day belongs to. Outside the known ones, it counts on in steps of two weeks. */
function windowOf(id, day) {
  const list = known(id).map((c) => c.window), at = list.find((w) => w.start <= day && day <= w.end);
  if (at) return at;
  const after = list.filter((w) => w.end < day).at(-1), from = after ? Date.parse(after.end) + DAY : Date.parse(list[0].start), start = from + Math.floor((Date.parse(day) - from) / RUN) * RUN;
  return { start: iso(start), end: iso(start + RUN - DAY) };
}
/** The cycle of a mode that a day belongs to: { cycle, window }. A cycle is named after its first day. */
export function cycleOf(id, day) {
  const window = windowOf(id, day);
  return { cycle: new Date(window.start).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" }), window };
}

/** What is known about a cycle: { summary, conditions, stages }. */
function detailsOf(id, start) {
  const c = known(id).find((x) => x.window.start === start);
  if (!c) return { summary: "", conditions: [], stages: STAGES[id].map((name) => ({ id: name.toLowerCase().replace(" ", "-"), name, buff: "Not added yet.", enemies: UNKNOWN })) };
  const stages = c.stages.map((s) => ({ ...s, buff: FIXES[id]?.[start]?.[s.id] || s.buff }));
  if (id === "shiyu-defense") return { stages, conditions: [{ label: "Earlier frontiers", note: "Frontiers 1 to 4 are easier and aren't listed here." }],
    summary: `The hardest part has three rooms with one level 70 boss each, and one squad for each room. Damage and defeated enemies give points, up to 50,000 in all. A room's targets are ${targets(c.goals)} points.` };
  return { stages, conditions: c.picks.map((p) => ({ label: `Buff to pick: ${p.label}`, note: p.note })),
    summary: `Three level 70 bosses, one squad each, plus a harder Adversity fight. You pick one buff for each fight. The targets are ${targets(c.goals)} points, and ${targets(c.hardGoals)} in Adversity.` };
}

/** Both modes with their cycle on that day. */
export const currentModes = (day) => MODES.map(({ id, name }) => { const c = cycleOf(id, day); return { id, name, ...c, ...detailsOf(id, c.window.start) }; });
