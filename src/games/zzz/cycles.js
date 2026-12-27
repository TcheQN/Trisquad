// Which endgame cycle is live. Shiyu Defense and Deadly Assault both run for two
// weeks and switch at 04:00 server time, one week apart. `end` is the last full
// day. Sources, read 2026-12-27 (both credit the ZZZ Wiki, CC BY-SA 3.0):
//   https://zenlesscodes.com/endgame/shiyu-defense-2026-12-25/
//   https://zenlesscodes.com/endgame/deadly-assault-2026-12-18/
// `weaknesses` take 20% more damage. `res` is a resistance in percent.
const DAY = 86400000, RUN = 14;
const MODES = [
  { id: "shiyu-defense", name: "Shiyu Defense", first: "2026-12-25" },
  { id: "deadly-assault", name: "Deadly Assault", first: "2026-12-18" },
];
const iso = (ms) => new Date(ms).toISOString().slice(0, 10);

/** The cycle of a mode that a day belongs to: { cycle, window }. A cycle is named after its first day. */
export function cycleOf(id, day) {
  const first = Date.parse(MODES.find((m) => m.id === id).first), start = first + Math.floor((Date.parse(day) - first) / DAY / RUN) * RUN * DAY;
  const name = new Date(start).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
  return { cycle: name, window: { start: iso(start), end: iso(start + (RUN - 1) * DAY) } };
}

const foe = (id, name, weaknesses, resists = [], note = "") => ({ id, name, weaknesses, verified: false, note: [resists.length && `Resists ${resists.join(" and ")}.`, note].filter(Boolean).join(" "), res: Object.fromEntries(resists.map((el) => [el.toLowerCase(), 20])) });
const UNKNOWN = [{ id: "unknown", name: "Not added yet", weaknesses: [], note: "The planner doesn't have this cycle's enemies yet. Tap the weaknesses you see in the game." }];

/** What is known about a cycle, by the day it starts: { summary, conditions, stages }. */
const DETAILS = {
  "shiyu-defense": { "2026-12-25": {
    summary: "The hardest part has three rooms with one level 70 boss each, and one squad for each room. Damage and defeated enemies give points, up to 50,000 in all. A room's targets are 8,000, 16,000 and 25,000 points.",
    conditions: [
      { label: "Room 1", note: "Anomaly agents have 15% more ATK. An Electric Attribute Anomaly gives the squad 40% more Disorder DMG and 40 Anomaly Proficiency for 15 seconds." },
      { label: "Room 2", note: "Agents deal 30% more Fire DMG. An Armorer's EX Special Attack gives them 10% DEF, and the squad 20% more Sharp DMG and Daze, for 15 seconds." },
      { label: "Room 3", note: "Agents have 15% more Max HP and deal 30% more Sheer DMG. A Rupture agent's Ultimate gives 30% CRIT DMG for 20 seconds." },
      { label: "Earlier frontiers", note: "Frontiers 1 to 4 are easier and aren't listed here." },
    ],
    stages: [
      { id: "room-1", name: "Room 1", buff: "Anomaly agents have 15% more ATK. Electric Attribute Anomalies raise Disorder DMG and Anomaly Proficiency.", enemies: [foe("mirage-archer", "A-H0L0 Type Intelligent Tactical Construct - Mirage Archer Unit", ["Physical", "Ether"], ["Fire"])] },
      { id: "room-2", name: "Room 2", buff: "Agents deal 30% more Fire DMG. Armorers get more from their EX Special Attack.", enemies: [foe("tepes", "Metamorphosed - Tepes", ["Fire", "Electric"], ["Ice"])] },
      { id: "room-3", name: "Room 3", buff: "Agents have 15% more Max HP and deal 30% more Sheer DMG.", enemies: [foe("thracian", "Miasmic - Thracian", ["Ether", "Wind"], ["Electric"])] },
    ],
  } },
  "deadly-assault": { "2026-12-18": {
    summary: "Three level 70 bosses, one squad each, plus a harder Adversity fight. The targets are 6,000, 14,000 and 20,000 points, and 10,000, 20,000 and 30,000 in Adversity.",
    conditions: [{ label: "Buffs to pick", note: "Pierce, Ruinveil and Reverse Surge. The planner's sources don't say what they do, so the estimate leaves them out. Enter what the game shows in the damage panel." }],
    stages: [
      { id: "trial-1", name: "Trial 1", buff: "The boss takes 40% less Anomaly DMG and 15% more Laceration DMG while Stunned.", enemies: [foe("nameless-kelim", "Newborn Chain - Nameless Kelim", ["Fire"], ["Ice"], "A Shutdown on its Control Skill raises its Stun DMG Multiplier by 35%.")] },
      { id: "trial-2", name: "Trial 2", buff: "The boss takes 50% more CRIT DMG while Stunned.", enemies: [foe("ye-shiyuan", "Ye Shiyuan the Thrall", ["Ice", "Physical", "Wind"], ["Electric"], "It takes turns with Sobek. Each switch lowers its DEF by 8% and raises its Anomaly Buildup resistance by 15%, up to 3 times.")] },
      { id: "trial-3", name: "Trial 3", buff: "Each Attribute Anomaly makes the boss take 7.5% more Anomaly DMG and 5% more Vortex DMG for 10 seconds, up to 3 times.", enemies: [foe("girtablullu", "Girtablullu", ["Wind"])] },
      { id: "adversity", name: "Adversity", buff: "Each Attribute Anomaly makes the boss take 10% more Attribute Anomaly DMG for 10 seconds, up to 3 times.", enemies: [foe("stagnant-aberrant", "Integrated - Girtablullu - Stagnant Aberrant", ["Fire"], [], "Impaired or Shutdown gives 40 Anomaly Proficiency and 15% Laceration DMG for 15 seconds.")] },
    ],
  } },
};
const STAGES = { "shiyu-defense": ["Room 1", "Room 2", "Room 3"], "deadly-assault": ["Trial 1", "Trial 2", "Trial 3", "Adversity"] };
const empty = (id) => ({ summary: "", conditions: [], stages: STAGES[id].map((name) => ({ id: name.toLowerCase().replace(" ", "-"), name, buff: "Not added yet.", enemies: UNKNOWN })) });

/** Both modes with their cycle on that day. */
export const currentModes = (day) => MODES.map(({ id, name }) => { const c = cycleOf(id, day); return { id, name, ...c, ...(DETAILS[id][c.window.start] || empty(id)) }; });
