// Roll odds and income. No page code here, so tests can run it.
import { SERVERS } from "../endgame.js";

const HOUR = 3600000, DAY = 24 * HOUR, RESET_HOUR = 4;
const offset = (server) => (SERVERS[server] || SERVERS.america).offset * HOUR;

/** Reads a banner time: "...Z" is a fixed moment, anything else is the server's clock. */
export function moment(text, server) {
  if (!text) return null;
  return text.endsWith("Z") ? Date.parse(text) : Date.parse(`${text}Z`) - offset(server);
}

/** Server resets after `from`, up to and including `to`. `every`: day, week (Monday) or month (the 1st). */
export function resets(every, from, to, server) {
  const shift = offset(server) - RESET_HOUR * HOUR;
  const a = Math.floor((from + shift) / DAY), b = Math.floor((to + shift) / DAY);
  if (b <= a) return 0;
  if (every === "day") return b - a;
  // Day 0 (1970-01-01) was a Thursday, so Mondays are the days d with (d + 3) % 7 = 0.
  if (every === "week") return Math.floor((b + 3) / 7) - Math.floor((a + 3) / 7);
  const month = (d) => { const x = new Date(d * DAY); return x.getUTCFullYear() * 12 + x.getUTCMonth(); };
  return month(b) - month(a);
}

/** What is still to collect of a one-time reward. `left` holds the user's amounts, by reward. */
export function remaining(o, left = {}) {
  const part = (k) => (o[k] ? Math.min(o[k], Math.max(0, left[o.id]?.[k] ?? o[k])) : 0);
  return { jade: part("jade"), passes: part("passes") };
}

/**
 * Where income between `now` and `until` comes from. `s` holds the user's choices.
 * Returns [{ group, label, how, jade, passes, src, own }]. `src` names one of the
 * game's `sources`, and `own` is true when the amount is the user's own number.
 * `modes` is what endgame() in endgame.js gives.
 */
export function earnings(data, s, now, until, server, modes = []) {
  const out = [];
  if (until <= now) return out;
  const inc = data.income, versionEnd = moment(inc.versionEnd, server);
  const amount = (x) => [x.jade && `${x.jade.toLocaleString("en-US")} ${data.money}`, x.passes && `${x.passes} ${data.pass[x.passes === 1 ? 0 : 1]}`].filter(Boolean).join(" and ");
  const add = (group, x, times, how, more = {}) => {
    const row = { group, label: x.label, jade: (x.jade || 0) * times, passes: (x.passes || 0) * times, how, src: x.src, note: x.note, ...more };
    if (row.jade || row.passes) out.push(row);
  };
  for (const r of inc.recurring) {
    const n = resets(r.every, now, until, server);
    if (s.recurring[r.id] ?? r.on) add("Repeats", r, n, `${n} ${r.every}${n === 1 ? "" : "s"} × ${amount(r)}`);
  }
  const share = (n, x) => `${Math.round(n)} day${Math.round(n) === 1 ? "" : "s"}, at ${amount(x)} per ${inc.versionDays}-day version`;
  for (const m of modes) {
    const n = m.later(until), jade = m.left + n * m.per;
    const how = [m.left && `${m.left.toLocaleString("en-US")} left in this cycle`, n && `${n} reset${n === 1 ? "" : "s"} × ${m.per.toLocaleString("en-US")} ${data.money}`].filter(Boolean).join(" + ");
    add("Endgame modes", { label: m.mode.name, src: m.mode.src, jade }, 1, how);
  }
  if (now < versionEnd) {
    for (const o of inc.oneOff) if ((s.oneOff[o.id] ?? o.on) && (!o.from || moment(o.from, server) <= until) && (!o.until || moment(o.until, server) > now)) {
      const x = remaining(o, s.left), all = x.jade === (o.jade || 0) && x.passes === (o.passes || 0);
      add(`Version ${inc.version}`, { ...o, ...x }, 1, all ? "once" : `${amount(x)} left of ${amount(o)}`);
    }
  }
  const laterDays = Math.max(0, until - Math.max(now, versionEnd)) / DAY;
  for (const [key, id, label] of [["jade", "laterJade", `Event ${data.money}`], ["passes", "laterPasses", `Free ${data.pass[1]}`]]) {
    const x = { label, [key]: s[id] ?? inc.later[key] };
    add("Later versions", x, laterDays / inc.versionDays, share(laterDays, x), { guess: true, own: s[id] !== undefined && s[id] !== inc.later[key] });
  }
  return out;
}

/** Jade and passes earned between `now` and `until`. */
export function income(data, s, now, until, server, modes) {
  const got = { jade: 0, passes: 0 };
  for (const x of earnings(data, s, now, until, server, modes)) { got.jade += x.jade; got.passes += x.passes; }
  return got;
}

/** Whole rolls from what the user has plus what they will earn. */
export function rolls(data, wallet, extra = { jade: 0, passes: 0 }) {
  let jade = extra.jade, n = Math.floor(extra.passes + 1e-9);
  for (const w of data.wallet) {
    const have = wallet[w.id] || 0;
    if (w.jade) jade += have; else n += Math.floor(have / w.per);
  }
  return n + Math.floor(jade / data.jadePerRoll + 1e-9);
}

/** Chance of a 5-star on the pull after `pity` misses. */
export function rate(rule, pity) {
  const pull = pity + 1;
  if (pull >= rule.hard) return 1;
  return Math.min(1, rule.base + Math.max(0, pull - rule.soft + 1) * rule.step);
}

/** alive[n] is the chance of no 5-star in the first n pulls. */
function survival(rule) {
  const alive = [1];
  for (let p = 0; p < rule.hard; p++) alive.push(alive[p] * (1 - rate(rule, p)));
  return alive;
}

function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Plays the plan many times, in order.
 * targets: [{ pool, copies, cap, banner? }]. `cap` is the total rolls the user will have
 *   had by the time that banner closes, counting rolls spent on earlier targets.
 * pools: { id: { rule, share, pity, guaranteed } }. With rule.resets, a guarantee
 *   is lost when the plan moves to a different banner in that pool.
 * Returns { targets: [{ chance, p50, p90, worst }], all }. p50 and p90 are the
 * total rolls that finish the plan up to that target in 50% and 90% of runs.
 * `worst` is the total that always finishes it.
 */
export function simulate(targets, pools, { runs = 20000, seed = 7 } = {}) {
  const next = random(seed);
  const alive = Object.fromEntries(Object.entries(pools).map(([id, p]) => [id, survival(p.rule)]));
  const wins = targets.map(() => 0), totals = targets.map(() => new Uint16Array(runs));
  let all = 0;

  const play = (capped, onDone) => {
    const at = {};
    for (const id in pools) at[id] = { pity: Math.min(pools[id].pity || 0, pools[id].rule.hard - 1), sure: !!pools[id].guaranteed };
    let spent = 0;
    targets.forEach((t, i) => {
      const s = at[t.pool], curve = alive[t.pool];
      if (pools[t.pool].rule.resets && s.banner !== undefined && s.banner !== t.banner) s.sure = false;
      s.banner = t.banner;
      for (let need = t.copies; need > 0;) {
        const goal = next() * curve[s.pity];
        let pull = s.pity + 1;
        while (curve[pull] > goal) pull++;
        const cost = pull - s.pity;
        if (capped && spent + cost > t.cap) {
          const left = Math.max(0, t.cap - spent);
          s.pity += left; spent += left;
          return;
        }
        spent += cost; s.pity = 0;
        if (s.sure || next() < pools[t.pool].share) { need--; s.sure = false; } else s.sure = true;
      }
      onDone(i, spent);
    });
  };

  for (let r = 0; r < runs; r++) {
    let done = 0;
    play(true, (i) => { wins[i]++; done++; });
    if (done === targets.length) all++;
    play(false, (i, spent) => { totals[i][r] = spent; });
  }
  const started = new Set();
  let worst = 0;
  return {
    targets: targets.map((t, i) => {
      const sorted = totals[i].sort(), p = pools[t.pool];
      worst += t.copies * 2 * p.rule.hard;
      if (!started.has(t.pool)) worst -= (p.guaranteed ? p.rule.hard : 0) + (p.pity || 0);
      started.add(t.pool);
      return { worst, chance: wins[i] / runs, p50: sorted[Math.ceil(runs * 0.5) - 1], p90: sorted[Math.ceil(runs * 0.9) - 1] };
    }),
    all: targets.length ? all / runs : 0,
  };
}

/**
 * Rolls left after getting a target, in three cases: half the runs do at least
 * this well, nine in ten do, and all do. `result` is that target from simulate(),
 * `cap` the rolls had by its closing date, and `later` the rolls had by each later
 * date if nothing is spent. Negative at the close means that many short. Then the
 * target is missed and everything was spent, so later dates start again from 0.
 * Returns { close: [3 numbers], later: [[3 numbers], ...] }.
 */
export function leftovers(result, cap, later = []) {
  const close = [result.p50, result.p90, result.worst].map((spent) => cap - spent);
  return { close, later: later.map((n) => close.map((left) => Math.max(0, left) + n - cap)) };
}

const endOf = (x) => x.end ?? Infinity;
/** True when `a` closes before `b` opens, so `a` has to come first in a plan. */
export const mustPrecede = (a, b) => endOf(a) <= b.start;

/** Keeps the user's order, except where the dates make it impossible. */
export function inTimeOrder(list) {
  const out = [];
  for (const x of list) {
    const i = out.findIndex((y) => mustPrecede(x, y));
    if (i < 0) out.push(x); else out.splice(i, 0, x);
  }
  return out;
}
