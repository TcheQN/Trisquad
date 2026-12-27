// Reads a pull history from the game's own history page, with the link that the
// game saves on the player's PC when that page is opened. No page code here.
//
// The link carries a temporary key to the player's records. It goes from this
// browser to HoYoverse's own servers below and nowhere else, and it must never
// be stored, logged or shown.
import { clock } from "./history.js";

const FAIL = {
  [-101]: "expired", // authkey timeout
  [-100]: "expired", // authkey error
  [-110]: "busy", // visit too frequently
};
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const GAMES = { hkrpg: "Honkai: Star Rail", hk4e: "Genshin Impact", nap: "Zenless Zone Zero" };
/** Genshin names its server instead of giving the time zone. */
const HOURS = { os_usa: -5, os_euro: 1 };

/**
 * The Windows command that finds the link. `cfg` is a game's `official` part.
 * It reads two files the game leaves on disk and changes nothing.
 */
export function command(cfg) {
  return `& {
  # Find where the game is installed, from its own log
  $log = "$env:USERPROFILE\\AppData\\LocalLow\\${cfg.log}"
  $found = Select-String -Path $log -Pattern '[A-Z]:[^:"]+?[/\\\\]${cfg.folder}' -ErrorAction SilentlyContinue | Select-Object -First 1
  if (-not $found) { Write-Host 'Game not found. Open the game once, then try again.'; return }
  $game = $found.Matches[0].Value

  # Read the newest cache of the game's built-in browser
  $cache = Get-ChildItem "$game/webCaches/*/Cache/Cache_Data/data_2" -ErrorAction SilentlyContinue |
    Sort-Object { $_.Directory.Parent.Parent.Name -as [version] } | Select-Object -Last 1
  if (-not $cache) { Write-Host 'Open the history in the game, then try again.'; return }
  $file = [IO.File]::Open($cache.FullName, 'Open', 'Read', 'ReadWrite')
  $text = (New-Object IO.StreamReader $file).ReadToEnd()
  $file.Close()

  # Copy the history links in it
  $links = [regex]::Matches($text, 'https://[!-~]+?/get(Ld)?GachaLog\\?[!-~]+').Value | Select-Object -Unique
  if (-not $links) { Write-Host 'Open the history in the game, then try again.'; return }
  Set-Clipboard $links
  Write-Host 'Copied. Go back to the planner and paste.'
}`;
}

/** The usable keys in pasted text, newest first. Throws a message fit to show. */
export function readLinks(text, cfg) {
  const keys = new Map();
  let other = "", china = false;
  for (const raw of String(text).match(/https:\/\/[!-~]+/g) || []) {
    let url;
    try { url = new URL(raw); } catch { continue; }
    if (/\.mihoyo\.com$/.test(url.hostname)) { china = true; continue; }
    if (!/\.hoyoverse\.com$/.test(url.hostname)) continue;
    // A bare + in the key would otherwise turn into a space.
    const key = url.searchParams.get("authkey")?.replace(/ /g, "+");
    if (!key) continue;
    const biz = (url.searchParams.get("game_biz") || "").split("_")[0];
    if (biz && biz !== cfg.biz.split("_")[0]) { other = GAMES[biz] || "another game"; continue; }
    keys.delete(key);
    keys.set(key, { authkey: key, authkey_ver: url.searchParams.get("authkey_ver") || "1", sign_type: url.searchParams.get("sign_type") || "2",
      renamed: /\/gacha_record\//.test(url.pathname) });
  }
  if (keys.size) return [...keys.values()].reverse().slice(0, 8);
  throw new Error(other ? `This link is for ${other}. Pick that game at the top first.`
    : china ? "This link is from the mainland China version, which the planner can't read."
    : "There's no history link in that text. Run the command again, then paste here.");
}

/**
 * Reads the whole history the game still shows.
 * `progress(pool, count)` is called as pages arrive. `io` is replaced in tests.
 */
export async function fetchOfficial(text, cfg, progress = () => {}, io = {}) {
  const { get = fetch, pause = wait } = io, { official, shared } = cfg;
  const keys = readLinks(text, official);

  async function page(key, type, end) {
    const { authkey, authkey_ver, sign_type, renamed } = key;
    const url = `${official.url(type, renamed)}?${new URLSearchParams({ authkey, authkey_ver, sign_type, lang: "en", ...(official.sendBiz ? { game_biz: official.biz } : {}), size: "20", [official.param || "gacha_type"]: type, end_id: end })}`;
    for (let tries = 0; ; tries++) {
      let json = null;
      try { json = await (await get(url, { credentials: "omit", referrerPolicy: "no-referrer", cache: "no-store" })).json(); } catch { /* tried again below */ }
      if (json?.retcode === 0 && Array.isArray(json.data?.list)) return json.data;
      const fail = json ? FAIL[json.retcode] || "refused" : "offline";
      if (fail === "expired" || fail === "refused" || tries === 4) throw Object.assign(new Error(fail), { fail });
      await pause(1000 * (tries + 1));
    }
  }

  const say = {
    expired: "That link has expired. Open the history in the game, run the command again, then paste the new link.",
    busy: "HoYoverse's server asked to slow down. Wait a minute, then try again.",
    refused: "HoYoverse's server didn't accept the request. Try again later.",
    offline: "Could not reach HoYoverse's server. Check your connection and try again.",
  };
  try {
    let key = null, first = null;
    for (const k of keys) {
      try { first = await page(k, official.types[0], "0"); key = k; break; } catch (err) { if (!["expired", "refused"].includes(err.fail) || k === keys[keys.length - 1]) throw err; }
    }
    const pools = {};
    let uid = "", unknown = 0;
    for (const type of official.types) {
      const list = [], to = shared.pools[type];
      let data = type === official.types[0] ? first : await page(key, type, "0");
      while (data.list.length) {
        const hours = Number(data.region_time_zone ?? HOURS[data.region] ?? 8);
        for (const p of data.list) {
          const name = String(p.name || shared.nameOf?.(String(p.item_id)) || `Item ${p.item_id}`), id = String(p.item_id || official.idOf?.(name) || "");
          const stars = Number(p.rank_type) || shared.stars(id, name);
          if (!stars) unknown++;
          uid ||= String(p.uid || "");
          list.push({ id, name, five: stars === (shared.top || 5), time: clock(p.time, hours) });
        }
        progress(to, list.length);
        await pause(250);
        data = await page(key, type, String(data.list[data.list.length - 1].id));
      }
      if (list.length) pools[to] = list.reverse();
    }
    return { source: "the game", profiles: [{ name: uid && `UID ${uid}`, uid, pools, unknown }] };
  } catch (err) {
    // Never pass on an error that could hold the address, which holds the key.
    throw new Error(say[err.fail] || "The planner couldn't read what HoYoverse's server sent.");
  }
}
