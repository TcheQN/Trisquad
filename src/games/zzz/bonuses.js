// Zenless Zone Zero's endgame effects for the damage estimate, checked 2026-12-27.
// `effect` answers in the engine's names, as shares: "stat", "stat.element" or
// "stat:damage type". The effects are in cycles-shipped.js and FIXES in cycles.js.
// `window` is the cycle's, and test/zenless-endgame.test.mjs checks that they match.
const cycle = (mode, start, end) => ({ modes: [mode], window: { start, end } });
const shiyu = cycle("shiyu-defense", "2026-12-25", "2027-01-07"), assault = cycle("deadly-assault", "2026-12-18", "2026-12-31");
const shiyu2 = cycle("shiyu-defense", "2027-01-08", "2027-01-21"), assault2 = cycle("deadly-assault", "2027-01-01", "2027-01-14");
const here = (label) => ({ id: "here", label, type: "flag", default: true });
const flag = (id, label) => ({ id, label, type: "flag", default: true });
/** A buff the player picks. Only one can be on. */
const pick = (when, id, name, text, conditions, effect, notCounted) => ({ ...when, id: `assault-${id}`, name, cycle: "Buff to pick", group: `pick-${when.window.start}`, text, conditions, effect, ...(notCounted && { notCounted }) });
const times = (id, label, max) => ({ id, label, type: "count", default: max, max });

/** The Stagnant Aberrant, which can return in another cycle. */
const blight = (when, id) => ({ ...when, id, name: "Stagnant Aberrant's Blight Mark", cycle: "Adversity", text: "Each Blight Mark makes the boss take 10% more Attribute Anomaly DMG. After Maim, the squad deals 40% more Sharp DMG for 60 seconds. After Impaired or Shutdown, it has 40 more Anomaly Proficiency and deals 15% more Laceration DMG for 15 seconds.",
  conditions: [here("Fighting the Stagnant Aberrant"), times("stacks", "Blight Marks", 3), { id: "maim", label: "Soon after Maim", type: "flag", default: false }, { id: "impaired", label: "Soon after Impaired or Shutdown", type: "flag", default: false }],
  effect: (c) => (c.here ? { "dmg_:anomaly": 0.1 * c.stacks, ...(c.maim && { sharp_dmg_: 0.4 }), ...(c.impaired && { anomProf: 40, laceration_dmg_: 0.15 }) } : null) });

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
  { ...assault, id: "assault-kelim", name: "Nameless Kelim, Anomaly DMG −40%", cycle: "Trial 1", text: "Nameless Kelim takes 40% less Anomaly DMG. After a Shutdown on its Control Skill, the squad deals 30% more Laceration DMG.", conditions: [here("Fighting Nameless Kelim"), { id: "shutdown", label: "Soon after a Shutdown on its Control Skill", type: "flag", default: false }],
    notCounted: "The extra damage while it is Stunned isn't counted.", effect: (c) => (c.here ? { "dmg_:anomaly": -0.4, ...(c.shutdown && { laceration_dmg_: 0.3 }) } : null) },
  { ...assault, id: "assault-thrall", name: "The Thrall's lower DEF", cycle: "Trial 2", text: "Each switch between Ye Shiyuan the Thrall and Sobek lowers its DEF by 8%, up to 3 times.", conditions: [here("Fighting Ye Shiyuan the Thrall"), times("switches", "Switches so far", 3)],
    notCounted: "The 50% more CRIT DMG while it is Stunned isn't counted.", effect: (c) => (c.here && c.switches ? { defIgn_: 0.08 * c.switches } : null) },
  { ...assault, id: "assault-shadow", name: "Girtablullu's Shadow", cycle: "Trial 3", text: "Each Shadow stack makes Girtablullu take 7.5% more Anomaly DMG and 5% more Vortex DMG.", conditions: [here("Fighting Girtablullu"), times("stacks", "Shadow stacks", 3)],
    effect: (c) => (c.here && c.stacks ? { "dmg_:anomaly": 0.075 * c.stacks, "dmg_:vortex": 0.05 * c.stacks } : null) },
  blight(assault, "assault-blight"),
  pick(assault, "pierce", "Pierce", "Armorers deal 25% more Fire DMG and 25% more Sharp DMG.", [flag("on", "Pierce picked")],
    (c, m) => (c.on && m.specialty === "Armorer" ? { "dmg_.fire": 0.25, sharp_dmg_: 0.25 } : null), "The 15% higher Stun DMG Multiplier and the Decibels aren't counted."),
  pick(assault, "ruinveil", "Ruinveil", "After an agent's Ultimate, they deal 30% more DMG and have 40% more CRIT DMG for 30 seconds.", [flag("on", "Soon after the main damage dealer's Ultimate")],
    (c, m) => (c.on && m.active ? { common_dmg_: 0.3, crit_dmg_: 0.4 } : null), "It counts for the main damage dealer only. The extra Daze isn't counted."),
  pick(assault, "reverse-surge", "Reverse Surge", "The squad has 10% more ATK with two Anomaly agents, or 20% with three.", [times("anomaly", "Anomaly agents in the squad", 3)],
    (c) => (c.anomaly >= 2 ? { atk_: c.anomaly === 3 ? 0.2 : 0.1 } : null), "The extra Energy isn't counted."),

  { ...shiyu2, id: "shiyu-breach", name: "DEF +20%, Sharp DMG +10%", cycle: "Room 1", text: "Agents have 20% more DEF and deal 10% more Sharp DMG. An Armorer's hits ignore 15% of the enemy's resistance to everything, and another 15% to Fire.", conditions: [here("Fighting in Room 1")],
    notCounted: "The extra Daze isn't counted.", effect: (c, m) => (c.here ? { def_: 0.2, sharp_dmg_: 0.1, ...(m.specialty === "Armorer" && { resIgn_: 0.15, "resIgn_.fire": 0.15 }) } : null) },
  { ...shiyu2, id: "shiyu-radiance", name: "Anomaly agents' ATK +10%", cycle: "Room 2", text: "Anomaly agents have 10% more ATK and 30 more Anomaly Proficiency.", conditions: [here("Fighting in Room 2")],
    effect: (c, m) => (c.here && m.specialty === "Anomaly" ? { atk_: 0.1, anomProf: 30 } : null) },
  { ...shiyu2, id: "shiyu-radiance-electric", name: "Disorder DMG +25%", cycle: "Room 2", text: "An Electric Attribute Anomaly gives the squad 25% more Disorder DMG and 10% more Anomaly Buildup for 15 seconds.", conditions: [here("Fighting in Room 2, with Electric Attribute Anomalies going off")],
    effect: (c) => (c.here ? { "dmg_:disorder": 0.25, anomBuildup_: 0.1 } : null) },
  { ...shiyu2, id: "shiyu-wind", name: "Wind DMG +30%", cycle: "Room 3", text: "The squad deals 30% more Wind DMG and ignores 20% of the enemy's Wind resistance.", conditions: [here("Fighting in Room 3")],
    effect: (c) => (c.here ? { "dmg_.wind": 0.3, "resIgn_.wind": 0.2 } : null) },
  { ...shiyu2, id: "shiyu-support-atk", name: "Support's EX Special Attack, ATK +20%", cycle: "Room 3", text: "A Support agent's EX Special Attack gives the squad 20% more ATK for 15 seconds.", conditions: [here("Fighting in Room 3, soon after a Support agent's EX Special Attack")],
    effect: (c) => (c.here ? { atk_: 0.2 } : null) },
  { ...assault2, id: "assault-kusarikku", name: "Kusarikku, Attribute Anomaly DMG −40%", cycle: "Trial 1", text: "Kusarikku takes 40% less Attribute Anomaly DMG. Each stack of Exposed makes it take 15% more Laceration DMG.", conditions: [here("Fighting Kusarikku"), times("stacks", "Stacks of Exposed", 4)],
    effect: (c) => (c.here ? { "dmg_:anomaly": -0.4, ...(c.stacks && { laceration_dmg_: 0.15 * c.stacks }) } : null) },
  { ...assault2, id: "assault-typhon", name: "Typhon Destroyer's Overwhelmed", cycle: "Trial 2", text: "Each stack of Overwhelmed makes the boss take 10% more Chain Attack and Ultimate DMG while it is Stunned.", unsupported: "The estimate can't raise only the damage dealt while the boss is Stunned.", conditions: [] },
  { ...assault2, id: "assault-truvia", name: "Truvia's Wax Wings", cycle: "Trial 3", text: "Attacks on Truvia build up 10% more Anomaly. In the Wax Wings state, it takes 30% more Attribute Anomaly DMG.", conditions: [here("Fighting Truvia"), flag("wings", "Truvia is in the Wax Wings state")],
    notCounted: "The extra Daze isn't counted.", effect: (c) => (c.here ? { anomBuildup_: 0.1, ...(c.wings && { "dmg_:anomaly": 0.3 }) } : null) },
  blight(assault2, "assault-blight-2"),
  pick(assault2, "peak", "Peak", "With a Defense agent, the squad has 15% more DEF and ignores 10% of the enemy's Fire resistance. After a critical hit, an Armorer deals 15% more Sharp DMG.", [flag("defense", "A Defense agent is in the squad"), flag("crit", "An Armorer lands critical hits")],
    (c, m) => ({ ...(c.defense && { def_: 0.15, "resIgn_.fire": 0.1 }), ...(c.crit && m.specialty === "Armorer" && { sharp_dmg_: 0.15 }) }), "The Decibels aren't counted."),
  pick(assault2, "ionize", "Ionize", "Anomaly agents deal 10% more Attribute Anomaly DMG and 30% more Disorder DMG. An Electric Anomaly lowers the enemy's DEF by 25% and its resistances by 10% for 15 seconds.", [flag("on", "Ionize picked"), flag("electric", "Electric Attribute Anomalies are going off")],
    (c, m) => (c.on ? { ...(m.specialty === "Anomaly" && { "dmg_:anomaly": 0.1, "dmg_:disorder": 0.3 }), ...(c.electric && { defIgn_: 0.25, resIgn_: 0.1 }) } : null)),
  pick(assault2, "flame-bloom", "Flame Bloom", "Anomaly agents build up 15% more Fire and Ether Anomaly. After a critical hit with Attribute Anomaly DMG, the squad deals 15% more of it for 20 seconds.", [flag("on", "Flame Bloom picked"), flag("crit", "Attribute Anomaly DMG lands critical hits")],
    (c, m) => (c.on ? { ...(m.specialty === "Anomaly" && ["Fire", "Ether"].includes(m.element) && { anomBuildup_: 0.15 }), ...(c.crit && { "dmg_:anomaly": 0.15 }) } : null), "The extra Energy isn't counted."),
];
