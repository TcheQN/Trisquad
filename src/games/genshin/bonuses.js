// Genshin Impact bonuses, version 7.3, checked 2026-12-27. Not shown in the app
// until Genshin is marked ready in ../index.js. Sources:
//   https://www.icy-veins.com/genshin-impact/stellar-reactions
//   https://timesaver.gg/blog/genshin-stellar-conduct-vs-stellar-swirl
//   https://genshin-build.com/events/spiral-abyss
import { stellarField } from "./stellar.js";

export const STELLAR = "Stellar-Conduct";

export const BONUSES = [
  {
    id: "stellar-conduct", name: "Stellar-Conduct",
    text: "Cryo and Electro on one enemy make a Polestar Field. Inside it, Stellar-Conduct DMG is multiplied, Cryo and Electro DMG rise, and enemies lose 40% Physical RES.",
    conditions: [
      { id: "enabler", label: "An enabler is in the party (Sandrone, Odette, Cryo Traveler, Mitya, Anastasya or Danica)", type: "flag", default: true },
      { id: "inField", label: "Attacker is inside the Polestar Field", type: "flag", default: true },
      { id: "hits", label: "Cryo and Electro hits in the last 4 seconds", type: "count", default: 0, max: 12 },
    ],
    effect: (c, m) => {
      if (!c.enabler || !c.inField) return null;
      const f = stellarField(c.hits);
      if (m.dmgType === STELLAR) return { stellarCoef: f.coef - 1 }; // added to a base of 1
      if (m.element === "Cryo" || m.element === "Electro") return { dmgBoost: f.dmgBonus };
      if (m.element === "Physical") return { resPen: f.physResShred };
      return null;
    },
  },
  {
    id: "abyss-stellar-glimmer", name: "Stellar Glimmer DMG +75%", cycle: "Floor 12, first half",
    modes: ["spiral-abyss"], window: { start: "2026-12-16", end: "2027-01-15" },
    text: "Stellar Glimmer DMG is increased by 75%.",
    conditions: [{ id: "firstHalf", label: "Fighting the first half of Floor 12", type: "flag", default: true }],
    effect: (c, m) => (c.firstHalf && m.dmgType === STELLAR ? { stellarBonus: 0.75 } : null),
  },
];
