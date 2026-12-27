// Runs the guide apart from the player's own data. app.js imports this first.
//
// The guide is the real planner opened with ?guide=squad or ?guide=gacha. Before
// anything reads localStorage, this file puts a temporary one in its place that
// holds a made-up player. So nothing in the guide can read, change or save the
// player's data, and closing the tab in the middle leaves nothing behind.
import { sampleStore } from "./guide-sample.js";

const SEEN = "planner-guide-seen:v1";
const GAMES = ["hsr", "genshin", "zzz"];

/** A Storage that lives only as long as the page. Tests use it. */
export function temporaryStorage(start = {}) {
  const data = new Map(Object.entries(start).map(([k, v]) => [k, JSON.stringify(v)]));
  return {
    getItem: (k) => data.get(String(k)) ?? null,
    setItem: (k, v) => { data.set(String(k), String(v)); },
    removeItem: (k) => { data.delete(String(k)); },
    clear: () => data.clear(),
    key: (i) => [...data.keys()][i] ?? null,
    get length() { return data.size; },
  };
}

/** Which guide an address asks for: { page, gameId }, or null. */
export function guideIn(search) {
  const q = new URLSearchParams(search), page = q.get("guide"), game = q.get("game");
  if (page === "squad") return { page, gameId: "hsr" };
  return page === "gacha" ? { page, gameId: GAMES.includes(game) ? game : "hsr" } : null;
}

function begin() {
  const asked = typeof location === "undefined" ? null : guideIn(location.search);
  if (!asked) return null;
  const box = temporaryStorage(sampleStore(asked.page, asked.gameId));
  try { Object.defineProperty(window, "localStorage", { value: box, configurable: true }); } catch { /* checked below */ }
  if (window.localStorage === box) return asked;
  // Without separate storage the sample could mix with real data, so show the planner as usual.
  history.replaceState(null, "", location.pathname);
  return null;
}
/** The guide this page is showing, or null in the normal planner. */
export const GUIDE = begin();

export const guideSeen = () => { try { return !!localStorage.getItem(SEEN); } catch { return true; } };
export const markGuideSeen = () => { try { localStorage.setItem(SEEN, "1"); } catch { /* storage unavailable */ } };
/** Opens the guide for a page. The page reloads, so an open planner loses nothing. */
export function startGuide(page, gameId) {
  if (!GUIDE) markGuideSeen();
  const url = `${location.pathname}?guide=${page}${page === "gacha" ? `&game=${gameId}` : ""}`;
  if (GUIDE) location.replace(url); else location.assign(url);
}
export const leaveGuide = () => location.replace(location.pathname);
