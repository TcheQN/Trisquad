// Honkai: Star Rail mode bonuses, versions 4.7 and 4.8, checked 2026-12-27.
// Values come from community guides, not from the game client. Sources:
//   https://gachafans.com/hsr/news/version-4-7-endgame-schedule (4.7 cycles)
//   https://gachafans.com/hsr/guides/pure-fiction-guide (Pure Fiction)
//   https://outputlag.com/guides/honkai-star-rail-4-8/ (Militant Celestial)
//   https://hsrtierlist.net/anomaly-arbitration/4-8 (Anomaly Arbitration)
// "Enemies take X% more" is vulnerability. "Allies deal X% more" joins DMG boost.

// What a character's listed hit counts as when there is no gear to work from. Mode buffs often target one of these.
export const DMG_TYPES = ["Basic ATK", "Skill", "Ultimate", "Follow-up", "DoT", "Memosprite"];

const is = (m, ...types) => types.includes(m.dmgType);
const GRIT = { id: "grit", label: "Surging Grit is active", type: "flag", default: true };
const KING = { id: "king", label: "Fighting the King, not a Knight", type: "flag", default: true };
const NO_ELATION = "Elation DMG +15% is not counted. The sources don't say how it adds to other Elation bonuses.";

const NETHERVEIL = { start: "2026-11-16", end: "2026-12-27" };
const CELESTIAL = { start: "2026-12-28", end: "2027-02-07" };
const FICTION = { start: "2026-11-30", end: "2027-01-10" };
const ECHO = { start: "2026-12-14", end: "2027-01-24" };
const GLEE = { start: "2026-12-23", end: null };

export const BONUSES = [
  {
    id: "as-netherveil", name: "Skill DMG taken +25%", cycle: "Navigator's Netherveil",
    modes: ["apocalyptic-shadow"], window: NETHERVEIL,
    text: "Enemies take 25% more Skill DMG.",
    conditions: [], notCounted: NO_ELATION,
    effect: (c, m) => (is(m, "Skill") ? { vulnerability: 0.25 } : null),
  },
  {
    id: "as-celestial", name: "Basic ATK DMG taken +25%", cycle: "Militant Celestial",
    modes: ["apocalyptic-shadow"], window: CELESTIAL,
    text: "Enemies take 25% more Basic ATK DMG.",
    conditions: [], notCounted: NO_ELATION,
    effect: (c, m) => (is(m, "Basic ATK") ? { vulnerability: 0.25 } : null),
  },
  {
    id: "pf-surging-grit", name: "Surging Grit", cycle: "Fiction Made Truth",
    modes: ["pure-fiction"], window: FICTION,
    text: "Enemies take 50% more DMG while Surging Grit is active.",
    conditions: [GRIT],
    effect: (c) => (c.grit ? { vulnerability: 0.5 } : null),
  },
  {
    id: "pf-delirium", name: "Delirium", cycle: "Fiction Made Truth",
    modes: ["pure-fiction"], window: FICTION, group: "cacophony",
    text: "Allies deal 50% more DMG while Surging Grit is active.",
    conditions: [GRIT],
    effect: (c) => (c.grit ? { dmgBoost: 0.5 } : null),
  },
  {
    id: "pf-riddle-fanatic", name: "Riddle Fanatic", cycle: "Fiction Made Truth",
    modes: ["pure-fiction"], window: FICTION, group: "cacophony",
    text: "Memosprites deal 50% more DMG while Surging Grit is active.",
    conditions: [GRIT],
    effect: (c, m) => (c.grit && is(m, "Memosprite") ? { dmgBoost: 0.5 } : null),
  },
  {
    id: "pf-euphoria", name: "Euphoria", cycle: "Fiction Made Truth",
    modes: ["pure-fiction"], window: FICTION, group: "cacophony",
    text: "Enemies take 30% more Elation DMG while Surging Grit is active.",
    conditions: [GRIT],
    effect: (c, m) => (c.grit && is(m, "Elation") ? { vulnerability: 0.3 } : null),
  },
  {
    id: "moc-echo", name: "Basic ATK DMG +50%", cycle: "Echo of Darkness",
    modes: ["memory-of-chaos"], window: ECHO,
    text: "Allies deal 50% more Basic ATK DMG.",
    conditions: [], notCounted: "Memory Turbulence's True DMG is not counted. Its amount per hit was not in the sources.",
    effect: (c, m) => (is(m, "Basic ATK") ? { dmgBoost: 0.5 } : null),
  },
  {
    id: "aa-cleanup-time", name: "Cleanup Time", cycle: "Glee and Gloom",
    modes: ["anomaly-arbitration"], window: GLEE, group: "king-buff",
    text: "Basic ATKs gain 60% All-Type RES PEN.",
    conditions: [KING],
    effect: (c, m) => (c.king && is(m, "Basic ATK") ? { resPen: 0.6 } : null),
  },
  {
    id: "aa-navigators-oath", name: "Navigator's Oath", cycle: "Glee and Gloom",
    modes: ["anomaly-arbitration"], window: GLEE, group: "king-buff",
    text: "The Slot 1 character's Skill and Ultimate gain 50% All-Type RES PEN.",
    conditions: [KING],
    effect: (c, m) => (c.king && m.slot === 0 && is(m, "Skill", "Ultimate") ? { resPen: 0.5 } : null),
  },
  {
    id: "aa-chesty-chortle", name: "Chesty Chortle", cycle: "Glee and Gloom",
    modes: ["anomaly-arbitration"], window: GLEE, group: "king-buff",
    text: "Allies' Elation +50%.",
    conditions: [KING],
    effect: (c, m) => (c.king && is(m, "Elation") ? { elation: 0.5 } : null),
  },
];
