// Zenless Zone Zero's endgame effects for the damage estimate, checked 2026-12-27.
// `effect` answers in the engine's names, as shares: "stat", "stat.element" or
// "stat:damage type". Sources are in cycles.js. Deadly Assault's Pierce, Ruinveil
// and Reverse Surge aren't here, because those sources don't say what they do.
const shiyu = { modes: ["shiyu-defense"], window: { start: "2026-12-25", end: "2027-01-07" } }, assault = { modes: ["deadly-assault"], window: { start: "2026-12-18", end: "2026-12-31" } };
const here = (label) => ({ id: "here", label, type: "flag", default: true });
const times = (id, label, max) => ({ id, label, type: "count", default: max, max });

export const BONUSES = [
  { ...shiyu, id: "shiyu-anomaly-atk", name: "Anomaly agents' ATK +15%", cycle: "Room 1", text: "Anomaly agents have 15% more ATK.", conditions: [here("Fighting in Room 1")],
    effect: (c, m) => (c.here && m.specialty === "Anomaly" ? { atk_: 0.15 } : null) },
  { ...shiyu, id: "shiyu-electric", name: "Disorder DMG +40%", cycle: "Room 1", text: "An Electric Attribute Anomaly gives the squad 40% more Disorder DMG and 40 Anomaly Proficiency for 15 seconds.", conditions: [here("Fighting in Room 1, with Electric Attribute Anomalies going off")],
    effect: (c) => (c.here ? { "dmg_:disorder": 0.4, anomProf: 40 } : null) },
  { ...shiyu, id: "shiyu-fire", name: "Fire DMG +30%", cycle: "Room 2", text: "Agents deal 30% more Fire DMG.", conditions: [here("Fighting in Room 2")],
    effect: (c) => (c.here ? { "dmg_.fire": 0.3 } : null) },
  { ...shiyu, id: "shiyu-armorer", name: "Armorer's EX Special Attack", cycle: "Room 2", text: "After an Armorer's EX Special Attack, they have 10% more DEF and the squad deals 20% more Sharp DMG and Daze for 15 seconds.", conditions: [here("Fighting in Room 2, with an Armorer in the squad")],
    notCounted: "The extra Daze isn't counted.", effect: (c, m) => (c.here ? { sharp_dmg_: 0.2, ...(m.specialty === "Armorer" && { def_: 0.1 }) } : null) },
  { ...shiyu, id: "shiyu-sheer", name: "Max HP +15%, Sheer DMG +30%", cycle: "Room 3", text: "Agents have 15% more Max HP and deal 30% more Sheer DMG.", conditions: [here("Fighting in Room 3")],
    effect: (c, m) => (c.here && m.specialty === "Rupture" ? { hp_: 0.15, sheer_dmg_: 0.3 } : null) },
  { ...shiyu, id: "shiyu-rupture", name: "Rupture CRIT DMG +30%", cycle: "Room 3", text: "A Rupture agent's Ultimate gives 30% CRIT DMG for 20 seconds.", conditions: [here("Fighting in Room 3, soon after a Rupture agent's Ultimate")],
    effect: (c, m) => (c.here && m.specialty === "Rupture" ? { crit_dmg_: 0.3 } : null) },
  { ...assault, id: "assault-kelim", name: "Nameless Kelim, Anomaly DMG −40%", cycle: "Trial 1", text: "Nameless Kelim takes 40% less Anomaly DMG.", conditions: [here("Fighting Nameless Kelim")],
    effect: (c) => (c.here ? { "dmg_:anomaly": -0.4 } : null) },
  { ...assault, id: "assault-thrall", name: "The Thrall's lower DEF", cycle: "Trial 2", text: "Each switch between Ye Shiyuan the Thrall and Sobek lowers its DEF by 8%, up to 3 times.", conditions: [here("Fighting Ye Shiyuan the Thrall"), times("switches", "Switches so far", 3)],
    notCounted: "The 50% more CRIT DMG while it is Stunned isn't counted.", effect: (c) => (c.here && c.switches ? { defIgn_: 0.08 * c.switches } : null) },
  { ...assault, id: "assault-shadow", name: "Girtablullu's Shadow", cycle: "Trial 3", text: "Each Shadow stack makes Girtablullu take 7.5% more Anomaly DMG and 5% more Vortex DMG.", conditions: [here("Fighting Girtablullu"), times("stacks", "Shadow stacks", 3)],
    effect: (c) => (c.here && c.stacks ? { "dmg_:anomaly": 0.075 * c.stacks, "dmg_:vortex": 0.05 * c.stacks } : null) },
  { ...assault, id: "assault-blight", name: "Stagnant Aberrant's Blight Mark", cycle: "Adversity", text: "Each Blight Mark makes the boss take 10% more Attribute Anomaly DMG.", conditions: [here("Fighting the Stagnant Aberrant"), times("stacks", "Blight Marks", 3)],
    effect: (c) => (c.here && c.stacks ? { "dmg_:anomaly": 0.1 * c.stacks } : null) },
];
