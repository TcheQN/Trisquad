// Runs on the HoYoLAB battle records page, started by the user from a bookmark.
// Each game has its own page, and it reads whichever one is open.
// Its box links to each page to visit. Pressed on any other site, it only offers those links.
// It watches the answers the page itself loads and keeps endgame results and
// characters with their gear. It hands them only to the planner page that made the
// bookmark, when the user presses the button, or to the clipboard. It never reads
// cookies, tokens or request headers.
//
// This function is turned into text, so it must not use anything outside itself.

import { BOOKMARK, SITES } from "./hoyolab-pages.js";

export function capture(planner, sites, version) {
  if (window.__trisquadImport) { window.__trisquadImport.show(); return; }
  // A box left by the first bookmark, from before it had a number.
  for (const el of [...document.body.children]) if (Number(el.style?.zIndex) > 2e9 && el.firstChild?.textContent === "Squad Planner") el.remove();
  const site = sites.find((s) => location.origin === new URL(s.records).origin && location.pathname === new URL(s.records).pathname), right = !!site;
  const { pages, first } = site || { pages: [] }, genshin = site?.id === "genshin", zenless = site?.id === "zzz";
  const out = { kind: "squad-planner-hoyolab", game: site?.id, bookmark: version, server: null, records: {}, avatars: [] };
  const pick = (o, keys) => Object.fromEntries(keys.filter((k) => o?.[k] !== undefined).map((k) => [k, o[k]]));
  const group = (g) => pick(g, ["begin_time", "end_time"]);

  const relic = (r) => ({
    ...pick(r, ["id", "name", "level", "rarity", "icon"]), main_property: pick(r.main_property, ["property_type", "value"]),
    properties: (r.properties || []).map((p) => pick(p, ["property_type", "value", "times"])),
  });
  const trace = (s) => pick(s, ["point_id", "level", "is_activated", "is_rank_work"]);
  const team = (n) => ({ avatars: (n?.avatars || []).map((a) => pick(a, ["id"])) });
  const floor = (f) => Object.fromEntries(Object.entries(f || {}).filter(([k]) => /^node_\d$/.test(k)).map(([k, n]) => [k, team(n)]));

  /** Whether HoYoLAB refused one character's page, and its code. */
  let refused = false, code = 0;

  /* Genshin. Its answers repeat the UID, so only named parts are kept. */
  const prop = (p) => (p ? pick(p, ["property_type", "value", "times"]) : null), final = (list) => (list || []).map((p) => pick(p, ["property_type", "final"]));
  const weapon = (w) => (w ? pick(w, ["id", "name", "level", "rarity", "affix_level"]) : null);
  const hero = (a) => pick(a || {}, ["id", "element", "level", "actived_constellation_num"]);
  const dates = (s) => ({ ...pick(s, ["start_time", "end_time"]), ...Object.fromEntries(["start_date_time", "end_date_time"].filter((k) => s?.[k]).map((k) => [k, pick(s[k], ["year", "month", "day", "hour", "minute"])])) });
  /** The picture the site shows for each character. It stays here and isn't sent. */
  const faces = new Map();
  const GENSHIN = {
    "character/list": (d) => { out.avatars = (d.list || []).map((a) => ({ ...hero(a), weapon: weapon(a.weapon) })); for (const a of d.list || []) faces.set(a.id, a.side_icon); },
    "character/detail": (d) => {
      const now = (d.list || []).map((a) => ({
        ...hero(a.base || a), weapon: weapon(a.weapon || a.base?.weapon),
        relics: (a.relics || []).map((x) => ({ ...pick(x, ["id", "name", "pos", "rarity", "level"]), set: pick(x.set, ["id", "name"]), main_property: prop(x.main_property), sub_property_list: (x.sub_property_list || []).map(prop) })),
        skills: (a.skills || []).map((x) => pick(x, ["skill_id", "level"])),
        properties: final([...(a.selected_properties || []), ...(a.base_properties || []), ...(a.extra_properties || []), ...(a.element_properties || [])]),
      })), ids = new Set(now.map((a) => a.id));
      // The page may ask for a few characters at a time.
      out.details = [...(out.details || []).filter((a) => !ids.has(a.id)), ...now];
    },
    spiralAbyss: (d, query) => {
      // 2 is the previous cycle.
      if (query.get("schedule_type") === "2") return;
      out.records.spiral_abyss = { ...pick(d, ["start_time", "end_time", "total_star"]), floors: (d.floors || []).map((f) => ({ ...pick(f, ["index", "star"]),
        levels: Number(f.index) === 12 ? (f.levels || []).map((l) => ({ ...pick(l, ["index", "star"]), battles: (l.battles || []).map((b) => ({ index: b.index, avatars: (b.avatars || []).map((a) => pick(a, ["id"])) })) })) : [] })) };
    },
    role_combat: (d) => { out.records.role_combat = (d.data || []).map((x) => ({ has_data: x.has_data, schedule: dates(x.schedule), stat: pick(x.stat, ["difficulty_id", "max_round_id", "tarot_finished_cnt"]) })); },
    hard_challenge: (d) => {
      out.records.hard_challenge = (d.data || []).map((x) => ({ schedule: dates(x.schedule), single: { best: pick(x.single?.best, ["difficulty", "second"]),
        challenge: (x.single?.challenge || []).map((c) => ({ teams: (c.teams || []).map((a) => pick(a, ["avatar_id"])) })) } }));
    },
  };
  function takeGenshin(url, body) {
    const m = /\/genshin\/api\/(character\/list|character\/detail|spiralAbyss|role_combat|hard_challenge)(?:\?|$)/.exec(url);
    if (!m) return;
    let x = null;
    try { x = typeof body === "string" ? JSON.parse(body) : body; } catch { /* not an answer */ }
    const d = x?.data;
    if (!d) { if (m[1] === "character/detail" && (!x || Number(x.retcode))) { refused = true; code = Number(x?.retcode) || 0; } return; }
    const query = new URL(url, location.href).searchParams;
    out.server = query.get("server") || out.server;
    GENSHIN[m[1]](d, query);
    draw();
  }

  /* Zenless. The list has levels and Mindscapes, and each agent's own page has their gear. */
  let whose = "", lists = 0;
  const owner = (query) => (query.get("role_id") ? `?role_id=${encodeURIComponent(query.get("role_id"))}&server=${encodeURIComponent(query.get("server") || "")}` : "");
  /** The same from the page's address, or from what the page loaded before the bookmark was pressed. */
  function account() {
    const seen = [location.hash, ...(window.performance?.getEntriesByType?.("resource") || []).map((x) => x.name).filter((x) => /\/zzz\//.test(x))];
    for (const x of seen) if (!whose && x.includes("?")) whose = owner(new URLSearchParams(x.slice(x.indexOf("?") + 1)));
    return whose;
  }
  const value = (p) => pick(p || {}, ["property_id", "base", "level"]);
  // The answers also hold the player's name, so only named parts are kept.
  const when = (t) => (t && typeof t === "object" ? pick(t, ["year", "month", "day", "hour", "minute"]) : t);
  const squad = (x) => ({ ...pick(x, ["star", "score", "rating"]), avatars: (x?.avatar_list || []).map((a) => pick(a, ["id"])) });
  const boss = (x) => ({ ...squad(x), boss: x?.boss?.[0]?.name });
  const ZENLESS = {
    hadal_info_v2: (d) => {
      // The mode's earlier form has other frontiers and no points, so it counts as nothing to read.
      const v = (d.hadal_ver === "v2" && d.hadal_info_v2) || {};
      out.records.shiyu = { start: when(v.hadal_begin_time), end: when(v.hadal_end_time), ...pick(v, ["begin_time", "end_time", "pass_fifth_floor"]), brief: pick(v.brief, ["score", "max_score", "rating"]),
        fourth: pick(v.fourth_layer_detail, ["rating"]), rooms: (v.fitfh_layer_detail?.layer_challenge_info_list || []).map(squad) };
    },
    mem_detail_v2: (d) => { out.records.assault = { start: when(d.start_time), end: when(d.end_time), ...pick(d, ["has_data", "total_star", "total_score"]), list: (d.list || []).map(boss), hard: (d.hard_list || []).map(boss) }; },
    // Only these pay Polychrome that the page counts. The site calls it monochrome.
    activity_calendar: (d) => { out.records.events = (d.activity_list || []).map((e) => pick(e, ["activity_id", "name", "state", "monochrome_cnt", "monochrome_got_cnt", "start_ts", "end_ts"])); },
  };
  function takeZenless(url, body) {
    const mode = /\/zzz\/(?:hadal_)?(hadal_info_v2|mem_detail_v2|activity_calendar)(?:\?|$)/.exec(url);
    if (mode) {
      const query = new URL(url, location.href).searchParams;
      // 2 is the previous cycle.
      if (query.get("schedule_type") === "2") return;
      let d;
      try { d = (typeof body === "string" ? JSON.parse(body) : body)?.data; } catch { return; }
      if (!d) return;
      out.server = query.get("server") || query.get("region") || out.server;
      ZENLESS[mode[1]](d);
      draw();
      return;
    }
    const m = /\/zzz\/avatar\/(basic|info)(?:\?|$)/.exec(url);
    if (!m) return;
    let x = null;
    try { x = typeof body === "string" ? JSON.parse(body) : body; } catch { /* not an answer */ }
    const d = x?.data;
    // An error code is a refusal, and so is something that isn't an answer. Only an empty answer isn't.
    if (!d?.avatar_list) { if (!x || Number(x.retcode)) { refused = true; code = Number(x?.retcode) || 0; } return; }
    const query = new URL(url, location.href).searchParams;
    out.server = query.get("server") || out.server;
    // The site's own links to these pages say whose they are. That stays here and isn't sent.
    whose = owner(query) || whose;
    const add = (key, now) => { const ids = new Set(now.map((a) => a.id)); out[key] = [...(out[key] || []).filter((a) => !ids.has(a.id)), ...now]; };
    if (m[1] === "basic") lists++, out.avatars = d.avatar_list.map((a) => pick(a, ["id", "level", "rank"]));
    else add("details", d.avatar_list.map((a) => ({
      ...pick(a, ["id", "level", "rank"]), weapon: a.weapon ? pick(a.weapon, ["id", "name", "level", "star", "rarity"]) : null,
      equip: (a.equip || []).map((e) => ({ ...pick(e, ["id", "level", "rarity", "equipment_type"]), equip_suit: pick(e.equip_suit, ["suit_id"]), main_properties: (e.main_properties || []).map(value), properties: (e.properties || []).map(value) })),
      skills: (a.skills || []).map((s) => pick(s, ["skill_type", "level"])),
    })));
    draw();
  }

  function take(url, body) {
    if (genshin) { takeGenshin(url, body); return; }
    if (zenless) { takeZenless(url, body); return; }
    const m = /\/hkrpg\/[\w/]*?\b(challenge_story|challenge_boss|challenge_peak|challenge|avatar\/info)(?:\?|$)/.exec(url);
    if (!m) return;
    const query = new URL(url, location.href).searchParams;
    // 2 is the previous cycle.
    if (query.get("schedule_type") === "2") return;
    let d;
    try { d = (typeof body === "string" ? JSON.parse(body) : body)?.data; } catch { return; }
    if (!d) return;
    out.server = query.get("server") || out.server;
    if (m[1] === "avatar/info") {
      out.avatars = (d.avatar_list || []).map((a) => ({
        ...pick(a, ["id", "name", "element", "base_type", "level", "rank", "rarity", "icon"]),
        equip: a.equip ? pick(a.equip, ["id", "name", "level", "rank", "icon"]) : null,
        relics: (a.relics || []).map(relic), ornaments: (a.ornaments || []).map(relic),
        properties: (a.properties || []).map((p) => pick(p, ["property_type", "final"])),
        skills: [...(a.skills || []), ...(a.servant_detail?.servant_skills || [])].map(trace),
      }));
    } else if (m[1] === "challenge_peak") {
      out.records.challenge_peak = { challenge_peak_records: (d.challenge_peak_records || []).map((r) => ({ group: group(r.group), ...pick(r, ["mob_stars", "boss_stars"]),
        mob_records: (r.mob_records || []).map(team), boss_record: team(r.boss_record) })) };
    } else {
      out.records[m[1]] = { ...pick(d, ["star_num", "extra_star_num", "has_data"]), groups: (d.groups || []).map(group), all_floor_detail: (d.all_floor_detail || []).slice(0, 1).map(floor) };
    }
    draw();
  }

  /** Any request of the page names the account. */
  const note = (url) => { if (zenless && !whose && /\/zzz\//.test(url)) whose = owner(new URL(url, location.href).searchParams); };
  /** How many answers this box waits for are on their way. */
  let loading = 0;
  const wanted = (url) => /\/zzz\/(avatar\/(basic|info)|hadal_info_v2|hadal_mem_detail_v2|activity_calendar)|\/genshin\/api\/(character\/|spiralAbyss|role_combat|hard_challenge)|\/hkrpg\/[\w/]*?(challenge|avatar\/info)/.test(url);
  const started = () => { loading++; draw(); }, ended = () => { loading--; draw(); };
  const realFetch = window.fetch;
  if (right) window.fetch = async function (...args) {
    const mine = wanted(String(args[0]?.url || args[0]));
    note(String(args[0]?.url || args[0]));
    if (mine) started();
    let res;
    try { res = await realFetch.apply(this, args); } finally { if (mine) ended(); }
    try { const url = String(args[0]?.url || args[0]); res.clone().text().then((t) => take(url, t), () => {}); } catch { /* the page goes on */ }
    return res;
  };
  const realOpen = XMLHttpRequest.prototype.open;
  if (right) XMLHttpRequest.prototype.open = function (method, url, ...rest) {
    note(String(url));
    if (wanted(String(url))) { this.addEventListener("loadstart", started); this.addEventListener("loadend", ended); }
    this.addEventListener("load", () => {
      try { take(String(url), this.responseType === "" || this.responseType === "text" ? this.responseText : this.response); } catch { /* the page goes on */ }
    });
    return realOpen.call(this, method, url, ...rest);
  };

  const box = document.createElement("div");
  box.style.cssText = "position:fixed;right:12px;bottom:12px;z-index:2147483647;box-sizing:border-box;width:290px;max-width:calc(100vw - 24px);text-align:left;padding:14px;border-radius:12px;background:#171b30;color:#e8eaf7;font:14px/1.45 system-ui,sans-serif;box-shadow:0 6px 24px #0009";
  const status = document.createElement("div"), host = new URL(planner).host, next = document.createElement("button"), read = document.createElement("button"), head = document.createElement("b"), help = document.createElement("div"), list = document.createElement("div"), copy = document.createElement("button"), close = document.createElement("button"), send = document.createElement("button");
  head.textContent = "Trisquad: import from HoYoLAB";
  help.style.margin = "4px 0 8px";
  for (const b of [next, read, send, copy, close]) b.style.cssText = "margin:10px 8px 0 0;padding:6px 12px;border:0;border-radius:8px;cursor:pointer;font:inherit;background:#8f95ff;color:#0e1121";
  for (const b of [copy, close]) { b.style.background = "#2a3054"; b.style.color = "#e8eaf7"; }
  close.textContent = "Hide"; status.style.marginTop = "8px"; status.setAttribute("role", "status");
  close.onclick = () => { box.style.display = "none"; };
  let tab = null, timer = 0;
  /** Puts the data on the clipboard. False when the browser refused. */
  async function toClipboard() {
    const text = JSON.stringify(out);
    try { await navigator.clipboard.writeText(text); return true; }
    catch {
      const area = document.createElement("textarea");
      area.value = text; box.append(area); area.select();
      const ok = document.execCommand("copy"); area.remove(); return ok;
    }
  }
  send.onclick = () => {
    // Copied as well, so Paste in the planner works when a browser keeps the two tabs apart.
    const copied = toClipboard(), late = (why) => copied.then((ok) => { status.textContent = `${why} ${ok ? `Your data is copied too: open ${host} and press Paste in its HoYoLAB window.` : "Press Copy instead, then Paste in the planner."}`; });
    // A new address each time, so a planner tab from an earlier press loads again.
    tab = window.open(`${planner}?from=hoyolab-${Date.now()}#hoyolab-import`, "squad-planner-import");
    clearTimeout(timer);
    if (!tab) { late("The browser blocked the new tab."); return; }
    status.textContent = "Opening the planner…";
    timer = setTimeout(() => late("It didn't arrive by itself."), 10000);
  };
  // The planner says when it is ready. Only that window, on that address, gets the data.
  addEventListener("message", (e) => {
    if (!tab || e.source !== tab || e.origin !== new URL(planner).origin || e.data !== "squad-planner-ready") return;
    clearTimeout(timer);
    tab.postMessage({ kind: "squad-planner-data", text: JSON.stringify(out) }, e.origin);
    status.textContent = "Sent. Confirm it in the planner's tab.";
  });
  copy.onclick = async () => { status.textContent = await toClipboard() ? `Copied. Open ${host} and press Paste in its HoYoLAB window.` : "The browser refused to copy."; };
  const track = document.createElement("div"), bar = document.createElement("div");
  track.style.cssText = "display:none;height:6px;margin-top:10px;border-radius:3px;background:#2a3054;overflow:hidden";
  bar.style.cssText = "height:100%;width:0;background:#8f95ff;transition:width .4s";
  track.append(bar);
  box.append(head, help, list, track, next, read, send, copy, close, status);

  const has = (p) => (p.key === "avatars" ? out.avatars.length : out.records[p.key]);
  const here = () => right && pages.find((p) => location.hash.split("?")[0] === p.hash);
  let slow = 0, stuck = false;
  /** Characters whose gear isn't here yet. */
  const bare = () => { const got = new Set((out.details || []).map((a) => a.id)); return zenless || genshin ? out.avatars.filter((a) => !got.has(a.id)) : []; };
  /**
   * The ones to read, which Genshin takes in two parts to ask HoYoLAB for less: characters from
   * level 40 first, the highest first, and the others only when the player wants them too.
   */
  const RAISED = 40;
  let others = false;
  const wants = (a) => !genshin || others || Number(a.level) >= RAISED;
  const due = () => (genshin ? bare().filter(wants).sort((a, b) => b.level - a.level) : bare());
  /** Presses one character's picture on Genshin's first page, which asks for that character and nothing else. False when the page or the picture isn't there. */
  async function press(a, page, wait, until, got) {
    const picture = () => faces.get(a.id) && [...document.querySelectorAll(".tabs-wrapper > div")].find((x) => x.querySelector("img")?.getAttribute("src") === faces.get(a.id));
    if (location.hash.split("?")[0] !== page.each || !picture()) {
      if (location.hash.split("?")[0] !== page.each) location.hash = page.each;
      await until(picture);
      // The page opens on its first character, so that one's answer comes by itself.
      await wait(1500); await until(() => !loading);
      if (got()) return true;
    }
    if (!walking || refused) return true;
    if (!picture()) return false;
    picture().click();
    await wait(500);
    if (loading || got()) await until(got);
    return true;
  }
  /**
   * Reads everyone's gear, one after another. For Zenless it opens one agent's page, then presses the others' pictures in the row at its top, as a
   * reader would. Each press makes the site ask for that agent and nothing else. Changing the
   * address instead makes it check the account and load the whole list again every time.
   * Pressed again, it stops. If HoYoLAB refuses, it stops and asks for nothing more.
   */
  let walking = false, blocked = false, opened = "";
  const tried = new Set();
  async function walk() {
    if (walking) { walking = false; return; }
    const wait = (ms) => new Promise((done) => setTimeout(done, ms)), page = pages.find((p) => p.each);
    // An answer that is on its way gets longer.
    const until = async (ok) => { for (let i = 0; (i < 80 || (loading && i < 160)) && walking && !refused && !ok(); i++) await wait(250); return ok(); };
    // One picture for each agent, in the order of the site's last list.
    const row = () => { const all = [...document.querySelectorAll(".role-swiper .role-swiper-item")]; return location.hash === opened && all.length === out.avatars.length ? all : null; };
    let missed = 0;
    walking = true; blocked = refused = false; code = 0;
    if (due().every((a) => tried.has(a.id))) tried.clear();
    for (let a; walking && (a = due().find((x) => !tried.has(x.id)));) {
      tried.add(a.id); draw();
      const got = () => !bare().some((x) => x.id === a.id), pictures = zenless && row();
      if (genshin) { if (!await press(a, page, wait, until, got)) { blocked = walking; break; } }
      else if (pictures) {
        pictures[out.avatars.findIndex((x) => x.id === a.id)].click();
        // The site keeps what it loaded before and asks for nothing then, so a new page is next.
        await wait(500);
        if (loading || got()) await until(got);
        if (!got()) opened = "";
      } else {
        // From one agent's address to another's the site loads nothing, so the list comes in between.
        // It checks the account before it moves, and a new address before then would cancel the move.
        const before = lists;
        if (location.hash.split("?")[0] !== page.hash) { location.hash = page.hash + account(); await until(() => lists > before); await wait(500); }
        if (walking && !refused && (lists > before || location.hash.split("?")[0] === page.hash)) { location.hash = opened = page.each.replace("{id}", a.id) + account(); await until(() => got() && (row() || !loading)); }
        if (!got() && !row()) { blocked = walking; break; }
      }
      missed = got() ? 0 : missed + 1;
      if (refused || missed >= 3) { blocked = true; break; }
      await wait(1500);
    }
    if (refused) blocked = true;
    walking = false; draw();
  }
  /** The page being opened: { p, since, long }. */
  let going = null;
  const LONG = 8000;
  /** Opens a page inside the site, which keeps this box. The site loads a page's data only on arrival. */
  function go(p) {
    clearTimeout(slow); walking = false;
    stuck = false; going = { p, since: Date.now(), long: 2 * LONG };
    const mine = () => going?.p === p;
    const open = () => {
      const to = p.hash + (zenless ? account() : "");
      // The first page loads again only after another one was open.
      const home = p.hash === first;
      if (location.hash.split("?")[0] === p.hash) { location.hash = home ? pages[0].hash + account() : first; setTimeout(() => { if (mine()) location.hash = to; }, home ? 3000 : 700); }
      else location.hash = to;
      slow = setTimeout(() => late(0), LONG);
    };
    // A slow answer that is on its way is worth waiting for.
    const late = (waited) => { if (has(p)) return; if (loading && waited < 5) { slow = setTimeout(() => late(waited + 1), LONG / 2); return; } stuck = true; going = null; draw(); };
    // The list needs the account in its address. The game's first page asks for it, so that says it.
    const ask = (n) => { if (account() || n > 16) open(); else slow = setTimeout(() => ask(n + 1), 500); };
    if (zenless && !account()) { location.hash = p.hash; setTimeout(() => { if (mine() && !whose) location.hash = first; }, 700); ask(0); } else open();
    draw(); tick();
  }
  let ticking = false;
  /** Shows that something is going on, for as long as it does. */
  function tick() {
    if (ticking) return;
    ticking = true;
    const step = () => { progress(); if (going || walking || loading) setTimeout(step, 500); else ticking = false; };
    step();
  }
  function progress() {
    const all = out.avatars.filter(wants).length, done = all - due().length, since = going ? Math.round((Date.now() - going.since) / 1000) : 0;
    const part = walking ? done / all : going ? Math.min(0.95, (Date.now() - going.since) / going.long) : loading ? 0.5 : 0;
    track.style.display = part || walking ? "" : "none"; bar.style.width = `${Math.max(4, part * 100)}%`;
    if (walking) status.textContent = `Reading ${genshin ? "character" : "agent"} ${Math.min(done + 1, all)} of ${all}…`;
    else if (going) status.textContent = `${loading ? "Loading" : "Opening"} ${going.p.name}… ${since} s. HoYoLAB can be slow.`;
    else if (loading) status.textContent = "HoYoLAB is loading…";
  }
  function draw() {
    if (going && has(going.p)) { going = null; clearTimeout(slow); }
    const at = here(), left = pages.filter((p) => !has(p)), to = left.includes(at) && at.hash !== first && !stuck ? at : left.find((p) => p !== at) || left[0];
    help.textContent = !right ? "Your records are on another page. Pick a game, sign in there if it asks, then press this bookmark again on that page."
      : !left.length ? `Everything is ready. Send it to ${host}.`
      : stuck && zenless && !out.avatars.length ? "HoYoLAB didn't open your agents by itself. Open the list of all your agents on this page yourself. This box keeps watching and goes on when it has loaded."
      : stuck ? "That page didn't load. Sign in if it asks. If it says too many requests, wait a few minutes before you try again."
      : `Open each page below. They tick off as they load. ${pages.length - left.length} of ${pages.length} done.`;
    list.replaceChildren(...(right ? pages : sites).map((p) => {
      const row = document.createElement("div"), a = document.createElement("a"), done = right && has(p);
      a.textContent = right ? p.name : `${p.name} battle records`; a.href = right ? p.hash : p.records + p.first;
      a.style.cssText = "color:#b9bdff;text-decoration:underline;font:inherit";
      if (right) a.onclick = (e) => { e.preventDefault(); go(p); }; else { a.target = "_blank"; a.rel = "noopener"; }
      row.style.cssText = `padding:3px 6px;border-radius:6px;${p === at ? "background:#2a3054" : ""}`;
      row.append(right ? `${done ? "✓" : "○"} ` : "", a, `${p.key === "avatars" && done ? ` (${done})` : ""}${p === at ? ", you're here" : ""}`);
      return row;
    }));
    next.style.display = !right || !left.length ? "none" : "";
    next.textContent = to === at ? `Load ${to?.name}` : `Next: ${to?.name}`;
    next.onclick = () => go(to); next.disabled = false;
    if (going) { next.textContent = `Opening ${going.p.name}…`; next.disabled = true; }
    next.style.opacity = next.disabled ? ".6" : "";
    const waiting = due().length, all = out.avatars.filter(wants).length, rest = genshin ? bare().length - waiting : 0, who = genshin ? "character" : "agent", gear = genshin ? "artifacts" : "gear";
    if (waiting && !going) {
      help.textContent = walking ? `Opening each ${who}'s ${genshin ? "details" : "page"}. ${all - waiting} of ${all} done. Leave this tab open.`
        : blocked ? `${refused ? `HoYoLAB refused the last ${genshin ? "character" : "page"}${code ? ` (code ${code})` : ""}. If it asks you to confirm something, do that. Otherwise wait a few minutes and go on` : "HoYoLAB stopped answering. Wait a few minutes and go on"}, or send what's ready. ${genshin ? "Artifacts" : "W-Engines and discs"} are here for ${all - waiting} of ${all} ${who}s.`
        : genshin ? `${left.length ? help.textContent : "Your results are ready."} HoYoLAB shows artifacts one character at a time. The button opens ${all === out.avatars.length ? "each one" : `those from level ${RAISED}`} for you, which takes about ${Math.max(1, Math.round(waiting / 25))} min.`
        : `Found ${all} agents. Their W-Engines, discs and skills are on each agent's own page. The button opens those one after another, which takes about ${Math.max(1, Math.round(waiting / 25))} min.`;
    } else if (rest && !left.length) help.textContent += ` ${rest} character${rest === 1 ? "" : "s"} below level ${RAISED} ${rest === 1 ? "was" : "were"} left out. Read ${rest === 1 ? "it" : "them"} too if ${rest === 1 ? "it wears" : "they wear"} artifacts you care about.`;
    if (walking) next.style.display = "none";
    read.style.display = (waiting || rest) && !going ? "" : "none";
    read.textContent = walking ? "Stop" : waiting ? `Read ${waiting} ${who}${waiting === 1 ? "'s" : "s'"} ${gear}` : `Read the other ${rest} too`;
    read.onclick = () => { if (!waiting) others = true; return walk(); };
    // The next thing to do stands out.
    for (const [b, on] of [[read, waiting && !left.length], [next, true]]) { b.style.background = on ? "#8f95ff" : "#2a3054"; b.style.color = on ? "#0e1121" : "#e8eaf7"; }
    for (const b of [send, copy]) b.style.display = right && (left.length < pages.length || out.details?.length) ? "" : "none";
    send.style.background = left.length || waiting ? "#2a3054" : "#8f95ff"; send.style.color = left.length || waiting ? "#e8eaf7" : "#0e1121";
    send.textContent = left.length || waiting ? "Send what's ready" : "Send to planner"; copy.textContent = "Copy instead"; status.textContent = "";
    send.title = `Opens ${host} with your data`;
    progress(); if (going || walking || loading) tick();
  }
  draw();
  if (right) addEventListener("hashchange", draw);
  document.body.append(box);
  window.__trisquadImport = { show() { box.style.display = ""; } };
}

/** The script for one planner address, which is where "Send to planner" goes. */
export const script = (planner) => `(${capture.toString()})(${[planner, SITES.map((s) => ({ ...s, pages: s.pages.map(({ key, name, hash, each }) => ({ key, name, hash, each })) })), BOOKMARK].map((x) => JSON.stringify(x)).join()})`;
export const bookmarklet = (planner) => `javascript:${encodeURIComponent(script(planner))}`;
