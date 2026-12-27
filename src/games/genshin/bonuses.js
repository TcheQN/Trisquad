// Genshin Impact's endgame bonuses for the damage estimate, version 7.3, checked
// 2026-12-27. Reactions such as Stellar-Conduct aren't here, because the damage
// engine counts them itself. `effect` answers in the engine's names, as shares.
// Source: https://genshin-build.com/events/spiral-abyss
const half = (id, label, more) => ({ id, modes: ["spiral-abyss"], window: { start: "2026-12-16", end: "2027-01-15" }, conditions: [{ id: "here", label, type: "flag", default: true }], ...more });

export const BONUSES = [
  half("abyss-stellar-glimmer", "Fighting the first half of Floor 12", {
    name: "Stellar Glimmer DMG +75%", cycle: "Floor 12, first half", text: "Stellar Glimmer reactions deal 75% more damage.",
    effect: (c) => (c.here ? { stellarconduct_dmg_: 0.75, stellarswirl_dmg_: 0.75 } : null),
  }),
  half("abyss-active-anemo", "Fighting the second half of Floor 12", {
    name: "Anemo DMG +75% on the field", cycle: "Floor 12, second half", text: "The character on the field deals 75% more Anemo DMG.",
    effect: (c, m) => (c.here && m.active && m.element === "Anemo" ? { anemo_dmg_: 0.75 } : null),
  }),
];
