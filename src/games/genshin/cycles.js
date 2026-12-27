// Which endgame cycle is live. Spiral Abyss starts on the 16th of each month and
// Imaginarium Theater on the 1st, both at 04:00 server time. Stygian Onslaught
// comes once per version, so its dates are listed here. `end` is the last full
// day, and a cycle switches at 04:00 the next morning. Sources, read 2026-12-27:
//   https://www.icy-veins.com/genshin-impact/stygian-onslaught
//   https://genshin-build.com/events/spiral-abyss
//   https://timesaver.gg/blog/genshin-spiral-abyss-floor-12-guide
//   https://genshin-build.com/events/imaginarium-theater
//   https://kaption.one/endgame/genshin-impact/stygian-onslaught/
// Enemies in Genshin have resistances, not weaknesses. `weaknesses` lists the
// elements those guides say to bring, and `res` a resistance in percent that
// isn't the usual 10.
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

const foe = (id, name, weaknesses, note = "", more = {}) => ({ id, name, weaknesses, verified: false, note, ...more });
const UNKNOWN = [{ id: "unknown", name: "Not added yet", weaknesses: [], note: "The planner doesn't have this cycle's enemies yet. Tap the elements you want to bring." }];
const HALVES = [["first-half", "First half"], ["second-half", "Second half"]];

/** What is known about a cycle, by its name: { summary, conditions, stages }. */
const DETAILS = {
  "spiral-abyss": {
    "December 2026": {
      summary: "Floor 12 has two halves with three chambers each, and one squad for each half. Enemies are level 95 to 100. Each chamber gives three stars, for finishing with 180, 300 and 420 seconds left of the 10 minutes.",
      conditions: [
        { label: "Glistening Moon", note: "Stellar reaction hits add stacks. At 6 stacks a shockwave deals True DMG, at most once every 6 seconds." },
        { label: "First half", note: "Stellar Glimmer reactions deal 75% more damage." },
        { label: "Second half", note: "The character on the field deals 75% more Anemo DMG." },
      ],
      stages: [
        { id: "first-half", name: "First half", buff: "Stellar Glimmer reactions deal 75% more damage.", enemies: [
          foe("winged-lion", "Chimeric Winged Lion", ["Cryo", "Electro", "Pyro", "Dendro"], "Chamber 1. An Electro ward gives it very high resistances. Cryo, Pyro and Dendro break the ward fastest, and Electro does nothing to it. Bring Electro for Stellar-Conduct and for the time after the ward breaks."),
          foe("immortal-construct", "Immortal Construct", ["Cryo", "Electro"], "Chamber 2. Its Pyro resistance is 250% at the start, and Stellar Glimmer damage stops it from healing.", { res: { pyro: 50 } }),
          foe("volkodlak-archer", "Battle-Hardened Chimeric Volkodlak Archer", ["Cryo", "Electro"], "Chamber 3. Hit it with Stellar Glimmer during Triple Shot to break its bow. Its roots raise its resistances by 150%.")] },
        { id: "second-half", name: "Second half", buff: "The character on the field deals 75% more Anemo DMG.", enemies: [
          foe("open-eyed", "The Open-Eyed", ["Anemo", "Pyro", "Electro"], "Chamber 1. Its Elemental Stars are immune to their own element, so bring more than one."),
          foe("glacial-wolf", "Battle-Hardened Glacial Wolf", ["Pyro", "Electro", "Anemo"], "Chamber 2. Only Pyro or Electro Swirl breaks its Frozen ward.", { res: { anemo: 50 } }),
          foe("geovishap", "Primo Geovishap (Cryo)", ["Pyro", "Anemo"], "Chamber 3. Block its Primordial Shower with a Geo or Cryo shield, and it loses 15% HP.", { res: { cryo: 30 } })] },
      ],
    },
  },
  "imaginarium-theater": {
    "December 2026": theater(["Pyro", "Hydro", "Geo"], "Arlecchino, Bennett, Furina, Xingqiu, Navia and Illuga", "Chasca, Varesa, Kinich and Iansan", [
      ["act-3", "Act 3", "field-generator", "Experimental Field Generator"], ["act-6", "Act 6", "arithmetic-mek", "Veteran Arithmetic Enhancer Mek"],
      ["act-8", "Act 8", "moongecko", "Radiant Moongecko"], ["act-10", "Act 10", "mountain-king", "Gluttonous Yumkasaur Mountain King"]]),
    "January 2027": theater(["Electro", "Cryo", "Anemo"], "Yae Miko, Beidou, Sandrone, Charlotte, Yumemizuki Mizuki and Jahoda", "Nicole, Durin, Xilonen and Aino", [["act-10", "All acts", "unknown", "Bosses not added yet"]]),
  },
  "stygian-onslaught": {
    "Version 7.3": {
      summary: "Three bosses, one squad each. From Menacing up, each character can fight only once. Levels: Normal 40, Advancing 70, Hard 90, Menacing 100, Fearless 105, Dire 110.",
      conditions: [{ label: "Rewards", note: "Normal, Advancing and Hard pay 150 primogems each. The harder ones pay no more primogems." }],
      stages: [
        { id: "boss-1", name: "Boss 1", buff: "Many quick hits and Stellar Glimmer damage work best.", enemies: [foe("shellspinner", "Chimeric Shellspinner", ["Cryo", "Electro"])] },
        { id: "boss-2", name: "Boss 2", buff: "Stellar Glimmer, Electro, Anemo and Pyro damage work best.", enemies: [foe("guardian-blade", "Guardian Blade of Drifting Snow", ["Electro", "Anemo", "Pyro"], "It can lock a character in an Ice Coffin.")] },
        { id: "boss-3", name: "Boss 3", buff: "Pyro and Electro Swirl break its ward.", enemies: [foe("glacial-wolf", "Battle-Hardened Glacial Wolf", ["Anemo", "Pyro", "Electro"], "", { res: { anemo: 50 } })] },
      ],
    },
  },
};
function theater(elements, opening, guests, acts) {
  const only = `${elements.slice(0, -1).join(", ")} and ${elements.at(-1)}`;
  return {
    summary: `Only ${only} characters can join, plus this month's guests. Everyone has limited Vigor, so you need many characters rather than one squad.`,
    conditions: [{ label: "Opening characters", note: `${opening} have 20% more HP, ATK and DEF.` }, { label: "Guests", note: `${guests} can join whatever their element.` }],
    stages: acts.map(([id, name, enemy, title]) => ({ id, name, buff: `${only} characters, and guests.`, only: { elements, guests: guests.split(/, | and /) }, enemies: [foe(enemy, title, elements)] })),
  };
}
const empty = (id) => ({ summary: "", conditions: [], stages: (id === "spiral-abyss" ? HALVES : id === "stygian-onslaught" ? [1, 2, 3].map((n) => [`boss-${n}`, `Boss ${n}`]) : [["act-10", "All acts"]]).map(([k, name]) => ({ id: k, name, buff: "Not added yet.", enemies: UNKNOWN })) });

const MODES = [
  { id: "spiral-abyss", name: "Spiral Abyss" },
  { id: "imaginarium-theater", name: "Imaginarium Theater" },
  { id: "stygian-onslaught", name: "Stygian Onslaught" },
];
/** Every mode with its cycle on that day. Between two Stygian seasons, the latest one is shown. */
export const currentModes = (day) => MODES.map((m) => {
  const known = cycleOf(m.id, day) || STYGIAN.filter((s) => s.window.start <= day).at(-1) || STYGIAN[0];
  return { ...m, cycle: known.cycle, window: known.window, ...(DETAILS[m.id][known.cycle] || empty(m.id)) };
});
