// Reads what hoyolab-capture.js copied from Genshin's battle records on HoYoLAB.
// The copied text holds results, squads, characters and gear, never a cookie, token or UID.
import { characterOf, gearFromHoyolab, levelsRaised, missing, weaponFromHoyolab } from "./gear.js";
import { cycleOf } from "./cycles.js";

const SERVER = { os_usa: "america", os_euro: "europe", os_asia: "asia", os_cht: "tw" };
const day = (ms) => new Date(ms).toISOString().slice(0, 10);

// What one cycle pays in primogems. Sources, read 2026-12-27:
//   https://howtoplayhub.com/genshin-impact/spiral-abyss-guide (each of floors 9 to 12: 50 at 3 stars, 50 at 6, 100 at 9)
//   https://gamertagmythras.com/blog/genshin-impact/genshin-imaginarium-theater-guide (acts, and 100 per Arcana Challenge)
//   https://www.icy-veins.com/genshin-impact/stygian-onslaught (150 each for Normal, Advancing and Hard)
const FLOOR = [[3, 50], [6, 50], [9, 100]], FLOORS = [9, 10, 11, 12];
const ACTS = [60, 60, 100, 60, 60, 100, 60, 120, 60, 120], ARCANA = 100, ARCANAS = 2;
const STYGIAN = 150, PAID = 3;
export const PAYS = { "spiral-abyss": 800, "imaginarium-theater": 1000, "stygian-onslaught": 450 };
export const floorPay = (stars) => FLOOR.reduce((sum, [n, gems]) => sum + (stars >= n ? gems : 0), 0);

/**
 * What the Abyss paid. The page lists only floors that were fought. Floors the
 * game let the player skip count in the total with 9 stars each. null when the
 * stars don't add up that way.
 */
export function abyssPay(total, floors = []) {
  const fought = floors.filter((f) => FLOORS.includes(Number(f.index)));
  const missing = total - fought.reduce((sum, f) => sum + (Number(f.star) || 0), 0), skipped = missing / 9;
  if (missing < 0 || !Number.isInteger(skipped) || skipped > FLOORS.length - fought.length) return null;
  return fought.reduce((sum, f) => sum + floorPay(Number(f.star) || 0), 0) + skipped * floorPay(9);
}
export const theaterPay = (acts, arcana) => ACTS.slice(0, acts).reduce((a, b) => a + b, 0) + Math.min(ARCANAS, arcana) * ARCANA;
export const stygianPay = (difficulty) => Math.min(PAID, Math.max(0, difficulty)) * STYGIAN;

const written = (t) => (t?.year ? Date.UTC(t.year, t.month - 1, t.day, t.hour || 0, t.minute || 0) : NaN);
/** The middle of a cycle. It names the right cycle whichever time zone the page's times are in. */
const middle = (from, to) => { const m = (from + to) / 2; return Number.isFinite(m) && m > 0 ? day(m) : null; };

/**
 * Results of the live cycles: [{ id, cycle, window, stars, max, extra, done, earned, of, teams }].
 * `stars` counts acts in the Theater and the difficulty in Stygian Onslaught, and
 * `extra` counts Arcana Challenges. `earned` is null when the record doesn't settle it.
 * `teams` holds the game's character numbers: { stageId: [numbers] }.
 * `serverNow` is the server's wall clock written as UTC milliseconds.
 */
export function readModes(records, serverNow) {
  const today = day(serverNow - 4 * 3600000), out = [];
  const add = (id, about, r) => {
    const own = about && cycleOf(id, about), live = cycleOf(id, today);
    if (!own || !live || own.window.start !== live.window.start) return;
    out.push({ id, ...own, extra: 0, teams: {}, ...r, done: r.earned === PAYS[id], of: PAYS[id] });
  };
  const unix = (t) => Number(t) * 1000;

  const a = records?.spiral_abyss;
  if (a) {
    const stars = Number(a.total_star) || 0, last = (a.floors || []).find((f) => Number(f.index) === 12)?.levels?.at(-1);
    const teams = Object.fromEntries((last?.battles || []).map((b) => [b.index === 2 ? "second-half" : "first-half", (b.avatars || []).map((x) => x.id)]).filter(([, t]) => t.length));
    add("spiral-abyss", middle(unix(a.start_time), unix(a.end_time)), { stars, max: 36, earned: abyssPay(stars, a.floors), teams });
  }
  for (const run of records?.role_combat || []) {
    const s = run.schedule || {}, dates = middle(written(s.start_date_time), written(s.end_date_time)) || middle(unix(s.start_time), unix(s.end_time));
    const acts = run.has_data === false ? 0 : Math.min(ACTS.length, Number(run.stat?.max_round_id) || 0), extra = run.has_data === false ? 0 : Math.min(ARCANAS, Number(run.stat?.tarot_finished_cnt) || 0);
    add("imaginarium-theater", dates, { stars: acts, max: ACTS.length, extra, earned: theaterPay(acts, extra) });
  }
  for (const run of records?.hard_challenge || []) {
    // Only the solo result, because no source says whether a co-op one pays the same.
    const s = run.schedule || {}, best = Number(run.single?.best?.difficulty) || 0;
    const teams = Object.fromEntries((run.single?.challenge || []).map((c, i) => [`boss-${i + 1}`, (c.teams || []).map((x) => x.avatar_id)]).filter(([, t]) => t.length));
    add("stygian-onslaught", middle(unix(s.start_time), unix(s.end_time)), { stars: best, max: 6, earned: stygianPay(best), teams });
  }
  return out;
}

/** One answer saved from the page by hand, in the shape the capture script writes. */
function fromRaw(body) {
  const d = body?.data;
  if (!d) return null;
  if (d.floors && "total_star" in d) return { records: { spiral_abyss: d } };
  if (Array.isArray(d.data)) return d.data.some((x) => x.stat) ? { records: { role_combat: d.data } } : d.data.some((x) => x.single) ? { records: { hard_challenge: d.data } } : null;
  if (Array.isArray(d.list)) return d.list.some((x) => x.base) ? { details: d.list.map((x) => ({ ...x, ...x.base, weapon: x.weapon, properties: [...(x.selected_properties || []), ...(x.base_properties || []), ...(x.extra_properties || []), ...(x.element_properties || [])] })) }
    : d.list.some((x) => "actived_constellation_num" in x) ? { avatars: d.list } : null;
  return null;
}
/** Whether a pasted answer belongs to Genshin. */
export const isOurs = (data) => (data?.kind === "squad-planner-hoyolab" ? data.game === "genshin" : !!fromRaw(data));

/** Reads parsed data that isOurs() accepts. Returns { server, modes, found, unmapped, missing, bookmark }, where `missing` is a sentence about `unmapped`. */
export function importRecords(data, serverClockFor) {
  const raw = data.kind !== "squad-planner-hoyolab", d = raw ? fromRaw(data) : data, server = SERVER[d.server] || null;
  const modes = readModes(d.records, serverClockFor(server));
  const people = new Map((d.avatars || []).map((a) => [Number(a.id), a])), details = new Map((d.details || []).map((a) => [Number(a.id), a]));
  for (const [id, a] of details) if (!people.has(id)) people.set(id, a);
  const found = [], unmapped = [], raised = levelsRaised([...details.values()]);
  for (const [id, a] of people) {
    const character = characterOf(id, a);
    if (!character) { unmapped.push(id); continue; }
    const more = details.get(id), weapon = weaponFromHoyolab(a.weapon);
    found.push({ character, level: Number(a.level) || 1, eidolon: Number(a.actived_constellation_num) || 0, stats: null, avatar: id, gear: more ? gearFromHoyolab(more, character, raised) : weapon && { weapon } });
  }
  // The Traveler has a planner id per element, and results only give the number.
  const own = new Map(found.map((f) => [f.character.avatar, f.character.id]));
  const idOf = (n) => own.get(characterOf(n, { element: "Anemo" })?.avatar) || characterOf(n, { element: "Anemo" })?.id || `av${n}`;
  for (const m of modes) m.teams = Object.fromEntries(Object.entries(m.teams).map(([k, ids]) => [k, ids.map(idOf)]));
  return { game: "genshin", server, modes, found, unmapped, missing: missing(unmapped), bookmark: raw ? 0 : Number(d.bookmark) || 1 };
}

/** Gear from an import on top of saved gear. An import with only the weapon keeps the rest. */
export const mergeGear = (was, now) => (!now ? was : now.relics ? now : { ...was, ...now });
