// HoYoLAB's daily check-in: one page for each game, and which ones are done today.
// No page code here, so tests can run it.
// The planner can't see a HoYoLAB account, so "done" is what the player opened or ticked here.
import { HOUR } from "./endgame.js";

/** Each game's own check-in page. `id` is the planner's id for the game. */
export const CHECKINS = [
  { id: "hsr", name: "Star Rail", url: "https://act.hoyolab.com/bbs/event/signin/hkrpg/index.html?act_id=e202303301540311" },
  { id: "genshin", name: "Genshin", url: "https://act.hoyolab.com/ys/event/signin-sea-v3/index.html?act_id=e202102251931481" },
  { id: "zzz", name: "Zenless", url: "https://act.hoyolab.com/bbs/event/signin/zzz/e202406031448091.html?act_id=e202406031448091" },
];

const DAY = 24 * HOUR;
// The check-in day changes at midnight in UTC+8 for everyone, not at the server's 04:00.
const OFFSET = 8 * HOUR;
/** The check-in day at a moment, YYYY-MM-DD. */
export const checkinDay = (now) => new Date(now + OFFSET).toISOString().slice(0, 10);
/** When the next check-in day starts, in real time. */
export const nextCheckin = (now) => (Math.floor((now + OFFSET) / DAY) + 1) * DAY - OFFSET;

/** `saved` is { gameId: the last day it was done }. */
export const isDone = (saved, id, now) => saved?.[id] === checkinDay(now);
/** `saved` with one game ticked or unticked for today. */
export function mark(saved, id, done, now) {
  const { [id]: _, ...rest } = saved || {};
  return done ? { ...rest, [id]: checkinDay(now) } : rest;
}
