// What another copy adds: a banner weapon, or a Constellation. The gacha planner and
// the character pages show it. A weapon's first copy is compared with what its
// character wears now, and everything else with the copies owned. No page code here.
import { CHARACTERS } from "./people.js";
import { WEAPONS } from "./gear-names.js";
import { CONSTELLATIONS } from "./constellations.js";
import { listed } from "./squads.js";
import { forged } from "./weapons.js";
import * as formulas from "./formulas.js";

const ENEMY = { level: 100, res: {}, weaknesses: [] };
/** Usual teammates, because reactions and team buffs decide how much a weapon does. */
const TEAMS = { anastasya: ["odette", "danica", "mitya"], danica: ["anastasya", "odette", "mitya"], varka: ["durin", "nicole", "prune"], nicole: ["varka", "durin", "prune"],
  lauma: ["nefer", "columbina", "nahida"], nefer: ["lauma", "columbina", "nahida"], zibai: ["linnea", "columbina", "illuga"], linnea: ["zibai", "columbina", "illuga"], columbina: ["flins", "ineffa", "sucrose"] };
/**
 * The same for damage dealers that no listed squad has, from pages that name teams for everyone, read 2026-12-27:
 *   https://game8.co/games/genshin-impact/archives/301819 (the first team where the character is the main one)
 *   https://gamewith.net/genshin-impact/article/show/22362 (Lohen and Mualani)
 *   https://genshin-builds.com/teams (Kamisato Ayato)
 * None of them names a team for Amber or Lisa.
 */
const GUIDES = Object.fromEntries(`albedo navia durin bennett|alhaitham nahida yelan kuki-shinobu|aloy yelan xiangling zhongli|arataki-itto albedo zhongli gorou|beidou tartaglia fischl kaedehara-kazuha
chiori arataki-itto gorou zhongli|chongyun xingqiu xiangling bennett|clorinde fischl nahida kaedehara-kazuha|dehya xiangling kaedehara-kazuha bennett|diluc furina bennett xianyun|emilie kinich xiangling bennett
eula raiden-shogun shenhe zhongli|fischl alhaitham nahida zhongli|freminet xingqiu fischl mika|gaming furina xianyun bennett|ganyu mona venti shenhe|hu-tao furina yelan xianyun|kaeya traveler-pyro xiangling barbara
kamisato-ayaka furina shenhe escoffier|kamisato-ayato nahida kaedehara-kazuha kuki-shinobu|keqing nahida fischl kaedehara-kazuha|kinich emilie mavuika bennett|klee xingqiu yelan bennett|lohen nicole durin prune
lyney xiangling bennett furina|mualani mavuika xilonen kaedehara-kazuha|navia chiori furina bennett|neuvillette kaedehara-kazuha furina xilonen|ningguang albedo zhongli gorou|noelle albedo zhongli gorou
raiden-shogun chevreuse kujou-sara bennett|razor rosaria shenhe mika|sethos fischl nahida kaedehara-kazuha|shikanoin-heizou xiangling xingqiu bennett|tartaglia xiangling kaedehara-kazuha bennett|tighnari fischl yae-miko zhongli
xinyan kaeya raiden-shogun bennett|yae-miko alhaitham nahida kuki-shinobu|yanfei yelan yun-jin zhongli|yelan hu-tao xingqiu zhongli|yoimiya yelan bennett yun-jin`.split(/[|\n]/).map((t) => { const [id, ...mates] = t.split(" "); return [id, mates]; }));
/** Someone's usual teammates: from above, or else from the first listed squad with them. */
export const matesOf = (id) => TEAMS[id] || listed(id)?.filter((x) => x !== id) || GUIDES[id] || [];

/** Damage dealers who hit while a teammate fights: their first usual teammate is the main one. */
const FROM_AFAR = new Set(["albedo", "beidou", "chiori", "emilie", "fischl", "yae-miko", "yelan"]);
/**
 * The usual squad around a character, for a fight without a picked one: { member, others }.
 * `memberOf(id, slot)` gives someone as saved. The first damage dealer in the slots is the main one.
 */
export function teammates(id, memberOf) {
  const mates = matesOf(id).filter((x) => CHARACTERS.some((c) => c.id === x)), first = FROM_AFAR.has(id) || CHARACTERS.find((c) => c.id === id)?.role !== "dps";
  const ids = first ? [...mates, id] : [id, ...mates], all = ids.map(memberOf);
  return { member: all[ids.indexOf(id)], others: all.filter((m) => m.id !== id) };
}
/** What to tell the player about teammates without saved gear. */
export const UNSAVED = "Teammates you haven't imported count at C0 with a weak weapon and plain artifacts.";

/**
 * Published estimates, by the banner weapon's number. `over` maps the weapon it is
 * compared with to { rank, own: [low, high], team }. Worked out from the tables in
 * `sources`, read 2026-12-27. Neither names the artifacts it assumed.
 */
const PUBLISHED = {
  15517: {
    wearer: "anastasya",
    sources: [{ name: "HoYoLAB", url: "https://www.hoyolab.com/article/47801667" }, { name: "Genshin-Build", url: "https://genshin-build.com/characters/tsaritsa/build" }, { name: "Mobalytics", url: "https://mobalytics.gg/genshin-impact/characters/anastasya-build-guide" }],
    notes: ["This is for Anastasya on-field as the main damage dealer. Off-field, Mobalytics says Breezeborne Refrain or Elegy for the End usually gives 5% to 10% more squad damage than Silverdawn."],
    over: { JadeVista: { rank: 5, own: [0.12], team: 0.06 }, BreezeborneRefrain: { rank: 5, own: [0.26], team: 0.06 }, KingsSquire: { rank: 5, own: [0.39] },
      TheFirstGreatMagic: { rank: 1, own: [0.12, 0.21], team: 0.05 }, PolarStar: { rank: 1, own: [0.15], team: 0.07 }, SkywardHarp: { rank: 1, own: [0.18, 0.28], team: 0.08 } },
  },
};

const percent = (v) => `${v < 0 ? "−" : "+"}${Math.abs(v * 100).toFixed(0)}%`;
const list = (names) => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`);
/** One share, or [low, high] when they differ by more than a point. */
const span = (values) => { const low = Math.min(...values), high = Math.max(...values); return high - low < 0.01 ? values[0] : [low, high]; };
const numberOf = (key) => Object.keys(WEAPONS).find((id) => WEAPONS[id].key === key);
const at = (key, refinement) => ({ weapon: { key, level: 90, ascension: 6, refinement } });

/** This game's saved characters, as { id: entry }. */
function savedRoster() {
  try {
    const all = JSON.parse(localStorage.getItem("squad-planner:v1"))?.roster || {};
    return Object.fromEntries(Object.entries(all).filter(([k]) => k.startsWith("genshin:")).map(([k, v]) => [k.slice(8), v]));
  } catch { return {}; }
}

const ENGINE = { name: "Genshin Optimizer (formulas)", url: "https://github.com/frzyc/genshin-optimizer" };
/** The character with these teammates against a plain enemy, and what to say about it. */
export function fight(c, ids, roster) {
  const member = (x, slot) => ({ level: 90, eidolon: 0, ...roster[x.id], ...x, slot }), mates = ids.map((m) => CHARACTERS.find((x) => x.id === m)).filter(Boolean);
  const bench = formulas.bench(member(c, 0), mates.map((m, i) => member(m, i + 1)), ENEMY);
  return { bench, mates, basis: `Change in ${c.name}'s damage in one rotation${mates.length ? `, with ${list(mates.map((m) => m.name))}` : ", without teammates"}.`, built: [
    bench?.assumed ? `No artifacts are saved for ${c.name}, so plain ones stand in. Your gain will differ.` : "Uses the artifacts and levels you have saved.",
    ...(mates.some((m) => !roster[m.id]) ? [UNSAVED] : []),
  ] };
}

/** The player's damage dealer with artifacts and the highest level, to show what a support adds. */
export const dealer = (roster, not) => CHARACTERS.filter((x) => x.id !== not && x.role === "dps" && roster[x.id]?.gear?.relics?.length).sort((a, b) => (roster[b.id].level || 0) - (roster[a.id].level || 0))[0]?.id;

/** One row for each Constellation above the one owned. */
async function constellations({ id, owned, roster, pause }) {
  const c = CHARACTERS.find((x) => String(x.avatar) === String(id) && (x.avatar !== 10000005 || roster[x.id])), now = Math.max(0, owned - 1);
  if (now >= 6) return null;
  if (!c) return { reason: "The damage formulas don't cover this character yet." };
  await formulas.load();
  await pause();
  const helper = c.role !== "dps", usual = matesOf(c.id), star = helper && !usual.length && dealer(roster, c.id);
  const { bench, mates, basis, built } = fight(c, star ? [star] : usual, roster), guide = CONSTELLATIONS[c.avatar];
  if (!bench) return { reason: "The damage formulas don't cover this character yet." };
  const base = bench.score({ constellation: now }), rows = [];
  if (!(base.own > 0)) return { reason: `${c.name} does no damage in this estimate.` };
  let before = base;
  for (let n = now + 1; n <= 6; n++) {
    const s = bench.score({ constellation: n }), still = Math.abs(s.own / before.own - 1) < 0.0005 && Math.abs(s.squad / before.squad - 1) < 0.0005, said = !now && guide?.gains[n], notes = [];
    if (still) notes.push(`C${n}'s own effect doesn't show here. It may be energy, healing, shields, more targets or something this estimate can't count.`);
    if (said) notes.push(`A HoYoLAB guide gives ${list([said.own && `${percent(said.own)} own`, said.team && `${percent(said.team)} squad`].filter(Boolean))} damage.`);
    // Nothing to show when no Constellation so far changed anything.
    const nothing = still && Math.abs(s.own / base.own - 1) < 0.0005 && Math.abs(s.squad / base.squad - 1) < 0.0005;
    rows.push({ copies: n + 1, ...(nothing ? {} : { change: s.own / base.own - 1, ...(mates.length ? { teamChange: s.squad / base.squad - 1 } : {}) }), ...(still ? { step: null } : {}), notes });
    before = s;
    await pause();
  }
  return { basis, rows, sources: [ENGINE, ...(!now && guide ? [{ name: guide.source[0], url: guide.source[1] }] : [])], assumes: [
    ...built,
    "Situational effects count as active, with full stacks. The rotation stays the same at every Constellation, so extra uses of a Skill or Burst don't show.",
    ...(!now && guide ? [`The HoYoLAB guide's numbers have another basis: ${guide.basis}.${guide.kind === "unclear" ? " It doesn't say if each one includes those before it." : ""}`] : []),
    ...(helper && !mates.length ? [`${c.name} mainly helps others, and this counts only their own damage. Import a damage dealer with artifacts to see what the squad gains.`] : []),
  ] };
}

/**
 * kind: "character" or "weapon". id: its number. owned: copies the player has, so
 * 1 is C0 or R1. wearer: the number of the character a weapon is meant for.
 * Returns null, { reason }, or { over, equipped, basis, assumes, sources, rows, others }:
 *   rows: [{ copies, change, teamChange, notes }], one for each total above `owned`.
 *   others: [{ over, change, teamChange }] instead of `rows`, when it isn't known what the character wears.
 * Changes are shares, or [low, high] when the engine and published estimates differ.
 */
export async function copyGains({ kind, id, owned = 0, wearer, roster = savedRoster(), pause = () => new Promise((done) => setTimeout(done)) }) {
  if (kind === "character") return constellations({ id, owned, roster, pause });
  const info = WEAPONS[id];
  if (kind !== "weapon" || owned >= 5) return null;
  if (!info) return { reason: "The damage formulas don't cover this weapon yet." };
  const holds = (c) => c && String(roster[c.id]?.gear?.weapon?.id) === String(id), meant = CHARACTERS.find((c) => String(c.avatar) === String(wearer));
  const c = (owned && !holds(meant) && CHARACTERS.find(holds)) || meant;
  if (!c) return owned ? { reason: "None of your characters holds this weapon, so there is nothing to measure it with." } : null;
  if (c.weapon !== info.type) return { reason: `${c.name} can't use this weapon.` };
  await formulas.load();
  await pause();
  const { bench, mates, basis, built } = fight(c, matesOf(c.id), roster);
  if (!bench) return { reason: "The damage formulas don't cover this character yet." };
  const known = PUBLISHED[id]?.wearer === c.id ? PUBLISHED[id] : null, worn = roster[c.id]?.gear?.weapon, now = worn && WEAPONS[worn.id];
  const gain = (to, from) => { const a = bench.score(to), b = bench.score(from); return b.own > 0 ? [a.own / b.own - 1, a.squad / b.squad - 1] : null; };
  const assumes = [
    ...built,
    "Every weapon counts at level 90. Situational effects count as active, with full stacks. Royal weapons count at their average, because a CRIT clears their stacks, and Blackcliff weapons without stacks, because those need kills. The rotation is a simplified one, and energy isn't in the number.",
    ...(known && !owned ? known.notes : []),
  ];
  const sources = [ENGINE, ...(known && !owned ? known.sources : [])];

  /** The first copy over one other weapon, with a published estimate where there is one. */
  function first(from) {
    const g = gain(at(info.key, 1), at(from.key, from.rank)), p = known?.over[from.key], fits = p?.rank === from.rank ? p : null;
    if (!g) return null;
    return { over: `${WEAPONS[numberOf(from.key)].name} R${from.rank}`, change: span([g[0], ...(fits?.own || [])]), teamChange: span([g[1], ...(fits?.team ? [fits.team] : [])]),
      notes: fits ? [`The planner's own estimate is ${percent(g[0])} own and ${percent(g[1])} squad damage. Published ones say ${fits.own.map(percent).join(" to ")} own${fits.team ? ` and ${percent(fits.team)} squad` : ""} damage.`] : [] };
  }

  if (owned) {
    const rows = [];
    for (let n = owned + 1; n <= 5; n++) { const g = gain(at(info.key, n), at(info.key, owned)); if (g) rows.push({ copies: n, change: g[0], teamChange: g[1], notes: [] }); await pause(); }
    return rows.length ? { over: `${info.name} R${owned}`, equipped: holds(c), basis, assumes, sources, rows } : { reason: `${c.name} does no damage in this estimate.` };
  }
  if (now) {
    const x = first({ key: now.key, rank: worn.rank || 1 });
    if (!x) return { reason: `${c.name} does no damage in this estimate.` };
    return { over: x.over, equipped: true, basis, assumes, sources, rows: [{ copies: 1, change: x.change, teamChange: x.teamChange, notes: x.notes }] };
  }
  let from = known && Object.entries(known.over).map(([key, x]) => ({ key, rank: x.rank }));
  if (!from) {
    const all = Object.values(WEAPONS).filter((w) => w.type === c.weapon && w.rarity === 4), best = [];
    for (const w of all) { best.push({ key: w.key, rank: 5, own: bench.score(at(w.key, 5)).own, free: forged(w) }); if (best.length % 4 === 0) await pause(); }
    best.sort((a, b) => b.own - a.own);
    from = [...best.filter((w) => w.free).slice(0, 2), ...best.filter((w) => !w.free).slice(0, 3)];
  }
  const others = from.map(first).filter(Boolean).map(({ over, change, teamChange }) => ({ over, change, teamChange }));
  return others.length ? { basis, assumes, sources, others } : { reason: `${c.name} does no damage in this estimate.` };
}
