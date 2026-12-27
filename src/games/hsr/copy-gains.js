// What another copy of a character or light cone adds, for the banners in the
// gacha planner and for the character's own card.
// Works without a squad or an enemy picked. No page code here.
import { EIDOLONS } from "./eidolons.js";
import { CHARACTERS } from "./people.js";
import * as formulas from "./formulas.js";

/** Relics for characters without saved ones: the same good substats, with main stats that suit the character. */
const SUBS = [["ATK", "15%", 1], ["HP", "15%", 1], ["DEF", "15%", 1], ["CRIT Rate", "45%", 1], ["CRIT DMG", "70%", 1], ["SPD", "12", 1], ["Break Effect", "25%", 1], ["Effect Hit Rate", "20%", 1]];
const CHOICES = [
  [3, [["CRIT DMG", "64.8%"], ["CRIT Rate", "32.4%"], ["ATK", "43.2%"], ["HP", "43.2%"], ["DEF", "54%"]]],
  [5, [["ATK", "43.2%"], ["HP", "43.2%"], ["DEF", "54%"]]], // the element's own is added below
  [6, [["ATK", "43.2%"], ["HP", "43.2%"], ["DEF", "54%"], ["Break Effect", "64.8%"]]],
];
const relic = (slot, main) => ({ slot, set: 0, rarity: 5, level: 15, main, subs: slot === 1 ? SUBS : [] });
const UNKNOWN = "The damage formulas don't cover this character yet.";
/** What an Eidolon gives that isn't in the number, by the letters in eidolons.js. */
const MISSED = { t: "speed or turn order", e: "energy", p: "Skill Points", h: "healing", s: "shields", k: "protection" };
const both = (names) => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`);
/** E`n`'s note, when its number misses all or part of what it does. */
function missed(c, n, same) {
  const what = both([...(EIDOLONS[c.avatar]?.split(" ")[n - 1] || "")].map((k) => MISSED[k]));
  if (same) return [`E${n}'s own effect doesn't show in this number${what ? `. It affects ${what}` : ""}`];
  return what ? [`E${n} also affects ${what}, which this number doesn't count`] : [];
}
const ENEMY = { level: 95, count: 1 };
const against = (c) => ({ ...ENEMY, weaknesses: [c.element] });

/** The character with saved gear, or with a standard build when there is none. */
async function build(c, entry, score, pause) {
  const m = { level: 80, eidolon: 0, ...entry, ...c };
  if (m.gear?.relics?.length) return { member: m, standard: false };
  let list = [relic(1, ["HP", "705"]), relic(2, ["ATK", "352"]), relic(3, CHOICES[0][1][0]), relic(4, ["SPD", "25"]), relic(5, [`${c.element} DMG`, "38.8%"]), relic(6, ["ATK", "43.2%"])];
  const make = (relics, cone = null) => ({ ...m, level: 80, gear: { cone, relics } });
  const best = (items, wrap) => { let top = null, most = -1; for (const x of items) { const s = score(wrap(x)); if (s > most) { most = s; top = x; } } return top; };
  for (const [slot, mains] of CHOICES) {
    const all = slot === 5 ? [[`${c.element} DMG`, "38.8%"], ...mains] : mains;
    list = list.with(slot - 1, relic(slot, best(all, (main) => make(list.with(slot - 1, relic(slot, main))))));
    await pause();
  }
  const cones = formulas.cones().filter((x) => x.rarity === 4 && x.path === c.path).map((x) => ({ id: x.id, name: x.name, rank: 1, level: 80 }));
  return { member: make(list, m.gear?.cone || best(cones, (cone) => make(list, cone))), standard: true };
}

/** The character's fight: alone, or for a support through the player's strongest damage dealer. `team` when others' damage counts. */
export async function benchOf(c, roster, pause) {
  const target = against(c), entry = roster[c.id], alone = (m) => formulas.upgradeBench(m, [], target);
  const { member: made, standard } = await build(c, entry, (m) => { const b = alone(m); return b?.own ? b.score() : 0; }, pause);
  const member = { ...made, standard }, bench = alone(member);
  if (!bench) return { reason: UNKNOWN };
  const built = standard ? `${entry ? "No relics are saved for this character" : "You don't have this character yet"}, so this uses a standard build with ${member.gear.cone?.name || "no light cone"}. Your numbers will differ.` : "Uses the light cone, relics and levels you have saved.";
  // Someone whose role is damage counts alone, and a support with a damage dealer when there is one.
  if (bench.own && (c.role || "dps") === "dps") return { bench, member, built, whose: `${c.name}'s own damage` };
  let most = 0, found = null;
  for (const [other, e] of Object.entries(roster)) {
    const x = other !== c.id && e.gear?.relics?.length && CHARACTERS.find((y) => y.id === other);
    if (!x) continue;
    const b = formulas.upgradeBench(member, [{ ...e, ...x }], against(x)), s = b?.through.length ? b.score() : 0;
    if (s > most) { most = s; found = b; }
    await pause();
  }
  if (found) return { bench: found, member, built, team: true, whose: `the damage of ${found.names.length > 1 ? `${c.name} and ` : ""}${found.through[0].name}, your strongest damage dealer with ${c.name}` };
  return bench.own ? { bench, member, built, whose: `${c.name}'s own damage, without what they add to others` } : { reason: `${c.name} mainly helps others. Import a damage dealer with relics to see what each copy adds to their damage.` };
}

/** Each superimposition of a light cone, all at level 80: over the copies owned, or over what the character wears. */
async function coneGains({ id, owned, c, bench, member, built, whose, team, pause }) {
  const all = formulas.cones(), cone = all.find((x) => x.id === id);
  if (!cone) return { reason: "The damage formulas don't cover this light cone yet." };
  if (cone.path !== bench.path) return { reason: `${c.name} can't use this light cone's effect.` };
  const at = (cone, rank) => bench.score({ cone, rank, coneLevel: 80 }), assumes = [built];
  let over = null, now;
  if (owned) now = at(id, owned);
  else {
    const on = member.gear.cone, saved = on && !member.standard && all.find((x) => x.id === String(on.id));
    let from = saved && saved.id !== id ? { ...saved, rank: Number(on.rank) || 1 } : null;
    if (!from) {
      // Nothing to compare with, so the best 4-star one stands in.
      for (const x of all) if (x.rarity === 4 && x.path === bench.path) { const s = at(x.id, 1); if (!from || s > from.score) from = { ...x, rank: 1, score: s }; }
      if (!member.standard) assumes.push(`No other light cone is saved for ${c.name}, so this compares with the best 4-star one for them.`);
    }
    now = at(from.id, from.rank);
    over = `${from.name} S${from.rank}`;
    if (member.standard) assumes[0] = `${built.split(", so")[0]}, so this uses a standard build with ${over}. Your numbers will differ.`;
  }
  const rows = [];
  for (let n = owned + 1; n <= 5; n++) { const gain = at(id, n) / now - 1; rows.push({ copies: n, [team ? "teamChange" : "change"]: gain, notes: !owned && gain < 0.03 ? ["Much of what this light cone does may not show here, such as SPD, extra turns or Skill Points"] : [] }); await pause(); }
  return {
    basis: `Change in ${whose}, in one rotation against one enemy weak to their element.`,
    assumes: [...assumes, "Light cones count at level 80 with their situational effects active. More turns, energy, healing and shields don't show in the numbers."],
    source: null, rows, ...(over ? { over } : {}),
  };
}

/** This game's saved characters, as { id: entry }. The guide's made-up player works too, as it replaces localStorage. */
function savedRoster() {
  try {
    const all = JSON.parse(localStorage.getItem("squad-planner:v1"))?.roster || {};
    return Object.fromEntries(Object.entries(all).filter(([k]) => k.startsWith("hsr:")).map(([k, v]) => [k.slice(4), v]));
  } catch { return {}; }
}

/**
 * kind: "character" or "weapon". id: the game's number, such as "1308". owned:
 * copies the player has, so 1 is E0 or S1. wearer: for a light cone, the number of
 * the character it is for. Returns null, { reason }, or
 *   { basis, assumes: [sentences], source: null, over, rows: [{ copies, change or teamChange, notes }] }
 * A light cone the player doesn't have is compared with the one `wearer` has on,
 * and `over` names that one. Otherwise there is no `over`.
 * with one row for each total above `owned`. change is the share gained over the
 * copies owned now. Without a copy, characters compare with E0, and `basis` says so.
 */
export async function copyGains({ kind, id, owned = 0, wearer = null, roster = savedRoster(), pause = () => new Promise((done) => setTimeout(done)) }) {
  const hero = kind === "character", most = hero ? 7 : 5, from = Math.max(1, owned);
  if (owned >= most) return null;
  let c = null;
  if (hero) c = CHARACTERS.find((x) => String(x.avatar) === String(id));
  else {
    const wearers = Object.entries(roster).filter(([, e]) => String(e.gear?.cone?.id) === String(id) && e.gear.relics?.length).sort((a, b) => b[1].gear.cone.rank - a[1].gear.cone.rank);
    c = (wearers.length && owned ? CHARACTERS.find((x) => x.id === wearers[0][0]) : null) || (wearer && CHARACTERS.find((x) => String(x.avatar) === String(wearer)));
    if (!c) return { reason: "None of your characters with relics wears this light cone, so there is nothing to measure it with." };
  }
  if (!c) return { reason: UNKNOWN };
  await formulas.load();
  const { bench, member, built, whose, team, reason } = await benchOf(c, roster, pause);
  if (reason) return { reason };
  if (!hero) return coneGains({ id: String(id), owned, c, bench, member, built, whose, team, pause });
  const at = (n) => bench.score({ eidolon: n - 1 }), now = at(from), rows = [];
  let before = now;
  for (let n = from + 1; n <= most; n++) {
    const s = at(n), same = Math.abs(s / before - 1) < 0.0005;
    rows.push({ copies: n, [team ? "teamChange" : "change"]: s / now - 1, notes: missed(c, n - 1, same) });
    before = s; await pause();
  }
  return {
    basis: `Change in ${whose}, in one rotation against one enemy weak to their element${owned ? "" : ", compared with E0"}.`,
    assumes: [built, "Situational effects count as active. More turns, energy, healing and shields don't show in the numbers."],
    source: null, rows,
  };
}
