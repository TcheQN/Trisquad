// Endgame rewards: when each mode resets, what one cycle pays, and what is left
// of the current one. No page code here, so tests can run it.
import { doneKey } from "../endgame.js";
import { moment } from "./math.js";

const DAY = 86400000;
const iso = (ms) => new Date(ms).toISOString().slice(0, 10);

/**
 * The current cycle: { start, next, later(until) } in real time. A mode resets
 * at 04:00 server time, either every `every` days counted from `reset`, or on day
 * `monthly` of each month. later() counts the resets after now, up to `until`.
 */
export function cycle(mode, now, server, reset = mode.reset) {
  let at;
  if (mode.monthly) {
    const d = new Date(now + Date.parse("1970-01-01T00:00Z") - moment("1970-01-01T04:00", server));
    const first = d.getUTCFullYear() * 12 + d.getUTCMonth() - (d.getUTCDate() < mode.monthly ? 1 : 0);
    at = (n) => moment(`${iso(Date.UTC(Math.floor((first + n) / 12), (first + n) % 12, mode.monthly))}T04:00`, server);
  } else {
    const from = moment(`${reset}T04:00`, server), size = mode.every * DAY, k = Math.floor((now - from) / size);
    at = (n) => from + (k + n) * size;
  }
  return { start: at(0), next: at(1), later: (until) => { let n = 0; while (at(n + 1) <= until) n++; return n; } };
}

/** Jade for a number of stars. `pays` is [[stars, jade], ...]: every step reached pays. */
export const starPay = (mode, stars) => mode.pays.reduce((sum, [n, jade]) => sum + (stars >= n ? jade : 0), 0);

/**
 * Battle records from the squad planner's saved data, by mode:
 * { id: { reset, now: { stars, max, extra, done, at } or null, best: { stars, extra } or null } }.
 * `now` is only set when the record belongs to the cycle that is live. `best` is
 * the most stars in any cycle. `reset` is the next reset when the planner knows it.
 */
export function readRecords(gameId, modes, done, server, time) {
  const out = {};
  for (const m of modes || []) {
    const from = m.window?.start ? moment(`${m.window.start}T04:00`, server) : null, to = m.window?.end ? moment(`${m.window.end}T04:00`, server) + DAY : null;
    const live = from !== null && from <= time && to !== null && time < to, r = live && done?.[doneKey(gameId, m)];
    const all = Object.entries(done || {}).filter(([k, x]) => k.startsWith(`${gameId}:${m.id}:`) && x?.stars > 0).map(([, x]) => x);
    // A record read before this cycle began can't be about it.
    const read = r && r.max > 0 && !(r.at < from);
    out[m.id] = { reset: to === null ? null : iso(Date.parse(`${m.window.end}T00:00Z`) + DAY),
      now: r && (read || r.done) ? { stars: read ? r.stars : null, max: r.max, extra: read ? r.extra || 0 : 0, done: !!r.done, at: read ? r.at || null : null } : null,
      best: all.length ? { stars: Math.max(...all.map((x) => x.stars)), extra: Math.max(...all.map((x) => x.extra || 0)) } : null };
  }
  return out;
}

/**
 * Each mode's rewards: [{ mode, start, next, later, stars, starward, per, full, left, earned, record, ownLeft, ownPer }].
 * `per` is what a coming cycle is expected to pay, `left` what is still to earn in the current one.
 * `choices` holds the user's numbers: { id: { stars, starward, per, left: [cycle start, amount] } }.
 */
export function endgame(modes, choices = {}, records = {}, now, server) {
  return (modes || []).map((mode) => {
    const mine = choices[mode.id] || {}, r = records[mode.id] || {}, c = cycle(mode, now, server, r.reset || mode.reset), rec = r.now;
    const stars = mode.pays ? Math.min(mode.stars, mine.stars ?? r.best?.stars ?? mode.stars) : null;
    const starward = !!mode.starward && (mine.starward ?? r.best?.extra > 0);
    const bonus = starward ? mode.starward : 0;
    const full = (mode.pays ? starPay(mode, mode.stars) : mode.jade) + bonus;
    const per = mode.pays ? starPay(mode, stars) + bonus : Math.min(mode.jade, mine.per ?? mode.jade);
    const known = rec && rec.stars !== null, earned = known ? starPay(mode, rec.stars) + (rec.extra > 0 ? mode.starward || 0 : 0) : null;
    // Ticking "Done" below full stars means the player is finished with it.
    const guess = known && !(rec.done && rec.stars < mode.stars) ? Math.max(0, full - earned) : rec?.done ? 0 : per;
    const ownLeft = mine.left?.[0] === c.start && mine.left[1] !== guess;
    return { mode, ...c, stars, starward, per, full, earned, record: rec || null, guess, left: ownLeft ? mine.left[1] : guess, ownLeft,
      ownPer: mode.pays ? mine.stars !== undefined || mine.starward !== undefined : per !== mode.jade };
  });
}

/** Moves the single amount per version that older versions kept to each mode. `was` was its default. */
export function splitSteady(s, modes, was) {
  if (s.steady === undefined) return;
  const share = s.steady / was;
  delete s.steady;
  if (share === 1) return;
  for (const m of modes) {
    if (!m.pays) { s.modes[m.id] = { per: Math.min(m.jade, Math.round(m.jade * share)) }; continue; }
    let stars = m.stars;
    while (stars > 0 && starPay(m, stars) > starPay(m, m.stars) * share) stars--;
    s.modes[m.id] = { stars };
  }
}
