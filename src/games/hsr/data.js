// Honkai: Star Rail data. Edit this file when a new cycle starts.
// `verified: false` means the value came from community write-ups and should be
// checked in game. Weaknesses can also be corrected from the UI (saved locally).

export const ELEMENTS = ["Physical", "Fire", "Ice", "Lightning", "Wind", "Quantum", "Imaginary"];

export const PATHS = ["Destruction", "Hunt", "Erudition", "Harmony", "Nihility", "Preservation", "Abundance", "Remembrance", "Elation"];

// Role grouping used by the squad suggester.
export const PATH_ROLE = {
  Destruction: "dps", Hunt: "dps", Erudition: "dps", Nihility: "dps",
  Harmony: "support", Remembrance: "dps", Elation: "dps",
  Preservation: "sustain", Abundance: "sustain",
};

export { CHARACTERS } from "./people.js";

// Cycle data as of 2026-12-27 (versions 4.7 and 4.8), from community sources.
// `end` is the last full day; servers switch cycles at 04:00 the next morning.
// Guides list recommended elements per node rather than a datamined weakness
// table, so every enemy stays `verified: false`. Sources:
//   https://gamemarket.gg/news/honkai-star-rail/how-to-clear-the-current-hsr-apocalyptic-shadow-with-full-stars
//   https://bittopup.com/article/apocalyptic-shadow-hsr-4-8-teams-boss-hp
//   https://gachafans.com/hsr/guides/pure-fiction-guide
//   https://bittopup.com/article/hsr-moc-echo-of-darkness-teams-node-3-ellen
//   https://bittopup.com/article/anomaly-arbitration-hsr-4-8-knight-teams-skull-king
// Prydwen's endgame pages name the cycles but carry usage stats, not bosses.

// The game's number for each enemy's picture (see icons.js). Enemies from the
// community data bring their own.
const PIC = {
  conductor: "5014020", pollux: "4014030", "silver-knight": "3024010", "spectral-envoy": "2013020", gepard: "1004020", pegasus: "4023020",
  cocolia: "1004010", gryphon: "4023010", illwish: "5024010", "swarm-nightmare": "3024030", "lance-of-fury": "4014020", "king-pom-pom": "5014020",
  sam: "3024020", "furiae-praetor": "4013010", "divine-skull": "5035010",
};
const foe = (id, name, weaknesses, note) => ({ id, name, weaknesses, verified: false, ...(PIC[id] ? { pic: PIC[id] } : {}), ...(note ? { note } : {}) });

const AS_COMMON = {
  id: "apocalyptic-shadow",
  name: "Apocalyptic Shadow",
  summary: "Boss rush. Each team is locked to the boss it fought.",
};
const AS_CONDITIONS = [
  { label: "Action value timer", note: "Clear speed matters more than raw total damage." },
  { label: "Team lock", note: "A team used on one boss cannot be reused on another." },
];

// A mode may have several cycles here. currentModes() picks one per mode.
export const CYCLES = [
  {
    ...AS_COMMON,
    cycle: "Navigator's Netherveil",
    window: { start: "2026-11-16", end: "2026-12-27" },
    conditions: [
      ...AS_CONDITIONS,
      { label: "Phase buff", note: "Enemies take 25% more Skill DMG and 15% more Elation DMG." },
      { label: "Steadfast Safeguard", note: "Breaking an enemy that has it clears control debuffs from your team and activates their Ultimates." },
    ],
    stages: [
      { id: "node-1", name: "Node 1", buff: "Choose Magic Time (Elation), Empire of Wealth (Elation) or Demon City's Collapse (Skill and Ultimate DMG +50%)",
        enemies: [foe("conductor", "The Long-Suffering Conductor", ["Physical", "Fire", "Quantum", "Imaginary"])] },
      { id: "node-2", name: "Node 2", buff: "Choose Unstoppable Force (memosprites ignore 20% DEF), Innervation (Skill DMG +30%) or Unstoppable Momentum (Break Efficiency +100% and CRIT DMG +40% after an Ultimate)",
        enemies: [foe("pollux", "Guide of Withering and Decay (Pollux)", ["Ice", "Wind", "Quantum", "Imaginary"],
          "The body has no weakness of its own. Break the arms to spread theirs to it.")] },
      { id: "node-3", name: "Node 3 (Starward)", buff: "Choose Land of Fertility (Skill and Ultimate DMG +30%, Slot 1 another +30%), Literary Brilliance (enemy Wind and Lightning RES -40%) or Beaming Bliss (Elation)",
        enemies: [foe("silver-knight", "Silver Knight of Virtuous Gallantry", ["Physical", "Fire", "Ice", "Imaginary"])] },
    ],
  },
  {
    ...AS_COMMON,
    cycle: "Militant Celestial",
    window: { start: "2026-12-28", end: "2027-02-07" },
    conditions: [
      ...AS_CONDITIONS,
      { label: "Phase buff", note: "Enemies take 25% more Basic ATK DMG and 15% more Elation DMG." },
      { label: "Steadfast Safeguard", note: "Breaking an enemy that has it clears control debuffs from your team and advances their actions." },
    ],
    stages: [
      { id: "node-1", name: "Node 1", buff: "Options include Oppose With Tenderness (Elation). See the rest in game",
        enemies: [foe("nikador", "The Ravaged Unconquerable (Nikador)", ["Fire", "Ice", "Lightning", "Quantum"])] },
      { id: "node-2", name: "Node 2", buff: "Choose Battlefield of Wits (Basic ATK DMG +50%), Land of Fertility (Skill and Ultimate DMG +30%, Slot 1 another +30%) or Shadowed Reverie (DMG +60% with three memosprites)",
        enemies: [foe("ebon-deer", "Unwaning Ageless Immortal (Ebon Deer)", ["Physical", "Fire", "Ice", "Quantum"])] },
      { id: "node-3", name: "Node 3 (Starward)", buff: "Options include Beaming Bliss (Elation). See the rest in game",
        enemies: [foe("super-idol", "Super Idol: Center of Attention", ["Physical", "Fire", "Quantum", "Imaginary"])] },
    ],
  },
  {
    id: "pure-fiction",
    name: "Pure Fiction",
    cycle: "Fiction Made Truth",
    window: { start: "2026-11-30", end: "2027-01-10" },
    summary: "Waves of enemies, scored by kills. Favors area damage.",
    conditions: [
      { label: "Surging Grit", note: "At 100 Grit, enemies take 50% more DMG for a while. Kills and Punchline build Grit." },
      { label: "Point scoring", note: "Points come from defeating enemies, so wide damage pays off." },
    ],
    stages: [
      ["stage-4-node-1", "Stage 4, Node 1", ["Physical", "Lightning"], [["spectral-envoy", "Aurumaton Spectral Envoy"], ["gepard", "Gepard"]]],
      ["stage-4-node-2", "Stage 4, Node 2", ["Fire", "Quantum"], [["pegasus", "Moonlit Pegasus"], ["cocolia", "Cocolia"]]],
      ["stage-4-node-3", "Stage 4, Node 3 (Starward)", ["Physical", "Imaginary"], [["gryphon", "Noontide Gryphon"], ["illwish", "Paramount Bliss Inverted: Illwish Archlotus"]]],
    ].map(([id, name, elements, foes]) => ({
      id, name, buff: "Choose Euphoria (Elation), Delirium (all DMG) or Riddle Fanatic (memosprites)",
      enemies: foes.map(([fid, fname]) => foe(fid, fname, elements, "These are the node's recommended elements. This enemy's own list may differ.")),
    })),
  },
  {
    id: "memory-of-chaos",
    name: "Memory of Chaos",
    cycle: "Echo of Darkness",
    window: { start: "2026-12-14", end: "2027-01-24" },
    summary: "Twelve floors with a cycle limit. The last two floors are the hard ones.",
    conditions: [
      { label: "Basic ATK buff", note: "Allies deal 50% more Basic ATK DMG." },
      { label: "Memory Turbulence", note: "Each Basic ATK stores a hit, up to 15. They land as True DMG at the start of each cycle." },
      { label: "Cycle limit", note: "Burst damage and fast setup matter." },
    ],
    stages: [
      { id: "floor-12-node-1", name: "Floor 12, Node 1", buff: "Basic ATK DMG +50%",
        enemies: [foe("swarm-nightmare", "Harbinger of Death: Swarm Nightmare", ["Physical", "Fire"])] },
      { id: "floor-12-node-2", name: "Floor 12, Node 2", buff: "Basic ATK DMG +50%",
        enemies: [foe("lance-of-fury", "The Giver, Master of Legions, Lance of Fury", ["Ice", "Lightning"])] },
      { id: "floor-12-node-3", name: "Floor 12, Node 3 (Starward)", buff: "Basic ATK DMG +50%",
        enemies: [foe("king-pom-pom", "Alloy Mechatron: King Pom-Pom", ["Fire", "Imaginary"], "Summons Alloy Pommy units.")] },
    ],
  },
  {
    id: "anomaly-arbitration",
    name: "Anomaly Arbitration",
    cycle: "Glee and Gloom",
    window: { start: "2026-12-23", end: null },
    summary: "Three Knight stages, then the King. Each stage has its own debuff.",
    conditions: [
      { label: "Debuffs", note: "Each stage lists its debuff below." },
      { label: "King buff", note: "Choose one of three buffs for the King. Add it under Bonuses." },
    ],
    stages: [
      { id: "knight-1", name: "Knight 1", buff: "Debuff: allies lose 500 HP at the start of their turns",
        enemies: [foe("sam", "Stellaron Hunter: Sam", ["Lightning", "Quantum"])] },
      { id: "knight-2", name: "Knight 2", buff: "Debuff: ally memosprites lose 150% CRIT DMG",
        enemies: [foe("furiae-praetor", "Furiae Praetor", ["Ice"])] },
      { id: "knight-3", name: "Knight 3", buff: "Debuff: start at half HP; allies deal and take 10% less DMG",
        enemies: [foe("illwish", "Paramount Bliss Inverted: Illwish Archlotus", ["Physical", "Imaginary"])] },
      { id: "king-in-check", name: "King in Check", buff: "Choose Cleanup Time (Basic ATK), Chesty Chortle (Elation) or Navigator's Oath (Slot 1). Debuff: start at half HP",
        enemies: [foe("divine-skull", "Divine Skull of Indulgence", ["Physical", "Quantum", "Imaginary"])] },
    ],
  },
];

/** One cycle per mode: the latest that has started, or else the first upcoming one. */
export function currentModes(today, cycles = CYCLES) {
  return [...new Set(cycles.map((c) => c.id))].map((id) => {
    const own = cycles.filter((c) => c.id === id).sort((a, b) => (a.window.start < b.window.start ? -1 : 1));
    return own.filter((c) => c.window.start <= today).at(-1) || own[0];
  });
}

export const MODES = currentModes(new Date().toISOString().slice(0, 10));
