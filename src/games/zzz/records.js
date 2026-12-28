// Zenless Zone Zero's battle records from HoYoLAB, copied by the bookmark in
// ../../hoyolab-capture.js. It brings every agent with level and Mindscape,
// W-Engine, Drive Discs and skills for the agents whose own page was opened, and
// the results of the live Shiyu Defense and Deadly Assault, and current events.
import { cycleOf, currentModes } from "./cycles.js";
import { gearFromHoyolab, levelsRaised } from "./gear.js";
import { CHARACTERS } from "./people.js";

const SERVER = { prod_gf_us: "america", prod_gf_eu: "europe", prod_gf_jp: "asia", prod_gf_sg: "tw" };
const list = (d) => d?.avatar_list || d?.data?.avatar_list;

/** Whether copied data is this game's: from the bookmark, or one answer pasted by hand. Star Rail's agents have a `base_type`. */
export const isOurs = (data) => (data?.kind === "squad-planner-hoyolab" ? data.game === "zzz" : !!list(data)?.some?.((a) => a.avatar_profession));

// What one cycle pays in Polychrome. Source, read 2026-12-27: https://timesaver.gg/blog/zzz-polychrome-farming
// Deadly Assault pays 50 for each of the first six stars, and nothing for later ones or for Adversity.
// Shiyu Defense pays 780 once all five frontiers have an S, and nothing for S+.
export const PAYS = { "shiyu-defense": 780, "deadly-assault": 300 };
const RATING = { B: 1, A: 2, S: 3, "S+": 3 }, STAR = 50, PAID_STARS = 6;

const day = (ms) => new Date(ms).toISOString().slice(0, 10);
/** A date as the page gives it: its parts, or seconds. */
const read = (t) => (t?.year ? Date.UTC(t.year, t.month - 1, t.day, t.hour || 0, t.minute || 0) : Number(t) * 1000 || NaN);
/** The middle of a cycle names the right one, whichever time zone the dates are in. */
const middle = (from, to) => { const m = (read(from) + read(to)) / 2; return Number.isFinite(m) ? day(m) : null; };
const plain = (name) => String(name || "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");

/**
 * Results of the live cycles, like Genshin's: [{ id, cycle, window, stars, max, extra, done, earned, of, teams }].
 * In Shiyu Defense, `stars` counts the ranks reached in the Fifth Frontier (B, A, S), with `rating` and `score`.
 * In Deadly Assault, `extra` counts Adversity's stars. `done` means no Polychrome is left.
 * `earned` is null when the record doesn't settle it. `serverNow` is the server's wall clock written as UTC milliseconds.
 */
export function readModes(records, serverNow) {
  const today = day(serverNow - 4 * 3600000), out = [], ids = (x) => (x.avatars || []).map((a) => Number(a.id));
  const add = (id, about, r) => {
    const own = about && cycleOf(id, about);
    if (!own || own.window.start !== cycleOf(id, today).window.start) return;
    out.push({ id, ...own, extra: 0, ...r, of: PAYS[id], teams: Object.fromEntries(Object.entries(r.teams).filter(([, t]) => t.length)) });
  };
  const s = records?.shiyu;
  if (s) {
    const rating = s.pass_fifth_floor && RATING[s.brief?.rating] ? s.brief.rating : "", stars = RATING[rating] || 0, fourth = s.fourth?.rating;
    // The page shows only the last two frontiers. Someone with an S in both has it in the easier ones.
    add("shiyu-defense", middle(s.start, s.end) || middle(s.begin_time, s.end_time), { stars, max: 3, rating, score: Number(s.brief?.score) || 0, done: stars === 3 && !["A", "B"].includes(fourth),
      earned: stars === 3 && fourth === "S" ? PAYS["shiyu-defense"] : null, teams: Object.fromEntries((s.rooms || []).slice(0, 3).map((x, i) => [`room-${i + 1}`, ids(x)])) });
  }
  const a = records?.assault;
  if (a) {
    const list = a.has_data === false ? [] : a.list || [], hard = a.has_data === false ? [] : a.hard || [], stars = Math.min(9, list.length ? Number(a.total_star) || 0 : 0);
    const about = middle(a.start, a.end), stages = about ? currentModes(about).find((m) => m.id === "deadly-assault").stages : [];
    // A trial that wasn't played may be missing from the list, so the boss's name comes before the place in it.
    const at = (x, i) => stages.find((t) => t.id !== "adversity" && x.boss && t.enemies.some((e) => plain(e.name) === plain(x.boss)))?.id || (list.length === 3 ? `trial-${i + 1}` : null);
    const teams = Object.fromEntries([...list.map((x, i) => [at(x, i), ids(x)]).filter(([id]) => id), ["adversity", ids(hard[0] || {})]]), earned = Math.min(PAID_STARS, stars) * STAR;
    add("deadly-assault", about, { stars, max: 9, extra: hard.reduce((sum, x) => sum + (Number(x.star) || 0), 0), score: list.length ? Number(a.total_score) || 0 : 0, earned, done: earned === PAYS["deadly-assault"], teams });
  }
  return out;
}

/** Events with Polychrome: [{ id, name, total, got, start, end }] with times in milliseconds, or null when they weren't read. */
export function readEvents(list) {
  const ms = (t) => Number(t) * 1000 || null;
  return Array.isArray(list) ? list.filter((e) => Number(e.monochrome_cnt) > 0 && e.state !== "STATE_END").map((e) => {
    const total = Number(e.monochrome_cnt), got = e.state === "STATE_COMPLETED" ? total : Math.min(total, Number(e.monochrome_got_cnt) || 0);
    return { id: String(e.activity_id).replace(/\W/g, ""), name: String(e.name || "Event"), total, got, start: ms(e.start_ts), end: ms(e.end_ts) };
  }) : null;
}

/** `data` is parsed already. Answers like Genshin's in ../genshin/records.js. */
export function importRecords(data, serverClockFor) {
  const raw = data.kind !== "squad-planner-hoyolab", d = raw ? { avatars: list(data), details: list(data).filter((a) => a.skills) } : data;
  const people = new Map((d.avatars || []).map((a) => [Number(a.id), a])), details = new Map((d.details || []).map((a) => [Number(a.id), a]));
  for (const [id, a] of details) people.set(id, { ...people.get(id), ...a });
  const found = [], unmapped = [], raised = levelsRaised([...details.values()]);
  for (const [id, a] of people) {
    const character = CHARACTERS.find((c) => c.avatar === id), more = details.get(id);
    if (!character) { unmapped.push(id); continue; }
    found.push({ character, level: Number(a.level) || 1, eidolon: Number(a.rank) || 0, stats: {}, avatar: id, gear: more ? gearFromHoyolab(more, raised) : null });
  }
  const n = unmapped.length, server = SERVER[d.server] || null, modes = readModes(d.records, serverClockFor(server));
  const idOf = (id) => CHARACTERS.find((c) => c.avatar === id)?.id || `av${id}`;
  for (const m of modes) m.teams = Object.fromEntries(Object.entries(m.teams).map(([k, ids]) => [k, ids.map(idOf)]));
  return { game: "zzz", server, modes, events: readEvents(d.records?.events), found, unmapped, bookmark: raw ? 0 : Number(d.bookmark) || 1,
    missing: n ? `The planner doesn't know ${n === 1 ? "the agent with number" : "the agents with numbers"} ${unmapped.join(", ")} yet, probably because ${n === 1 ? "it's" : "they're"} newer than this version.` : "" };
}
