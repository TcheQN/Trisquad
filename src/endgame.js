// Cycle dates, "done" marks and alerts. No page code here, so tests can run it.
// Cycles switch at 04:00 server time, and a window's `end` is its last full day.

export const SERVERS = {
  america: { label: "America", offset: -5 },
  europe: { label: "Europe", offset: 1 },
  asia: { label: "Asia", offset: 8 },
  tw: { label: "TW, HK, MO", offset: 8 },
};
const RESET_HOUR = 4;
export const HOUR = 3600000;
const DAY = 24 * HOUR;
const ALERT_DAYS = 3;

/** The server a Star Rail UID belongs to, from its first digit. */
export function serverOfUid(uid) {
  const s = String(uid || "").trim();
  if (!/^\d{9,10}$/.test(s)) return null;
  return { 6: "america", 7: "europe", 8: "asia", 9: "tw" }[s.length === 10 ? s[1] : s[0]] || null;
}
/** A first guess before the user picks a server. `hours` is the browser's UTC offset. */
export const guessServer = (hours) => (hours <= -2 ? "america" : hours <= 4 ? "europe" : "asia");

const offsetOf = (server) => (SERVERS[server] || SERVERS.america).offset;
export const serverClock = (server, now) => now + offsetOf(server) * HOUR;
/** The server's current day, which starts at 04:00. */
export const gameDay = (server, now) => new Date(serverClock(server, now) - RESET_HOUR * HOUR).toISOString().slice(0, 10);

const resetAt = (date, server) => Date.parse(`${date}T00:00:00Z`) + (RESET_HOUR - offsetOf(server)) * HOUR;
/** When a cycle begins and ends, in real time. `end` is null when unknown. */
export const cycleTimes = (window, server) => ({
  start: window.start ? resetAt(window.start, server) : null,
  end: window.end ? resetAt(window.end, server) + DAY : null,
});

export const doneKey = (gameId, mode) => `${gameId}:${mode.id}:${mode.cycle}`;

/**
 * Where a mode stands: { phase, end, left, done, progress, alert }.
 * `record` is { done, by, stars, max, extra } or undefined.
 * `alert` is "urgent" within three days of the end, "open" when live and not
 * done, or null.
 */
export function cycleStatus(mode, record, server, now) {
  const { start, end } = cycleTimes(mode.window, server);
  const phase = start && now < start ? "soon" : end && now >= end ? "ended" : "live";
  const done = !!record?.done;
  const left = end ? end - now : null;
  const alert = phase !== "live" || done ? null : left !== null && left <= ALERT_DAYS * DAY ? "urgent" : "open";
  return { phase, start, end, left, done, alert };
}

export function timeLeft(ms) {
  const hours = Math.floor(ms / HOUR);
  if (hours < 1) return "less than an hour";
  if (hours < 48) return `${hours} hour${hours === 1 ? "" : "s"}`;
  return `${Math.floor(hours / 24)} days`;
}
