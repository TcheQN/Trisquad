// Current events from the player's HoYoLAB battle records, in place of the estimates.
import { moment } from "./math.js";

const DAY = 86400000, iso = (ms) => `${new Date(ms).toISOString().slice(0, 16)}Z`;

/**
 * A game's data with imported events. `events` is what the squad planner saved: { at, list: [{ id, name, total, got, start, end }] }
 * with times in milliseconds. Each event with something left becomes a one-time reward, counted unless
 * the player unticks it, and entries marked `event` in the game's file go. Events read
 * before this version began change nothing.
 */
export function withEvents(d, events, server, page) {
  const inc = d.income, from = moment(inc.versionEnd, server) - inc.versionDays * DAY;
  if (!events || !(events.at >= from)) return d;
  const open = events.list.filter((e) => e.total > e.got), fresh = open.map((e) => ({ id: `event-${e.id}`, label: e.name, src: "events", jade: e.total - e.got, on: true, live: true, note: `${e.got} of ${e.total} collected.`,
    ...(e.start > events.at ? { from: iso(e.start) } : {}), ...(e.end ? { until: iso(e.end) } : {}) }));
  return { ...d, events: { at: events.at, done: events.list.length - open.length, open: open.length }, sources: { ...d.sources, events: ["your HoYoLAB battle records", page] },
    income: { ...inc, oneOff: [...fresh, ...inc.oneOff.filter((o) => !o.event)] } };
}
