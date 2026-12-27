// The in-game name and profile picture behind each saved UID, from the player's
// public profile on Enka.Network. Kept only in this browser. The planner has no
// accounts: this shows whose UID is saved, and nothing is proven by it.
import { getUid } from "./uids.js";

const KEY = "squad-planner-profiles:v1", FRESH = 7 * 86400000, RETRY = 3600000;
const DOCS = "https://raw.githubusercontent.com/EnkaNetwork/API-docs/master/store/", STAR = "https://raw.githubusercontent.com/Mar-7th/StarRailRes/master/";
const enka = (path) => (/^\/ui\/[\w/.-]+\.png$/.test(path || "") ? `https://enka.network${path}` : null);
/** How each game's answer names the player, and where its picture numbers are listed. */
const GAMES = {
  hsr: { who: (d) => [d.detailInfo?.nickname, d.detailInfo?.level, d.detailInfo?.headIcon], list: `${STAR}index_new/en/avatars.json`, icon: (x) => (/^icon\/avatar\/[\w.-]+\.png$/.test(x?.icon || "") ? STAR + x.icon : null) },
  zzz: { who: (d) => { const p = d.PlayerInfo?.SocialDetail?.ProfileDetail; return [p?.Nickname, p?.Level, p?.ProfileId]; }, list: `${DOCS}zzz/pfps.json`, icon: (x) => enka(x?.Icon) },
  genshin: { who: (d) => [d.playerInfo?.nickname, d.playerInfo?.level, d.playerInfo?.profilePicture?.id], list: `${DOCS}gi/pfps.json`, icon: (x) => enka(x?.IconPath) },
};

const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
function keep(gameId, value) {
  const all = read();
  if (value) all[gameId] = value; else delete all[gameId];
  try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* storage unavailable */ }
}

/** The saved profile of the game's current UID: { uid, name, level, icon, at }, or null. `name` is "" when it wasn't found. */
export function profileOf(gameId) {
  const p = read()[gameId];
  return p && p.uid === getUid(gameId) ? p : null;
}

async function json(url) {
  const res = await fetch(url, url.startsWith("/") ? {} : { credentials: "omit", referrerPolicy: "no-referrer" });
  if (!res.ok) throw new Error(String(res.status));
  return res.json();
}
/** Reads one profile. Throws when Enka has none for this UID. */
export async function fetchProfile(gameId, uid) {
  const g = GAMES[gameId], [name, level, picture] = g.who(await json(`/api/${gameId}/uid/${uid}`));
  if (!name) throw new Error("no profile");
  // A profile without its picture is still worth showing.
  const icon = picture ? await json(g.list).then((list) => g.icon(list[picture]), () => null) : null;
  return { name: String(name).slice(0, 40), level: Number(level) || null, icon };
}

/** Reads the saved UID's profile now, and keeps it. Throws when there is none. */
export async function lookUp(gameId) {
  const uid = getUid(gameId), p = { ...(await fetchProfile(gameId, uid)), uid, at: Date.now() };
  if (getUid(gameId) === uid) keep(gameId, p);
  return p;
}

const asking = new Map();
/** Looks up a game's profile when it is missing or a week old, or always with `force`. True when something changed. */
export function refreshProfile(gameId, force = false) {
  const uid = getUid(gameId), had = profileOf(gameId);
  if (!uid) { const old = !!read()[gameId]; if (old) keep(gameId, null); return Promise.resolve(old); }
  if (!force && had && Date.now() - had.at < (had.name ? FRESH : RETRY)) return Promise.resolve(false);
  const key = `${gameId}:${uid}`;
  if (!asking.has(key)) asking.set(key, (async () => {
    let p;
    try { p = await fetchProfile(gameId, uid); } catch { p = had?.name ? { ...had } : { name: "", level: null, icon: null }; }
    if (getUid(gameId) !== uid) return false;
    keep(gameId, { ...p, uid, at: Date.now() });
    return true;
  })().finally(() => asking.delete(key)));
  return asking.get(key);
}
/** Looks up every game that needs it, and calls `changed` after each one that did. */
export const refreshProfiles = (changed) => Promise.all(Object.keys(GAMES).map((id) => refreshProfile(id).then((did) => { if (did) changed(id); })));
