// Endgame state on the page: the part under each mode card, alerts and data updates.
import { getUid } from "./uids.js";
import { importRecords as importGenshin, isOurs as isGenshin, mergeGear } from "./games/genshin/records.js";
import { importRecords as importZenless, isOurs as isZenless } from "./games/zzz/records.js";
import { GAMES } from "./games/index.js";
import { cycleStatus, doneKey, gameDay, guessServer, serverClock, serverOfUid, timeLeft } from "./endgame.js";

// The published copy gets new data with each version. Only a copy on the player's
// own computer can also download it, see tools/update-cycles.mjs.
const LOCAL = ["localhost", "127.0.0.1"].includes(location.hostname);

/** `ctx`: { state, game, esc, save, render, addRoster, idOf, notesFirst, loadSquads } from app.js. */
export function createEndgame(ctx) {
  const { state, game, esc, save, render } = ctx;
  const feed = () => (state.feed[state.gameId] ||= { cycles: [], names: {}, checked: null, pending: null });
  const server = () => state.server || serverOfUid(getUid("hsr")) || guessServer(-new Date().getTimezoneOffset() / 60);
  const today = () => gameDay(server(), Date.now());
  let message = "", busy = false;

  /** Downloaded cycles and the ones that came with this version. The newer copy of a cycle wins. */
  function filed() {
    const own = feed().cycles, { cycles = [], checked = 0 } = game().shipped || {}, [first, second] = checked > (feed().checked || 0) ? [cycles, own] : [own, cycles];
    return [...first, ...second.filter((c) => !first.some((x) => x.id === c.id && x.cycle === c.cycle))];
  }
  /** Puts the cycles that are live now into the game's mode list. */
  function refreshModes() {
    if (game().cyclesFor) game().modes = game().cyclesFor(today(), ctx.useFiles() ? filed() : [], ctx.notesFirst());
  }
  const status = (m) => cycleStatus(m, state.done[doneKey(state.gameId, m)], server(), Date.now());
  const when = (ms) => new Date(ms).toLocaleString(undefined, { weekday: "short", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });

  /** The strip below a mode card: done mark, stars and time left. */
  function modeFoot(m) {
    const s = status(m), r = state.done[doneKey(state.gameId, m)], id = `done-${m.id}`;
    const left = s.phase === "soon" ? `starts in ${timeLeft(s.start - Date.now())}` : s.phase === "ended" ? (LOCAL && game().fetchCycles ? "ended, check for new data" : "ended, a planner update is coming")
      : s.left === null ? "end date not known" : `${timeLeft(s.left)} left`;
    const tone = s.phase !== "live" ? s.phase : s.alert === "urgent" ? "urgent" : "live";
    const dates = `${s.start ? `${when(s.start)} to ` : "Ends "}${s.end ? when(s.end) : "an unknown date"}`;
    return `<div class="mode-foot ${s.done ? "done" : ""}"><label for="${id}"><input type="checkbox" id="${id}" data-eg="done" data-id="${esc(m.id)}" ${s.done ? "checked" : ""}>${s.done ? "Done" : r?.max ? "Not done" : "Mark as done"}</label>
      ${r?.rating !== undefined ? `<span class="stars" title="From HoYoLAB">${r.rating ? `${esc(r.rating)}, ${r.score.toLocaleString("en-US")} points` : "Not cleared"}</span>` : r?.max ? `<span class="stars" title="From HoYoLAB">★ ${r.stars}/${r.max}${r.extra ? ` +${r.extra}` : ""}</span>` : ""}
      <em class="${tone}" title="${esc(dates)}">${esc(left)}</em></div>`;
  }

  function alerts() {
    const now = game().modes.map((m) => ({ m, s: status(m) })).filter((x) => x.s.alert);
    const urgent = now.filter((x) => x.s.alert === "urgent").sort((a, b) => a.s.left - b.s.left);
    // Without a result, the planner can't know whether a mode was played.
    const [rest, unknown] = [true, false].map((has) => now.filter((x) => x.s.alert === "open" && !!state.done[doneKey(state.gameId, x.m)]?.max === has));
    return urgent.map(({ m, s }) => `<p class="alert urgent" role="status"><b>${esc(m.name)}</b> ends in ${timeLeft(s.left)} and isn't marked done.</p>`).join("") +
      (rest.length ? `<p class="alert">Not done yet: ${rest.map((x) => esc(x.m.name)).join(", ")}.</p>` : "") +
      (unknown.length ? `<p class="alert">No result for this cycle yet: ${unknown.map((x) => esc(x.m.name)).join(", ")}. Import from HoYoLAB, or mark what you've finished as done.</p>` : "") +
      (now.length ? "" : '<p class="alert ok">Every live mode is done.</p>');
  }

  function renderEndgame() {
    const root = document.querySelector("#endgame");
    root.hidden = !game().ready;
    if (root.hidden) return;
    const f = feed(), last = ctx.importedAt(), files = !!game().fetchCycles;
    root.innerHTML = `<div class="eg-alerts">${alerts()}
      ${LOCAL && files && f.pending ? `<p class="alert">Anomaly Arbitration may have a new cycle. The community data gives no dates for it, so check in game first. <button class="link" data-eg="pending">It's live, load it</button></p>` : ""}</div>
      <div class="eg-actions"><button class="btn" data-action="hoyolab">${last ? "Update from HoYoLAB" : "Import from HoYoLAB"}</button>
        ${LOCAL && files ? `<button class="btn ghost" data-eg="update" ${busy ? "disabled" : ""}>Check for new data</button>` : ""}</div>
      <p class="hint" id="eg-msg" role="status">${esc(message || [last && `Your results were last updated ${when(last)}.`, files && `Enemy data checked ${when(Math.max(f.checked || 0, game().shipped?.checked || 0))}.`].filter(Boolean).join(" "))}</p>`;
  }

  const say = (text) => { message = text; const el = document.querySelector("#eg-msg"); if (el) el.textContent = text; };

  async function update() {
    const g = game(), f = feed();
    busy = true; renderEndgame();
    try {
      const before = g.modes.map((m) => m.cycle).join();
      const r = await g.fetchCycles(serverClock(server(), Date.now()), { names: f.names, onProgress: say });
      const shown = g.modes.find((m) => m.id === r.pending?.id);
      const known = r.pending && r.pending.cycle === shown?.cycle;
      const kept = f.cycles.filter((c) => c.id === r.pending?.id && c.cycle === shown?.cycle);
      Object.assign(f, { names: r.names, checked: Date.now(), pending: known ? null : r.pending,
        cycles: [...r.cycles, ...(known ? [{ ...r.pending, window: { ...(kept[0]?.window || shown.window) } }] : kept)] });
      refreshModes();
      message = g.modes.map((m) => m.cycle).join() === before
        ? "Up to date. Enemies and weaknesses now match the community data." : "New cycle loaded.";
    } catch (err) { message = `${err.message || "The update failed."} Your current data is unchanged.`; }
    busy = false; save(); render();
    ctx.loadSquads(true);
  }

  /** Reads copied HoYoLAB data without changing anything yet. */
  function readRecords(text) {
    const clock = (own) => serverClock(own || server(), Date.now());
    let data = null;
    try { data = JSON.parse(text); } catch { /* Star Rail's reader says what is wrong */ }
    if (isZenless(data)) return importZenless(data, clock);
    return isGenshin(data) ? importGenshin(data, clock) : GAMES.hsr.importRecords(text, clock);
  }

  /** Keeps the results of the open game's live cycles. The gacha planner counts them too. */
  function keepResults(r, at) {
    const modes = game().cyclesFor(gameDay(r.server || server(), at));
    for (const res of r.modes) {
      const m = modes.find((x) => x.id === res.id && x.cycle === res.cycle);
      if (!m) continue;
      const key = doneKey(state.gameId, m), { stars, max, extra, earned, of, rating, score } = res;
      state.done[key] = { done: res.done || !!state.done[key]?.done, stars, max, extra, earned, of, at, ...(score === undefined ? {} : { score }), ...(rating === undefined ? {} : { rating }) };
      if (Object.keys(res.teams).length) state.last[key] = res.teams;
    }
  }
  const count = (x, name) => `${x} ${name}${x === 1 ? "" : "s"}`;

  /** Applies Genshin's records. */
  function applyGenshin(r) {
    const at = Date.now();
    keepResults(r, at);
    ctx.addRoster(r.found.map((f) => ({ ...f, gear: mergeGear(state.roster[`genshin:${f.character.id}`]?.gear, f.gear) })), "genshin");
    const was = state.hoyo?.genshin || {};
    state.hoyo = { ...state.hoyo, genshin: { ...was, at, ...(r.found.length ? { avatars: at } : {}), bookmark: r.bookmark || was.bookmark || 0 } };
    save(); render();
    const n = r.found.length, k = r.modes.length;
    return `Imported ${[n && count(n, "Genshin character"), k && `${count(k, "endgame result")}, which the gacha planner now counts`].filter(Boolean).join(" and ")}.${r.missing ? ` ${r.missing}` : ""}`;
  }

  /** Applies Zenless agents and results. Someone whose own page wasn't opened keeps the gear they had. */
  function applyZenless(r) {
    const at = Date.now(), was = state.hoyo?.zzz || {}, n = r.found.length, geared = r.found.filter((f) => f.gear).length, k = r.modes.length;
    keepResults(r, at);
    ctx.addRoster(r.found, "zzz");
    state.hoyo = { ...state.hoyo, zzz: { ...was, at, ...(r.events ? { events: { at, list: r.events } } : {}), ...(n ? { avatars: at } : {}), bookmark: r.bookmark || was.bookmark || 0 } };
    save(); render();
    const agents = n && `${count(n, "agent")}, ${geared === n ? "with" : `${geared} of them with`} W-Engines and Drive Discs`, results = k && `${count(k, "endgame result")}, which the gacha planner now counts`, events = r.events?.length && count(r.events.length, "event");
    return `${[agents, results, events].filter(Boolean).map((x) => `Imported ${x}.`).join(" ")}${r.missing ? ` ${r.missing}` : ""}`;
  }

  /** Applies what readRecords returned, and says what was imported. */
  function applyRecords(r) {
    if (r.game === "genshin") return applyGenshin(r);
    if (r.game === "zzz") return applyZenless(r);
    if (r.server) state.server = r.server;
    refreshModes();
    let matched = 0;
    for (const res of r.modes) {
      const m = game().modes.find((x) => x.id === res.id);
      // A different start date means the planner still shows an older cycle.
      if (!m || (res.id !== "anomaly-arbitration" && m.window.start !== res.window.start)) continue;
      if (res.id === "anomaly-arbitration") {
        // HoYoLAB is the only source with this mode's dates.
        const cycles = feed().cycles, i = cycles.findIndex((c) => c.id === m.id && c.cycle === m.cycle);
        const dated = { ...(i < 0 ? m : cycles[i]), window: res.window };
        if (i < 0) cycles.push(dated); else cycles[i] = dated;
      }
      const key = doneKey(state.gameId, m);
      state.done[key] = { done: res.done || !!state.done[key]?.done, stars: res.stars, max: res.max, extra: res.extra, at: Date.now() };
      const teams = Object.entries(res.teams || {}).map(([k, ids]) => [k, ids.map(ctx.idOf)]);
      if (teams.length) state.last[key] = Object.fromEntries(teams);
      matched++;
    }
    refreshModes();
    ctx.addRoster(r.found);
    state.hoyolab = Date.now();
    state.hoyo = { ...state.hoyo, ...(r.found.length ? { avatars: state.hoyolab } : {}), bookmark: r.bookmark || state.hoyo?.bookmark || 0 };
    const skipped = r.modes.length - matched;
    message = `Imported ${r.found.length} character${r.found.length === 1 ? "" : "s"} and ${matched} endgame result${matched === 1 ? "" : "s"}.` +
      (skipped ? ` ${skipped} belong to a newer cycle than the planner has. ${LOCAL ? "Check for new data, then import again" : "Import again after the next planner update"}.` : "") +
      (r.unmapped.length ? ` ${r.unmapped.length} characters could not be matched.` : "");
    save(); render();
    return message;
  }

  document.addEventListener("click", (e) => {
    const t = e.target.closest("[data-eg]");
    if (t?.dataset.eg === "update" && !busy) update();
    else if (t?.dataset.eg === "pending") {
      const f = feed();
      f.cycles = [...f.cycles.filter((c) => c.id !== f.pending.id), { ...f.pending, window: { start: today(), end: null } }];
      f.pending = null; message = "Loaded. Its end date isn't known.";
      refreshModes(); save(); render();
    }
  });
  document.addEventListener("change", (e) => {
    const t = e.target, a = t.dataset?.eg;
    if (a === "done") {
      const m = game().modes.find((x) => x.id === t.dataset.id), key = doneKey(state.gameId, m);
      state.done[key] = { ...state.done[key], done: t.checked };
      save(); render(); document.querySelector(`#${t.id}`)?.focus();
    }
  });
  // A planner left open should notice a reset.
  setInterval(() => {
    const before = game().modes;
    if (!before) return;
    refreshModes();
    if (before.some((m, i) => m.cycle !== game().modes[i]?.cycle)) render();
  }, 60000);

  return { renderEndgame, refreshModes, modeFoot, today, server, done: (m) => status(m).done, readRecords, applyRecords };
}
