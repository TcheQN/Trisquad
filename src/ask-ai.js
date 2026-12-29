// Writes the short questions players take to their own AI: whether a banner is worth
// their rolls, and what to build next. No page code here, so tests can run it.
// The planner sends nothing to an AI itself, see ask-ai-ui.js. Nothing here reads a
// UID or a player's name, and it should stay that way.
import { readiness } from "./suggest.js";

const list = (names) => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`);
const weaponOf = (r) => r?.gear?.cone || r?.gear?.weapon || null;
/** An empty line. Other empty entries are left out. */
const GAP = "\u0000";
const lines = (...all) => all.flat().filter(Boolean).map((x) => (x === GAP ? "" : x)).join("\n");
const LOOK_UP = (game) => `${game} changes often, so look up anything you don't know or that may be newer than your training, and tell me if you couldn't.`;

/** The player's characters in one game: [{ c, r }], from the squad planner's roster. */
export function ownedIn(roster, game) {
  const at = `${game.id}:`, byId = new Map(game.characters.map((c) => [c.id, c]));
  return Object.entries(roster || {}).filter(([k]) => k.startsWith(at)).map(([k, r]) => ({ c: byId.get(k.slice(at.length)), r })).filter((x) => x.c);
}

/** "Acheron E0, level 70, with Night on the Milky Way S1". A full level isn't worth the words. */
export function describe({ c, r }, game) {
  const w = weaponOf(r), full = game.fullLevel || game.defaults.level, level = Number(r.level) || full;
  return `${c.name} ${game.words.rankShort}${Number(r.eidolon) || 0}${level < full ? `, level ${level}` : ""}${w ? ` with ${w.name} ${game.weapons.rankName(Number(w.rank) || 1)}` : ""}`;
}

/** Who players or guides use with a character, most used first, as ids. `teams` is the squad planner's saved squads. */
export function matesOf(id, game, teams = {}) {
  const byId = (x) => ({ ...game.characters.find((c) => c.id === x), id: x });
  if (game.teammates) return game.teammates(id, byId).others.map((m) => m.id);
  const share = new Map();
  for (const [key, d] of Object.entries(teams)) if (key.startsWith(`${game.id}:`)) for (const squads of Object.values(d?.stages || {})) for (const [ids, rate] of squads)
    if (ids.includes(id)) for (const x of ids) if (x !== id) share.set(x, (share.get(x) || 0) + (Number(rate) || 0));
  return [...share].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([x]) => x).filter((x) => game.characters.some((c) => c.id === x));
}

/**
 * What the player has that matters for a new character: { mates, missing, similar, others, weapons }.
 * `about` is the banner's "Ice, Destruction", for someone who isn't in the lists yet.
 * others fills in the player's most built characters when few are related.
 * mates, similar and others are [{ c, r }], missing has names, and weapons has { name, rank, by }.
 */
export function related({ item, about = "", roster, game, teams }) {
  const own = ownedIn(roster, game), c = game.characters.find((x) => item.pic && String(x.avatar) === String(item.pic)) || null;
  const words = about.split(", "), element = c?.element || game.elements.find((e) => words.includes(e)), type = c ? game.typeOf(c) : game.types.find((t) => words.includes(t));
  const best = (a, b) => readiness(b.r, game.fullLevel) - readiness(a.r, game.fullLevel);
  const ids = c ? matesOf(c.id, game, teams) : [], mates = ids.map((id) => own.find((x) => x.c.id === id)).filter(Boolean);
  const missing = ids.filter((id) => !own.some((x) => x.c.id === id)).map((id) => game.characters.find((x) => x.id === id).name);
  // The same job: the same role with the same element or type. Unknown roles go by element and type alone.
  const alike = (x) => (x.c.element === element) + (game.typeOf(x.c) === type), role = c && game.roleOf(c);
  const similar = own.filter((x) => x.c.id !== c?.id && !mates.includes(x) && alike(x) && (!role || game.roleOf(x.c) === role)).sort((a, b) => alike(b) - alike(a) || best(a, b)).slice(0, 5);
  const near = [...mates, ...similar], others = near.length > 2 ? [] : own.filter((x) => x.c.id !== c?.id && !near.includes(x)).sort((a, b) => best(a, b) || b.c.rarity - a.c.rarity).slice(0, 5);
  const weapons = new Map(), good = (w) => Number(w.rarity) || (/^2[34]/.test(String(w.id)) ? 5 : 4);
  for (const { c: who, r } of own) {
    const w = weaponOf(r);
    if (w && type && game.typeOf(who) === type && !(weapons.get(String(w.id))?.rank >= (Number(w.rank) || 1))) weapons.set(String(w.id), { name: w.name, rank: Number(w.rank) || 1, by: who.name, good: good(w) });
  }
  return { c, element, type, mates, missing, similar, others, weapons: [...weapons.values()].sort((a, b) => b.good - a.good).slice(0, 5) };
}

/**
 * Is this banner worth it? `b`: { closes, opens, note } as text. `items`: the banner's, each
 * { name, label, has, gain }, with `has` such as "E0", "" for none and null when unknown.
 * `rolls`: { word, now, later }, `later` null when nothing more is counted.
 * `pity`: ["31 on the character banner, …"]. `chances`: [{ what, now, later }] as text.
 */
export function bannerQuestion({ game, b, items, who, rolls, pity, chances, plan = [], next = [], imported }) {
  const [main] = items, w = game.weapons, facts = [who.element, who.type].filter(Boolean).join(" ");
  const has = (i) => (i.has === null ? "not sure" : i.has || "don't have it");
  const people = (all) => all.map((x) => describe(x, game)).join("; ");
  return lines(
    `I play ${game.name}. Is it worth rolling for ${main.name}${facts ? ` (${facts})` : ""} on my account, or should I skip?`,
    [b.opens && `The banner opens ${b.opens}.`, b.closes ? `It closes ${b.closes}.` : "It has no end date.", b.note].filter(Boolean).join(" "),
    GAP, "What I have:",
    items.map((i) => `- ${i.label ? `${i.label} ` : ""}${i.name}: ${has(i)}${i.gain ? `. ${i.has ? "The next copy" : "Getting it"} is worth ${i.gain}, by my planner's estimate` : ""}`),
    who.mates.length && `- Usual teammates I have: ${people(who.mates)}`,
    imported && who.missing.length && `- Usual teammates I don't have: ${who.missing.join(", ")}`,
    who.similar.length && `- Similar characters I have: ${people(who.similar)}`,
    who.others.length && `- Others I have: ${people(who.others)}`,
    who.weapons.length && `- ${w.plural[0].toUpperCase()}${w.plural.slice(1)} they could use: ${who.weapons.map((x) => `${x.name} ${w.rankName(x.rank)} (on ${x.by})`).join(", ")}`,
    !imported && "- I haven't listed my characters, so ask me about them if it matters",
    GAP, `My ${rolls.word}:`,
    `- ${rolls.now} now${rolls.later === null ? "" : `, about ${rolls.later} by the time it closes`}`,
    pity.map((t) => `- ${t}`),
    chances.length && "- Chance if I spend everything on it:",
    chances.map((x) => `  - ${x.what}: ${[x.now && `${x.now} now`, x.later && `${x.later} by the time it closes`].filter(Boolean).join(", ")}`),
    plan.length && `- I'm also saving for: ${plan.join(", ")}`,
    next.length && `- Coming later: ${next.join(", ")}`,
    GAP, `Start with "Roll" or "Skip", then tell me why in a few sentences: what it adds to my account, and whether the chance is good enough. ${LOOK_UP(game.short)}`,
  );
}

/**
 * Which of two? Each of `options` is { name, facts, has, forWhom, opens, closes, note, gain,
 * who, pity, now, later, isWeapon } as text, with `who` from related(). `both` is the chance of
 * getting both, or "". `rolls`: { word, now }.
 */
export function compareQuestion({ game, options, rolls, both = "", plan = [], imported }) {
  const w = game.weapons, people = (all) => all.map((x) => describe(x, game)).join("; ");
  const part = (o, k) => [GAP, `Option ${k + 1}: ${o.name}${o.facts ? ` (${o.facts})` : ""}`,
    `- ${[o.opens && `Opens ${o.opens}`, o.closes ? `${o.opens ? "closes" : "Closes"} ${o.closes}` : "No end date"].filter(Boolean).join(", ")}${o.note ? `. ${o.note}` : ""}`,
    `- I have now: ${o.has === null ? "not sure" : o.has || "none"}`,
    o.forWhom && `- For ${o.forWhom}`,
    o.gain && `- Worth ${o.gain}, by my planner's estimate`,
    !o.isWeapon && o.who.mates.length && `- Usual teammates I have: ${people(o.who.mates)}`,
    !o.isWeapon && imported && o.who.missing.length && `- Usual teammates I don't have: ${o.who.missing.join(", ")}`,
    !o.isWeapon && o.who.similar.length && `- Similar characters I have: ${people(o.who.similar.slice(0, 3))}`,
    o.who.weapons.length && `- ${w.plural[0].toUpperCase()}${w.plural.slice(1)} ${o.isWeapon ? "I could use instead" : "they could use"}: ${o.who.weapons.slice(0, 3).map((x) => `${x.name} ${w.rankName(x.rank)} (on ${x.by})`).join(", ")}`,
    `- ${o.pity}`,
    (o.now || o.later) && `- Chance if I spend everything on it: ${[o.now && `${o.now} now`, o.later && `${o.later} by the time it closes`].filter(Boolean).join(", ")}`];
  const named = new Set(options.filter((o) => !o.isWeapon).flatMap((o) => [...o.who.mates, ...o.who.similar.slice(0, 3)]).map((x) => x.c.id));
  const others = new Map(options.flatMap((o) => o.who.others).filter((x) => !named.has(x.c.id)).map((x) => [x.c.id, x]));
  return lines(
    `I play ${game.name}. Should I roll for ${options[0].name} or ${options[1].name}?`,
    options.flatMap(part),
    GAP, `My ${rolls.word}: ${rolls.now} now`,
    both && `Chance of getting both: ${both}`,
    others.size && `Others I have: ${people([...others.values()].slice(0, 5))}`,
    !imported && "I haven't listed my characters, so ask me about them if it matters.",
    plan.length && `I'm also saving for: ${plan.join(", ")}`,
    GAP, `Start with the one to roll for, or "Skip both", then tell me why in a few sentences: what each adds to my account, and whether the chance is good enough. ${LOOK_UP(game.short)}`,
  );
}

const HSR_SKILLS = ["001", "002", "003", "004"];
/** Skill levels in the order the game shows them, or "". */
function skillsOf(gear) {
  if (gear?.traces) return HSR_SKILLS.map((k) => gear.traces[k] ?? "?").join("/");
  if (gear?.talents) return gear.talents.join("/");
  if (gear?.skills) return `${["basic", "dodge", "assist", "special", "chain"].map((k) => gear.skills[k] ?? "?").join("/")}, core ${"0ABCDEF"[gear.core || 0]}`;
  return "";
}
const SKILL_ORDER = { hsr: "Basic ATK, Skill, Ultimate, Talent", genshin: "Normal Attack, Skill, Burst", zzz: "Basic, Dodge, Assist, Special, Chain" };

/** One character with their gear, for the question about upgrades. */
function build(x, game) {
  const { gear } = x.r, relics = gear?.relics || [], low = relics.filter((p) => p.level < (game.id === "genshin" ? 20 : 15)).length, skills = skillsOf(gear), sheet = gear?.sheet || {};
  const w = weaponOf(x.r), top = game.weapons.maxLevel || 80, crit = sheet["CRIT Rate"] && `CRIT ${sheet["CRIT Rate"]} / ${sheet["CRIT DMG"]}`;
  return [describe(x, game) + (w?.level && w.level < top ? ` (level ${w.level})` : ""), skills && `skills ${skills}`, game.gear.activeSets(relics).join(" + ") || (relics.length ? "no complete set" : `${game.relicScan.many} not known`), low && `${low} ${low === 1 ? game.relicScan.one : game.relicScan.many} not fully leveled`, crit].filter(Boolean).join(", ");
}

/**
 * What should I invest in next? `squads`: [{ where, ids }] for this cycle. `modes`:
 * [{ name, result, weak }] as text. `upgrades`: [{ name, items: ["Skill, level 8 → 10: +4.1%"] }],
 * from the planner's own estimates. `most`: how many characters get a line of their own.
 */
export function investQuestion({ game, roster, squads = [], modes = [], upgrades = [], most = 8 }) {
  const own = ownedIn(roster, game), used = new Set(squads.flatMap((s) => s.ids)), name = (id) => game.characters.find((c) => c.id === id)?.name;
  const sorted = own.slice().sort((a, b) => used.has(b.c.id) - used.has(a.c.id) || readiness(b.r, game.fullLevel) - readiness(a.r, game.fullLevel));
  const main = sorted.slice(0, most), rest = sorted.slice(most, most + 30), more = sorted.length - most - rest.length;
  const skills = main.some((x) => skillsOf(x.r.gear));
  return lines(
    `I play ${game.name}. What should I invest in next to do better in endgame?`,
    GAP, "My main characters:",
    main.map((x) => `- ${build(x, game)}`),
    skills && `(Skill levels: ${SKILL_ORDER[game.id]}.)`,
    rest.length && `Others I have: ${rest.map((x) => `${x.c.name} ${game.words.rankShort}${Number(x.r.eidolon) || 0}`).join(", ")}${more > 0 ? ` and ${more} more` : ""}`,
    squads.length && [GAP, "My squads:", squads.map((s) => `- ${s.where}: ${s.ids.map(name).filter(Boolean).join(", ")}`)].flat(),
    modes.length && [GAP, "Endgame now:", modes.map((m) => `- ${m.name}: ${m.result}${m.weak ? `. Good elements: ${m.weak}` : ""}`)].flat(),
    upgrades.length && [GAP, "Damage each upgrade adds, by my planner's estimate:", upgrades.map((u) => `- ${u.name}: ${u.items.join("; ")}`)].flat(),
    GAP, `Give me the 3 best next steps in order, with a short reason for each. Prefer upgrades I can farm over new rolls, and tell me what isn't worth it. ${LOOK_UP(game.short)}`,
  );
}

/** "ATK 43.2%, +15, Set Name, with CRIT Rate 5.8%, SPD 4" for one piece. */
export const pieceText = (p, game) => `${p.main ? `${p.main.join(" ")}, ` : ""}+${p.level}, ${game.gear.setName(p.set)}${p.subs?.length ? `, with ${p.subs.map(([k, v]) => `${k} ${v}`).join(", ")}` : ""}`;

/**
 * How can I improve this character? `x`: { c, r }. `rec`: recommendedFor() or null.
 * From the planner's formulas, each optional: `stats` and `fight` as text, `levels` as
 * ["Skill, level 8 → 10: +4.1%"], and `swaps`: [{ where, what, from, gain }] with pieces
 * and weapons the player owns, `gain` as text or "".
 */
export function improveQuestion({ game, x, rec = null, stats = [], fight = "", levels = [], swaps = [] }) {
  const { c, r } = x, { gear } = r, w = weaponOf(r), relics = gear?.relics || [], skills = skillsOf(gear), { many } = game.relicScan, slots = game.gear.slots.slice(1);
  const missing = relics.length ? slots.filter((_, i) => !relics.some((p) => p.slot === i + 1)) : [];
  const mains = Object.entries(rec?.mains || {}).filter(([, all]) => all.length).map(([n, all]) => `${game.gear.slots[n]} ${all.join(" or ")}`);
  return lines(
    `I play ${game.name}. How can I improve my ${c.name} (${c.element} ${game.typeOf(c)})?`,
    GAP, "What they have now:",
    `- Level ${r.level}, ${game.words.rankShort}${Number(r.eidolon) || 0}`,
    w ? `- ${game.weapons.label[0].toUpperCase()}${game.weapons.label.slice(1)}: ${w.name}, level ${w.level}, ${game.weapons.rankName(Number(w.rank) || 1)}` : `- No ${game.weapons.label} saved`,
    skills && `- Skill levels (${SKILL_ORDER[game.id]}): ${skills}`,
    stats.length && `- Stats without squad buffs: ${stats.join(", ")}`,
    relics.length ? relics.slice().sort((a, b) => a.slot - b.slot).map((p) => `- ${game.gear.slots[p.slot]}: ${pieceText(p, game)}`) : `- Their ${many} aren't saved`,
    missing.length && `- Empty: ${missing.join(", ")}`,
    rec && [GAP, "Recommended for them, as my planner lists it:",
      rec.sets.length && `- Sets: ${rec.sets.map((s) => game.gear.setName(s)).join("; ")}`,
      mains.length && `- Main stats: ${mains.join("; ")}`,
      rec.subs.length && `- Substats: ${rec.subs.join(", ")}`],
    swaps.length && [GAP, "Better options I already own, each swapped in alone:", swaps.map((s) => `- ${s.where}: ${s.what} (${s.from}${s.gain ? `, ${s.gain}` : ""})`)].flat(),
    levels.length && [GAP, "Damage from leveling, by my planner's estimate:", levels.map((t) => `- ${t}`)].flat(),
    fight && [GAP, `The estimates are ${fight}.`],
    GAP, `Give me the 3 best next steps in order, with a short reason for each: what to level, which pieces to swap or farm, and which stats to aim for. Prefer what I can farm over new rolls. ${LOOK_UP(game.short)}`,
  );
}

/** Elements that several enemies of a mode are weak to, most common first. `weakOf(enemy, stage)` gives the list. */
export function commonWeak(mode, weakOf = (e) => e.weaknesses) {
  const n = new Map();
  for (const s of mode.stages) for (const e of s.enemies) for (const el of weakOf(e, s) || []) n.set(el, (n.get(el) || 0) + 1);
  return list([...n].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([el]) => el));
}

/** Longer addresses can fail, so a longer question is only copied. */
const LONGEST = 4000;
export const ASSISTANTS = [
  { id: "claude", name: "Claude", url: "https://claude.ai/new" },
  { id: "chatgpt", name: "ChatGPT", url: "https://chatgpt.com/" },
];
/** An assistant's address with the question filled in: { url, filled }. */
export function linkFor({ url }, text) {
  const q = encodeURIComponent(text), filled = q.length <= LONGEST;
  return { url: filled ? `${url}?q=${q}` : url, filled };
}
