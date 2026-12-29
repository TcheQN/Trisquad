import { GUIDE, guideSeen, markGuideSeen, startGuide } from "./guide-mode.js"; // First: it decides which storage the rest uses.
import { getUid, setUid } from "./uids.js";
import { GAMES } from "./games/index.js";
import { createEndgame } from "./endgame-ui.js";
import { createImport } from "./import-ui.js";
import { createRoster } from "./roster-ui.js";
import { createRelics } from "./relics-ui.js";
import { createBestRelics } from "./best-relics-ui.js";
import { profileOf, refreshProfile, refreshProfiles } from "./profiles.js";
import { createUpgrades } from "./upgrades-ui.js";
import { createWeapons } from "./weapons-ui.js";
import { createCardArt } from "./card-art-ui.js";
import { createCheckin } from "./checkin-ui.js";
import { createSettings } from "./settings-ui.js";
import { SQUAD_COUNTS, ENEMY_SOURCES, outranks, withDefaults } from "./settings.js";
import { readiness, buildSquad, suggestSquad } from "./suggest.js";
import { cycleStatus, doneKey } from "./endgame.js";
import { img } from "./icons.js";
import { PAGES } from "./pages.js";
import { commonWeak, investQuestion } from "./ask-ai.js";
import { askAi } from "./ask-ai-ui.js";
import { bonusesFor, bonusStatus, conditionValues } from "./bonuses.js";

const STORE_KEY = "squad-planner:v1";
const $ = (sel) => document.querySelector(sel);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const pct = (v) => Math.round(v * 1000) / 10;
const fmt = (n) => Math.round(n).toLocaleString("en-US");

const SIM_DEFAULTS = { enemyLevel: 95, count: 0, broken: false, teamDmg: 0, resPen: 0, defIgnore: 0, defReduction: 0, vuln: 0, enemyIdx: 0 };

const state = loadState();
// Characters that came from an import and are not in the game's own list.
for (const [gameId, list] of Object.entries(state.imported)) list.forEach((c) => addCharacter(gameId, c));

function loadState() {
  const fresh = { page: "squad", gameId: "hsr", modeId: null, stageId: null, roster: {}, squads: {}, weak: {}, bonuses: {}, imported: {}, feed: {}, done: {}, last: {}, teams: {}, relics: {}, relicSlots: true, weapons: {}, tryOn: {}, bag: {}, kept: {}, faces: false, hoyolab: null, hoyo: {}, checkin: {}, server: null, settings: withDefaults(), sim: { ...SIM_DEFAULTS } };
  try {
    const raw = localStorage.getItem(STORE_KEY);
    const saved = raw && JSON.parse(raw);
    if (saved && !saved.relicSlots) fixSlots(saved.relics?.hsr);
    if (saved) return tidy({ ...fresh, ...saved, settings: withDefaults(saved.settings), sim: { ...SIM_DEFAULTS, ...(saved.sim || {}) } });
  } catch { /* storage unavailable */ }
  return fresh;
}
/** The screenshot reader once took spheres for ropes and ropes for spheres. Its keys hold the slot's name, so only its own relics change. */
function fixSlots(relics = []) {
  const other = { "Planar Sphere": "Link Rope", "Link Rope": "Planar Sphere" };
  for (const r of relics) if (/\|(Planar Sphere|Link Rope)\|/.test(r.key)) { r.key = r.key.replace(/Planar Sphere|Link Rope/, (s) => other[s]); r.slot = 11 - r.slot; }
}
/** Moves saved characters to the ids the current lists use. */
function tidy(s) {
  for (const [gameId, g] of Object.entries(GAMES)) {
    if (!g.canonicalId) continue;
    const now = (id) => id && g.canonicalId(id), mine = (k) => k.startsWith(`${gameId}:`);
    s.roster = Object.fromEntries(Object.entries(s.roster).map(([k, v]) => [mine(k) ? `${gameId}:${now(k.slice(gameId.length + 1))}` : k, v]));
    s.squads = Object.fromEntries(Object.entries(s.squads).map(([k, v]) => [k, mine(k) ? v.map(now) : v]));
    if (s.imported[gameId]) s.imported[gameId] = s.imported[gameId].filter((c) => !g.characters.some((x) => x.id === now(c.id)));
  }
  return s;
}
function addCharacter(gameId, c) {
  const all = GAMES[gameId]?.characters;
  if (!all || all.some((x) => x.id === c.id)) return false;
  all.push(c);
  return true;
}
/** Adds imported characters to the roster. Values the import lacks stay as they were. */
function addRoster(found, gameId = state.gameId) {
  for (const { character: c, level, eidolon, stats, gear, avatar, icon } of found) {
    if (addCharacter(gameId, c)) (state.imported[gameId] ||= []).push(c);
    const key = `${gameId}:${c.id}`;
    state.roster[key] = { ...GAMES[gameId].defaults, ...state.roster[key], level, eidolon, ...stats };
    delete state.roster[key].fixed;
    // Gear from HoYoLAB includes final stats, which a UID import lacks.
    if (gear) state.roster[key].gear = gear;
    if (avatar) state.roster[key].avatar = Number(avatar);
    if (icon) state.roster[key].icon = icon;
  }
}
/** Applies what importRoster returned, and says what was imported. */
function addShowcase(r, gameId = state.gameId) {
  addRoster(r.found, gameId);
  save(); render();
  const n = r.found.length, noStats = r.found.filter((c) => !c.stats).length;
  return `Imported ${n} character${n === 1 ? "" : "s"}${r.player ? ` for ${r.player}` : ""}, with ${GAMES[gameId].words.gear}.` +
    (r.missing ? ` ${r.missing}` : r.unmapped.length ? ` ${r.unmapped.length} could not be matched. Add them by hand.` : "") +
    (noStats ? ` Stats for ${noStats} could not be read, so check them.` : "");
}
function save() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch { /* ignore */ }
}
// Another planner tab saved, for example after an import. Show the same data here.
addEventListener("storage", (e) => {
  if (e.key !== STORE_KEY) return;
  Object.assign(state, loadState());
  for (const [gameId, list] of Object.entries(state.imported)) list.forEach((c) => addCharacter(gameId, c));
  endgame.refreshModes(); render();
});

const game = () => GAMES[state.gameId];
const mode = () => game().modes.find((m) => m.id === state.modeId) || game().modes[0];
const stage = () => mode().stages.find((s) => s.id === state.stageId) || mode().stages[0];
const charById = (id) => game().characters.find((c) => c.id === id);
const squadKeyOf = (s, m = mode()) => `${state.gameId}:${m.id}:${m.cycle}:${s.id}`;
const squadKey = () => squadKeyOf(stage());
const squadIds = () => {
  const ids = state.squads[squadKey()] || [];
  return Array.from({ length: game().squadSize }, (_, i) => ids[i] || null);
};
const enemyKey = (e, s = stage(), m = mode()) => `${state.gameId}:${m.id}:${s.id}:${e.id}`;
/** Corrections count only while they rank above the source this enemy came from. */
const canCorrect = (e) => outranks(state.settings.enemySources, "own", e.source || "notes");
const weaknessesOf = (e) => (canCorrect(e) && state.weak[enemyKey(e)]) || e.weaknesses;
const rosterEntry = (id) => state.roster[`${state.gameId}:${id}`];

/** The planner's id for one of the game's character numbers. */
const idOf = (n) => { const id = game().canonicalId(`av${n}`); return game().characters.find((c) => `av${c.avatar}` === id)?.id || id; };
/** Characters in this mode's other squads: Map of id to stage name. */
function usedElsewhere() {
  const free = game().freeStages || [], used = new Map();
  if (free.includes(stage().id)) return used;
  for (const s of mode().stages) if (s.id !== stage().id && !free.includes(s.id)) for (const id of state.squads[squadKeyOf(s)] || []) if (id) used.set(id, s.name.replace(/ \(.*/, ""));
  return used;
}

const endgame = createEndgame({
  state, game, esc, save, render: () => render(), addRoster, idOf, importedAt,
  useFiles: () => state.settings.enemySources.some(([id, on]) => id === "files" && on),
  notesFirst: () => outranks(state.settings.enemySources, "notes", "files"),
  loadSquads: (force) => loadSquads(force),
});
const pickGame = (id) => { Object.assign(state, { gameId: id, modeId: null, stageId: null }); Object.assign(state.sim, { enemyIdx: 0, enemyLevel: game().enemyLevel || state.sim.enemyLevel }); };
/** When this game's HoYoLAB records were last imported, or null. */
function importedAt(id = state.gameId) { return id === "hsr" ? state.hoyolab : state.hoyo?.[id]?.at || null; }
const openGame = (id) => { if (state.gameId !== id) { pickGame(id); endgame.refreshModes(); save(); render(); } };
// HoYoLAB data says which game it belongs to, whichever one is open when it arrives.
const hoyolab = createImport({ read: (text) => endgame.readRecords(text), apply: (r) => { openGame(r.game || "hsr"); return endgame.applyRecords(r); }, changed: () => settings.imported() });
/** A game's roster and live results, for the HoYoLAB tab in Settings. */
function hoyolabState(gameId = "hsr") {
  const g = GAMES[gameId], at = `${gameId}:`, result = (m) => { const key = doneKey(gameId, m), r = state.done[key]; return r && { ...r, teams: !!state.last[key] }; };
  const people = Object.entries(state.roster).filter(([k]) => k.startsWith(at)).map(([k, r]) => ({ name: g.characters.find((c) => c.id === k.slice(at.length))?.name || k.slice(at.length), gear: r.gear }));
  const saved = (gameId === "hsr" ? state.hoyo : state.hoyo?.[gameId]) || {};
  return { people, modes: g.modes.map((m) => ({ id: m.id, result: result(m) })), last: importedAt(gameId), saved };
}
const settings = createSettings({ hoyolabState, openRelics: (id) => { openGame(id); toInventory({ tab: "gear" }); }, playerBadge, player: async (gameId, force) => { const did = !GUIDE && await refreshProfile(gameId, force); if (did) renderHeader(); return did; }, state, games: Object.values(GAMES), esc, save, addShowcase, hoyolab, server: endgame.server, apply: () => { listCount = null; endgame.refreshModes(); render(); } });
const relics = createRelics({ state, game, games: GAMES, save, changed: () => render() });
/** Opens the inventory page. `at` says where: { tab } or { character }. The page reads it once. */
let wanted = null;
function toInventory(at) { wanted = at; state.page = "inventory"; document.querySelectorAll("dialog[open]:not(#guide)").forEach((d) => d.close()); save(); render(); scrollTo(0, 0); }
/**
 * The fight on the page for one character: with the squad when they're in it, otherwise alone,
 * or with their usual teammates (`assumed`) in a game that has teammates().
 */
function fightOf(id) {
  const ids = squadIds(), at = ids.indexOf(id), { target, enemy, team, active } = fightNow(), rest = { target, targetName: enemy.name, team, bonuses: active };
  if (game().teammates && !ids.some((x) => x && x !== id && at >= 0)) { const usual = game().teammates(id, memberOf); if (usual.others.length) return { ...usual, ...rest, assumed: true }; }
  return { member: memberOf(id, Math.max(0, at)), others: at < 0 ? [] : ids.map((x, i) => x && x !== id && memberOf(x, i)).filter(Boolean), ...rest };
}
const best = createBestRelics({
  state, game, esc, save, charById, fightOf,
  busy: () => new Set([...squadIds().filter(Boolean), ...mode().stages.flatMap((s) => state.squads[squadKeyOf(s)] || []).filter(Boolean)]),
});
const upgrades = createUpgrades({ game, esc, fightOf });
const weapons = createWeapons({ state, game, esc, save, charById, fightOf });
const roster = createRoster({
  upgrades: upgrades.html,
  weapons: weapons.html,
  bestRelics: best.html, art: createCardArt({ esc, temporary: !!GUIDE }),
  state, game, esc, save, render: () => render(), charById, usedElsewhere, squadIds, importedAt,
  setSlot(i, id) {
    const ids = squadIds(), was = ids.indexOf(id);
    if (was >= 0) ids[was] = ids[i];
    ids[i] = id; setSquad(ids);
  },
});
function setSquad(ids, note = "") { state.squads[squadKey()] = ids; why = note && { key: squadKey(), note }; save(); renderEncounter(); renderTeams(); renderSquad(); renderSim(); }
let why = null, listCount = null, squadMsg = "", loading = null;
const today = endgame.today;
const bonusKey = () => `${state.gameId}:${mode().id}`;
/** Switched-on bonuses for this mode: { bonusId: { conditionId: value } }. */
const savedBonuses = () => (state.bonuses[bonusKey()] ||= {});
const offeredBonuses = () => bonusesFor(game().bonuses, mode().id, today());

// The guide has made-up data, so it leaves the box out.
const checkin = GUIDE ? null : createCheckin({ root: $("#checkin"), state, esc, save, icon: (id) => GAMES[id].icon });

/* ---------- rendering ---------- */

const elementIcon = (el, size = 20) => img(game().icons.element(el), { cls: "ic", size, name: el });
function chip(el, extra = "") {
  return `<span class="chip el-${el.toLowerCase()} ${extra}">${elementIcon(el)}${esc(el)}</span>`;
}

/** Whose UID is saved for a game: name, level and picture, or a plain figure. */
function playerBadge(gameId) {
  const uid = getUid(gameId), p = uid && profileOf(gameId), none = !p?.name;
  const face = p?.icon ? img([p.icon], { cls: "pface", size: 48, name: p.name }) : `<span class="pface nobody" aria-hidden="true">${none ? "👤" : esc([...p.name][0])}</span>`;
  return `<span class="player ${none ? "none" : ""}"><span class="pname"><b>${none ? (uid ? (p ? "Not found" : "Looking up…") : "No UID saved") : esc(p.name)}</b>${p?.level ? `<i>Level ${p.level}</i>` : ""}</span>${face}</span>`;
}
function renderHeader() {
  $("#games").innerHTML = Object.values(GAMES).map((g) => {
    const on = g.id === state.gameId;
    return `<button class="game game-${g.id} ${on ? "on" : ""}" data-action="game" data-id="${g.id}" aria-pressed="${on}">
      <img src="${esc(g.icon)}" alt="" width="64" height="64">
      <span><b>${esc(g.name)}</b><small>${on ? "Selected" : "Open"}</small></span>${playerBadge(g.id)}</button>`;
  }).join("");
  const linksTo = (list, cls = "") => list.map((p) => `<button data-action="page" data-id="${p.id}" class="${cls} ${p.id === page().id ? "on" : ""}" ${p.id === page().id ? 'aria-current="page"' : ""}><span aria-hidden="true">${p.icon}</span>${esc(p.name)}</button>`).join("");
  const links = linksTo(PAGES.filter((p) => !p.below)), below = PAGES.filter((p) => p.below);
  const help = '<button data-action="guide"><span aria-hidden="true">?</span>How to use</button>';
  $("#topmenu").innerHTML = `${links}${help}<button class="gearbtn" data-action="settings" aria-label="Settings" title="Settings"><span aria-hidden="true">⚙</span></button>${linksTo(below, "narrow")}`;
  $("#sidemenu").innerHTML = `<div class="side"><p>${esc(game().name)}</p>${links}<hr>${help}<button data-action="settings"><span aria-hidden="true">⚙</span>Settings</button>${linksTo(below)}</div>`;
}

function renderModes() {
  $("#modes").innerHTML = game().modes.map((m) => {
    const on = m.id === mode().id;
    return `<article class="mode ${on ? "on" : ""}"><button data-action="mode" data-id="${m.id}" aria-pressed="${on}">
      <span class="mi">${img(game().icons.mode(m.id), { cls: "ic", size: 40, name: m.name })}</span><span><b>${esc(m.name)}</b><small>${esc(m.cycle)}</small></span></button>${endgame.modeFoot(m)}</article>`;
  }).join("");
}

function renderEncounter() {
  const m = mode(), s = stage(), w = game().words;
  const squadEls = new Set(squadIds().map((id) => id && charById(id)?.element).filter(Boolean));
  $("#h-enc").innerHTML = `${esc(m.name)} enemies`;
  $("#encounter").innerHTML = `
    <div class="stages" role="tablist">${m.stages.map((x) =>
      `<button role="tab" class="stage ${x.id === s.id ? "on" : ""}" data-action="stage" data-id="${x.id}" aria-selected="${x.id === s.id}">${esc(x.name)}</button>`).join("")}</div>
    ${s.enemies.map((e) => {
      const weak = weaknessesOf(e), edit = canCorrect(e);
      const edited = edit && !!state.weak[enemyKey(e)];
      const covered = weak.filter((w) => squadEls.has(w)).length;
      return `<article class="enemy">
        <header>${img(game().icons?.enemy?.(e), { cls: "foe", size: 64, name: e.name })}<h4>${esc(e.name)}</h4><button class="tag" data-action="sources" title="Change source order">${esc(edited ? ENEMY_SOURCES.own.name : ENEMY_SOURCES[e.source || "notes"].name)}</button></header>
        <div class="weak" role="group" aria-label="${esc(`${w.weakLabel} ${e.name}`)}">
          ${game().elements.map((el) => {
            const on = weak.includes(el), cov = on && squadEls.has(el);
            return `<button class="weakness el-${el.toLowerCase()} ${on ? "on" : ""} ${cov ? "cov" : ""}" data-action="weak" data-enemy="${esc(e.id)}" data-el="${el}" aria-pressed="${on}" ${edit ? "" : "disabled"} title="${esc(on ? w.weakOn(el) : w.weakOff(el))}${cov ? ", covered by your squad" : ""}">${elementIcon(el, 34)}<small>${el}</small></button>`;
          }).join("")}
        </div>
        ${e.note ? `<p class="note">${esc(e.note)}</p>` : ""}
        <p class="hint">${weak.length ? squadEls.size ? esc(w.covers(covered, weak.length)) : "" : esc(w.noWeak)}
          ${edited ? `<button class="link" data-action="weak-reset" data-enemy="${esc(e.id)}">Undo my correction</button>` : ""}</p>
      </article>`;
    }).join("")}
    <p class="buff"><b>Stage buff</b> ${esc(s.buff)}</p>
    <details class="rules"><summary>Special conditions</summary><p class="lede">${esc(m.summary)}</p>
    <ul class="conds">${m.conditions.map((c) => `<li><b>${esc(c.label)}</b> ${esc(c.note)}</li>`).join("")}</ul></details>`;
}

/* ---------- squads other players used ---------- */

const DAY = 86400000;
const teamsKey = () => `${state.gameId}:${mode().id}`;
const teamData = () => state.teams[teamsKey()];
const stageTeams = () => teamData()?.stages[stage().id] || [];

/** Loads this mode's squads when there are none, or they are a day old. */
async function loadSquads(force = false) {
  const g = game(), key = teamsKey(), id = mode().id, have = state.teams[key];
  if (!g.fetchSquads || loading === key || (!force && have && Date.now() - have.checked < DAY)) return;
  loading = key; squadMsg = ""; renderTeams();
  try { state.teams[key] = await g.fetchSquads(id); save(); }
  catch (err) { if (teamsKey() === key) squadMsg = err.message; }
  if (loading === key) loading = null;
  if (teamsKey() === key) renderTeams();
}

function renderTeams() {
  const d = teamData(), all = stageTeams(), own = new Set(roster.owned()), used = usedElsewhere(), now = squadIds().join();
  const count = listCount || state.settings.squadCount, only = state.settings.ownedOnly;
  const rows = all.map((t, i) => ({ ids: t[0], rate: t[1], avg: t[2], rank: i + 1, have: t[0].filter((id) => own.has(id)).length }))
    .filter((r) => !only || r.have === r.ids.length);
  const mine = state.last[doneKey(state.gameId, mode())]?.[stage().id];
  const old = d && (d.cycle !== mode().cycle || (mode().window.start && d.start !== mode().window.start));
  const row = (ids, label, info) => `<li class="team ${ids.join() === now ? "on" : ""}"><span class="rank">${label}</span>
    <span class="faces">${ids.map((id) => roster.face(id, { size: 54, cls: own.has(id) ? (used.has(id) ? "busy" : "") : "off" })).join("")}</span>
    <span class="info">${info}</span><button class="btn ghost" data-action="use" data-ids="${esc(ids.join())}" ${ids.some((id) => own.has(id)) ? "" : "disabled"}>Use</button></li>`;
  const from = d?.source || { name: "Prydwen", url: `https://www.prydwen.gg/star-rail/${mode().id}` };
  $("#h-teams").textContent = `Squads from ${from.name}`;
  $("#teams").innerHTML = `
    <div class="teambar"><label for="team-count">Show <select id="team-count" data-action="team-count">${SQUAD_COUNTS.map((n) => `<option ${n === count ? "selected" : ""}>${n}</option>`).join("")}</select></label>
      <label><input type="checkbox" data-action="owned-only" ${only ? "checked" : ""}> Only squads I can build</label></div>
    ${old ? `<p class="alert">These squads are from ${d.cycle === mode().cycle ? "the previous run of this cycle" : `the previous cycle, ${esc(d.cycle)}`}, because the current one isn't published yet. The enemies were different, so check the weaknesses.</p>` : ""}
    ${mine ? `<ul class="teams">${row(mine, "You", "<b>Your last squad here</b><small>From HoYoLAB</small>")}</ul>` : ""}
    <ol class="teams">${rows.slice(0, count).map((r) => row(r.ids, r.rank, r.rate === null ? `<b>Suggested</b><small class="${r.have === r.ids.length ? "applies" : ""}">You have ${r.have} of ${r.ids.length}</small>` : `<b>${r.rate}%</b> of players<small>${r.avg === null ? "" : `Average ${d.unit === "points" ? Math.round(r.avg).toLocaleString("en-US") + " points" : r.avg + " cycles"}`}</small>
      <small class="${r.have === 4 ? "applies" : ""}">You have ${r.have} of 4</small>`)).join("")}</ol>
    ${rows.length ? "" : `<p class="hint">${loading === teamsKey() ? "Loading squads…" : esc(squadMsg) || (all.length ? "You can't build any of the listed squads yet. Switch off “Only squads I can build” to see them." : "No squads for this stage yet.")}</p>`}
    ${rows.length && squadMsg ? `<p class="hint">${esc(squadMsg)} Showing the saved squads.</p>` : ""}
    ${d ? `<p class="hint">Squads from <a href="${esc(from.url)}" target="_blank" rel="noopener">${esc(from.name)}</a>, ${d.source ? "read" : "data by LvlUrArti, collected"} ${esc(d.collected)}. Dimmed characters aren't in your roster${used.size ? ", and ones with a dashed ring are in your squad for another stage" : ""}.</p>` : ""}`;
}

function renderSquad() {
  const ids = squadIds(), own = roster.owned().length;
  $("#squad").innerHTML = `
    <div class="slots">${ids.map((id, i) => {
      const c = id && charById(id);
      return `<div class="slot ${c ? "" : "empty"}"><button data-ro="pick" data-i="${i}" ${own ? "" : "disabled"} aria-label="${c ? `Slot ${i + 1}: ${esc(c.name)}. Change` : `Fill slot ${i + 1}`}">
        ${c ? `${roster.face(id, { size: 84 })}<b>${esc(c.name)}</b>` : "<i>+</i><b>Choose</b>"}</button>
        ${c ? `<button class="x" data-action="slot-clear" data-i="${i}" aria-label="Remove ${esc(c.name)}">✕</button>` : ""}</div>`;
    }).join("")}</div>
    <div class="row"><button class="btn big" data-action="suggest" ${own ? "" : "disabled"}>Suggest a squad</button>
      <button class="btn ghost" data-action="clear">Clear</button></div>
    ${why?.key === squadKey() ? `<p class="alert" role="status">${esc(why.note)}</p>` : ""}
    ${own ? "" : '<p class="hint">Import or add your characters first. <button class="link" data-action="characters">Open your characters</button></p>'}`;
}

function pctInput(id, label, v) {
  return `<label class="f" for="sim-${id}"><span>${label}</span><input id="sim-${id}" data-action="sim" data-k="${id}" type="number" inputmode="decimal" step="1" value="${pct(v)}"></label>`;
}

function renderBonuses(active, rows) {
  const on = new Set(active.map((a) => a.bonus.id));
  const offered = offeredBonuses();
  const when = (b) => (bonusStatus(b, today()) === "soon" ? `, from ${b.window.start}` : "");
  const label = (b) => `${b.name}${b.cycle ? ` (${b.cycle}${when(b)})` : ""}`;
  return `<h3>Bonuses</h3>
    ${active.map(({ bonus: b, conditions }) => {
      const vals = conditionValues(b, conditions);
      const who = rows.filter((r) => r.bonuses.includes(b.id)).map((r) => r.name);
      return `<article class="bonus"><header><h4>${esc(b.name)}</h4>
        <button class="link" data-action="bonus-remove" data-id="${b.id}" aria-label="Remove ${esc(b.name)}">Remove</button></header>
        <p class="note">${esc(b.text)}${b.cycle ? ` ${esc(b.cycle)}${b.window.end ? `, through ${b.window.end}` : ""}${when(b)}.` : ""}</p>
        ${b.conditions.map((c) => {
          const attrs = `id="b-${b.id}-${c.id}" data-action="bonus-cond" data-id="${b.id}" data-k="${c.id}"`;
          return c.type === "count"
            ? `<label class="f" for="b-${b.id}-${c.id}"><span>${esc(c.label)} (0 to ${c.max})</span><input ${attrs} type="number" min="0" max="${c.max}" step="1" value="${vals[c.id]}"></label>`
            : `<label class="f chk" for="b-${b.id}-${c.id}"><input ${attrs} type="checkbox" ${vals[c.id] ? "checked" : ""}><span>${esc(c.label)}</span></label>`;
        }).join("")}
        ${b.notCounted ? `<p class="hint">${esc(b.notCounted)}</p>` : ""}
        ${rows.length ? `<p class="${who.length ? "applies" : "warn"}">${who.length ? `Counting for ${esc(who.join(", "))}.` : "Not counting for anyone in this squad. It may need another kind of damage, or its conditions aren't met."}</p>` : ""}
      </article>`;
    }).join("")}
    ${offered.length ? `<label class="f" for="add-bonus"><span>Add a bonus</span><select id="add-bonus" data-action="bonus-add"><option value="">Choose…</option>
      ${offered.filter((b) => !on.has(b.id)).map((b) => `<option value="${b.id}" ${b.unsupported ? "disabled" : ""}>${esc(label(b))}${b.unsupported ? `: ${esc(b.unsupported)}, not simulated` : ""}</option>`).join("")}</select></label>`
      : '<p class="hint">No current bonuses are listed for this mode. Use the fields above for buffs you know.</p>'}`;
}

const memberOf = (id, slot = 0) => ({ ...charById(id), ...game().defaults, ...(rosterEntry(id) || {}), slot });
/** The enemy, buffs and bonuses picked in the damage panel. */
function fightNow() {
  const sm = state.sim, enemies = stage().enemies, idx = Math.min(sm.enemyIdx, enemies.length - 1), saved = savedBonuses();
  return { enemies, idx, enemy: enemies[idx], target: targetNow(enemies[idx]),
    team: { dmgBoost: sm.teamDmg, resPen: sm.resPen, defIgnore: sm.defIgnore, defReduction: sm.defReduction, vulnerability: sm.vuln },
    active: offeredBonuses().filter((b) => saved[b.id]).map((bonus) => ({ bonus, conditions: saved[bonus.id] })) };
}
function renderSim() {
  const sm = state.sim, g = game(), { enemies, idx, target, team, active } = fightNow(), weak = target.weaknesses;
  const members = squadIds().map((id, slot) => id && memberOf(id, slot)).filter(Boolean);
  // The real formulas load once, the first time there is a squad to rate.
  const f = game().formulas, waiting = f && members.length && !f.ready() && !formulasFailed;
  if (waiting) loadFormulas().then(renderSim);
  const estimate = f?.ready() ? f.estimateSquad : game().estimateSquad;
  const res = waiting ? { rows: [], total: 0 } : estimate(members, target, team, active);
  const plain = active.length && !waiting ? estimate(members, target, team).total : res.total;
  const max = Math.max(1, ...res.rows.map((r) => r.total));
  $("#sim").innerHTML = `
    <div class="simgrid">
      <label class="f" for="sim-enemy"><span>Target</span><select id="sim-enemy" data-action="sim" data-k="enemyIdx">
        ${enemies.map((e, i) => `<option value="${i}" ${i === idx ? "selected" : ""}>${esc(e.name)}</option>`).join("")}</select></label>
      <label class="f" for="sim-enemyLevel"><span>Enemy level</span><input id="sim-enemyLevel" data-action="sim" data-k="enemyLevel" type="number" step="1" value="${sm.enemyLevel}"></label>
      ${pctInput("teamDmg", "Team DMG %", sm.teamDmg)}
      ${pctInput("vuln", "Vulnerability %", sm.vuln)}
      ${pctInput("resPen", "RES PEN %", sm.resPen)}
      ${pctInput("defReduction", "DEF reduction %", sm.defReduction)}
      ${pctInput("defIgnore", "DEF ignore %", sm.defIgnore)}
      ${f && !g.noCount ? `<label class="f" for="sim-count"><span>Enemies</span><select id="sim-count" data-action="sim" data-k="count">${[[0, `Auto (${enemiesHere()})`], [1, "1"], [3, "3"], [5, "5"]].map(([n, t]) => `<option value="${n}" ${n === (sm.count || 0) ? "selected" : ""}>${t}</option>`).join("")}</select></label>` : ""}
      ${g.noBreak ? "" : `<label class="f chk" for="sim-broken"><input id="sim-broken" data-action="sim" data-k="broken" type="checkbox" ${sm.broken ? "checked" : ""}><span>Weakness Broken</span></label>`}
    </div>
    ${renderBonuses(active, res.rows)}
    ${weak.length || g.noBreak ? "" : '<p class="warn">This enemy has no weaknesses set, so every element is treated as resisted.</p>'}
    ${res.rows.length ? `<table class="dmg"><thead><tr><th>Character</th><th>Damage</th></tr></thead><tbody>
      ${res.rows.map((r) => `<tr><td>${chip(r.element, r.isWeak ? "on" : "")} ${esc(r.name)}<small>${r.unknown ? "The damage formulas don't cover this character yet." : r.steps
        ? r.steps.map((s) => `<span>${esc(s.name)}${s.count > 1 ? ` ×${s.count}` : ""} <b>${fmt(s.damage)}</b></span>`).join(" · ") + (r.steps.length === 1 && r.turns === 1 && res.rows.length > 1 ? ". Buffs count in the others' damage" : "") + (r.assumed ? `. <span class="warn">${esc(g.words.noGuess)}</span>` : "") + (r.missing?.length ? `. <span class="warn">Without the effects of ${esc(r.missing.join(" and "))}, which the formulas don't have</span>` : "")
        : `${r.hits} × ${fmt(r.perHit)}${f ? `. <span class="warn">${esc(g.words.noGuess)}</span>` : ""}`}</small></td>
        <td class="n"><div class="bar"><i style="width:${(r.total / max * 100).toFixed(1)}%"></i></div>${fmt(r.total)}</td></tr>`).join("")}
      </tbody><tfoot><tr><td>Squad total, one rotation each</td><td class="n">${fmt(res.total)}</td></tr>
      ${active.length ? `<tr><td>Added by bonuses</td><td class="n">${fmt(res.total - plain)}${plain ? ` (${res.total >= plain ? "+" : ""}${pct(res.total / plain - 1)}%)` : ""}</td></tr>` : ""}</tfoot></table>`
      : waiting ? '<p class="hint" role="status">Loading the damage formulas…</p>' : '<p class="hint">Fill the squad slots to see damage.</p>'}
    ${formulasFailed ? '<p class="warn">The damage formulas could not be loaded, so these are rough guesses. Reload to try again.</p>' : ""}
    <p class="hint">${g.estimateNote && !formulasFailed ? g.estimateNote : f?.ready() && res.rows.some((r) => r.steps) ? `Average damage to the target, crits included. It uses each character's skills, eidolons, traces, light cone and relics, the squad's buffs, and the character's usual rotation. Rotations differ in length, so compare gear or squads rather than two characters. Skill levels count when an import brought them, otherwise as maxed. Enter only extra buffs above. Formulas: <a href="https://github.com/fribbels/hsr-optimizer" target="_blank" rel="noopener">Fribbels' HSR Optimizer</a>.`
      : "Estimates use each hit's expected value (crit rate × crit damage). Enter final stats from the character screen and fold set effects and light cone buffs into DMG %."}</p>`;
}
let formulasFailed = false;
const loadFormulas = () => game().formulas.load().catch((err) => { console.error(err); formulasFailed = true; });
/** How many enemies skills can reach here: 1, 3 or 5. */
const enemiesHere = () => { const n = Math.max(stage().enemies.length, mode().id === "pure-fiction" ? 5 : 1); return n >= 5 ? 5 : n >= 2 ? 3 : 1; };
const targetNow = (enemy) => ({ level: state.sim.enemyLevel, res: enemy.res, weaknesses: weaknessesOf(enemy), broken: state.sim.broken, count: state.sim.count || enemiesHere() });

const page = () => PAGES.find((p) => p.id === state.page) || PAGES[0];
const opened = {};
/** Pages other than the squad planner. Each keeps its own element. */
async function renderPage(p) {
  const root = $("#page-other");
  if (!opened[p.id]) {
    const el = document.createElement("div");
    el.className = p.id; el.hidden = true; root.append(el);
    opened[p.id] = p.load().then((m) => ({ el, view: m.createPage({ root: el, game, esc, state, save, relics, imports: roster.importsHtml, fightOf, charById, wanted: () => { const at = wanted; wanted = null; return at; } }) }));
    opened[p.id].catch(() => { el.remove(); delete opened[p.id]; });
  }
  try {
    const { el, view } = await opened[p.id];
    if (page() !== p) return;
    for (const x of root.children) x.hidden = x !== el;
    view.render();
  } catch (err) { console.error(err); if (page() === p) { $("#page-soon").hidden = false; $("#page-soon").innerHTML = `<h2>${esc(p.name)}</h2><p>This page could not be loaded. Reload to try again.</p>`; } }
}

/** Offers the guide to someone who has nothing saved yet, until they answer. */
const NEW_HERE = !GUIDE && !guideSeen() && (() => { try { return !localStorage.getItem("gacha-planner:v1"); } catch { return false; } })();
function renderOffer() {
  const box = $("#offer"), show = NEW_HERE && !guideSeen() && !Object.keys(state.roster).length;
  if (show && box.hidden) box.innerHTML = `<p><b>New here?</b> See how the planner works, with a sample player.</p>
    <div><button class="btn" data-action="guide">Show me how</button><button class="btn ghost" data-action="guide-no">No thanks</button></div>`;
  box.hidden = !show;
}

/** Characters live on the inventory page. Without any, bringing them in is the first step here. */
function renderPeople() {
  const box = $("#first-step"), none = !roster.owned().length, g = game();
  box.hidden = !none; $("#to-inv").hidden = none;
  if (none) box.innerHTML = `<div class="hoyo"><div><b>First, bring in your ${esc(g.name)} characters</b><span>${g.importRecords ? "Import them from HoYoLAB or by UID, or add them by hand." : "Import them by UID, or add them by hand."} The squads and damage here use them.</span></div>
    <span class="acts"><button class="btn" data-action="characters">Add your characters</button></span></div>`;
}

function render() {
  const p = page(), squad = p.id === "squad";
  document.body.dataset.game = state.gameId;
  renderHeader(); renderOffer(); checkin?.render();
  $("#page-squad").hidden = !squad; $("#page-soon").hidden = true; $("#page-other").hidden = squad;
  if (!squad) { renderPage(p); return; }
  renderModes(); endgame.renderEndgame(); renderEncounter(); renderTeams(); renderSquad(); renderSim(); renderPeople();
  loadSquads();
}

/* ---------- squad suggestion ---------- */

async function suggest() {
  if (!teamData() && game().fetchSquads) {
    const key = squadKey();
    await loadSquads();
    if (squadKey() !== key) return;
  }
  const f = game().formulas;
  if (f && !f.ready() && !formulasFailed) { const key = squadKey(); await loadFormulas(); if (squadKey() !== key) return; }
  const { target } = fightNow();
  /** Estimated damage for each turn the squad takes, or null when someone's gear is unknown. */
  const damageOf = f?.ready() ? (ids) => { const { rows } = f.estimateSquad(ids.map(memberOf), target); return rows.some((r) => r.rough || (game().rankOnly && r.unknown)) ? null : rows.reduce((t, r) => t + r.pace, 0); } : null;
  const weak = new Set(stage().enemies.flatMap(weaknessesOf)), used = state.settings.avoidUsed ? usedElsewhere() : new Map();
  const only = stage().only, joins = (c) => !only || only.elements.includes(c.element) || only.guests.includes(c.name);
  // Rating everyone alone takes seconds with Genshin's formulas, so there it goes by level and gear.
  const alone = game().rankOnly ? null : damageOf;
  const pool = roster.owned().filter((id) => !used.has(id) && joins(charById(id))).map((id) => {
    const c = charById(id), r = { ...game().defaults, ...rosterEntry(id) }, ready = readiness(r, game().fullLevel);
    return { id, role: game().roleOf(c), element: c.element, power: game().rankOnly ? ready : alone?.([id]) ?? r.atk * r.mult * r.hits * (1 + r.dmgBoost) * (1 + Math.min(1, r.critRate) * r.critDmg), ready };
  });
  const teams = stageTeams(), names = (ids) => ids.map((id) => charById(id)?.name || id).join(", ");
  let s = suggestSquad({ pool, weak, teams, damageOf, lower: teamData()?.lower, last: state.last[doneKey(state.gameId, mode())]?.[stage().id] || [],
    size: game().squadSize, roleOf: (id) => { const c = charById(id); return c && game().roleOf(c); }, unrated: game().unrated });
  if (s?.team === -1 && game().squadSize === 3 && damageOf) {
    const key = squadKey();
    why = { key, note: "Comparing squads of your agents…" }; renderSquad();
    const built = await buildSquad({ pool, weak, damageOf, pause: () => new Promise((done) => setTimeout(done)) });
    if (squadKey() !== key) return;
    s = built || s;
  }
  if (!s) { why = { key: squadKey(), note: only ? "None of your characters can join here." : "Every character you have is used on another stage. Clear one of those squads, or allow repeats in Settings." }; renderSquad(); return; }
  const dps = s.ids.map(charById).filter((c) => game().roleOf(c) === "dps");
  const strong = dps.filter((c) => weak.has(c.element));
  const old = teamData() && teamData().cycle !== mode().cycle;
  const note = [
    s.team >= 0 ? `Based on squad ${s.team + 1} from ${teamData().source?.name || "Prydwen"}${old ? "'s previous cycle" : ""}${teams[s.team][1] === null ? "" : `, used by ${teams[s.team][1]}% of players`}.` : `${teams.length ? "None of the listed squads fit your available characters" : "No squads are listed for this stage"}, so this is ${s.built ? "the one with the most estimated damage" : "your strongest mix of roles"}${s.built && s.compared > 1 ? ` among ${s.compared} mixes tried` : ""}.`,
    s.compared > 1 && !s.built ? `It has the best mix of results and estimated damage among ${s.compared} squads you can build.` : "",
    s.swap ? `${charById(s.swap.in).name} stands in for ${charById(s.swap.out)?.name || s.swap.out}.` : "",
    strong.length ? `${names(strong.map((c) => c.id))} ${game().rankOnly ? (strong.length === 1 ? "is " : "are ") : `hit${strong.length === 1 ? "s" : ""} `}${game().words.hits}.` : dps.length ? game().words.misses : "",
    used.size ? "Characters from your other stages were left out." : "",
  ].filter(Boolean).join(" ");
  setSquad(s.ids, note);
}

/* ---------- asking an AI ---------- */

/** Opens a short question about what to build next, with the player's characters, squads and results. */
function askNext() {
  const g = game(), id = g.id, live = g.modes.filter((m) => cycleStatus(m, null, endgame.server(), Date.now()).phase === "live");
  // The squads picked here, or else the last ones played.
  const squads = live.flatMap((m) => m.stages.map((s) => {
    const own = (state.squads[squadKeyOf(s, m)] || []).filter(Boolean), ids = own.length ? own : (state.last[doneKey(id, m)]?.[s.id] || []).filter(charById);
    return { where: `${m.name}, ${s.name}`, ids };
  })).filter((s) => s.ids.length);
  const modes = live.map((m) => {
    const r = state.done[doneKey(id, m)], result = r?.rating !== undefined ? (r.rating ? `rank ${r.rating}, ${fmt(r.score)} points` : "not cleared") : r?.max ? `${r.stars} of ${r.max}${r.done ? ", done" : ""}` : r?.done ? "done" : "no result saved";
    return { name: m.name, result, weak: commonWeak(m, (e, s) => (canCorrect(e) && state.weak[enemyKey(e, s, m)]) || e.weaknesses) };
  });
  const roster = state.roster, text = (upgrades) => investQuestion({ game: g, roster, squads, modes, upgrades });
  const none = !Object.keys(roster).some((k) => k.startsWith(`${id}:`)), rated = g.formulas?.upgradeBench && squads.length && !none;
  askAi({ esc, title: "What should I invest in next?", make: () => ({ text: text([]), better: rated ? upgradesFor(g, squads).then(text) : null }), tip: none ? "Import or add your characters first, or the AI has nothing to go by." : "" });
}
/** The best level upgrades of the first squads' members, each measured in their own squad. */
async function upgradesFor(g, squads) {
  const [{ findUpgrades }] = await Promise.all([import("./games/hsr/upgrades.js"), g.formulas.load()]), out = new Map();
  const { target, team } = fightNow();
  for (const { ids } of squads) for (const id of ids) {
    if (out.has(id) || out.size >= 8 || !rosterEntry(id)?.gear?.relics?.length) continue;
    await new Promise((done) => setTimeout(done));
    const member = memberOf(id, ids.indexOf(id)), others = ids.map((x, i) => x !== id && memberOf(x, i)).filter(Boolean), bench = g.formulas.upgradeBench(member, others, target, team);
    if (!bench || (!bench.own && !bench.through.length)) continue;
    const { have } = findUpgrades({ bench, relics: member.gear.relics.filter((r) => r.slot >= 1 && r.slot <= 6) });
    out.set(id, { name: `${member.name}${bench.own ? "" : ` (for ${bench.names.join(" and ")})`}`, items: have.slice(0, 3).map((u) => `${u.name}, ${u.detail[0].toLowerCase()}${u.detail.slice(1)}: +${pct(u.gain)}%`) });
  }
  return [...out.values()].filter((u) => u.items.length);
}

/* ---------- events ---------- */

document.addEventListener("click", (e) => {
  const t = e.target.closest("[data-action]");
  if (!t || t.tagName !== "BUTTON") return;
  const a = t.dataset.action;
  if (a === "guide") { startGuide(page().id === "gacha" ? "gacha" : "squad", state.gameId); return; }
  if (a === "guide-no") { markGuideSeen(); renderOffer(); $("#topmenu [data-action=guide]").focus(); return; }
  if (a === "hoyolab") { hoyolab.open(); return; }
  if (a === "hoyolab-status") { settings.open(["uids", "hoyolab"]); return; }
  if (a === "settings") { settings.open(); return; }
  if (a === "sources") { settings.open(["sources", "enemy"]); return; }
  if (a === "suggest") { suggest(); return; }
  if (a === "ask-next") { askNext(); return; }
  if (a === "characters") { toInventory({ tab: "characters" }); $("#topmenu [aria-current]")?.focus({ preventScroll: true }); return; }
  if (a === "try-gear") { toInventory({ character: t.dataset.id }); return; }
  if (a === "use") {
    const own = new Set(roster.owned()), ids = t.dataset.ids.split(","), out = ids.filter((id) => !own.has(id));
    setSquad(ids.map((id) => (own.has(id) ? id : null)), out.length ? `You don't have ${out.map((id) => charById(id)?.name || id).join(", ")}, so fill the empty slot${out.length > 1 ? "s" : ""} yourself.` : "");
    return;
  }
  if (a === "slot-clear") { const ids = squadIds(); ids[t.dataset.i] = null; setSquad(ids); return; }
  if (a === "clear") { setSquad([]); return; }
  if (a === "page") {
    state.page = t.dataset.id; save(); render();
    if (!t.closest("nav")) scrollTo(0, 0);
    document.querySelector(`#${t.closest("#sidemenu") ? "sidemenu" : "topmenu"} [aria-current]`)?.focus({ preventScroll: true }); return;
  }
  if (a === "game") {
    if (t.dataset.id !== state.gameId) { pickGame(t.dataset.id); listCount = null; squadMsg = ""; endgame.refreshModes(); }
  }
  else if (a === "mode") { state.modeId = t.dataset.id; state.stageId = null; state.sim.enemyIdx = 0; listCount = null; squadMsg = ""; }
  else if (a === "stage") { state.stageId = t.dataset.id; state.sim.enemyIdx = 0; }
  else if (a === "weak") {
    const en = stage().enemies.find((x) => x.id === t.dataset.enemy);
    const cur = new Set(weaknessesOf(en)); const el = t.dataset.el;
    cur.has(el) ? cur.delete(el) : cur.add(el);
    state.weak[enemyKey(en)] = game().elements.filter((x) => cur.has(x));
  }
  else if (a === "weak-reset") { delete state.weak[enemyKey(stage().enemies.find((x) => x.id === t.dataset.enemy))]; }
  else if (a === "bonus-remove") delete savedBonuses()[t.dataset.id];
  else return;
  save(); render();
});

document.addEventListener("change", (e) => {
  const t = e.target, a = t.dataset?.action;
  if (a === "team-count") { listCount = Number(t.value); renderTeams(); }
  else if (a === "owned-only") { state.settings.ownedOnly = t.checked; save(); renderTeams(); }
  else if (a === "stat") {
    const k = `${state.gameId}:${t.dataset.id}`, key = t.dataset.k;
    if (key === "dmgType") { state.roster[k] = { ...state.roster[k], dmgType: t.value }; save(); renderSim(); return; }
    const v = Number(t.value); if (!Number.isFinite(v)) return;
    const asFraction = ["critRate", "critDmg", "dmgBoost", "mult"].includes(key);
    state.roster[k] = { ...state.roster[k], [key]: asFraction ? v / 100 : key === "eidolon" ? Math.max(0, Math.min(6, Math.round(v))) : v, fixed: { ...state.roster[k]?.fixed, [key]: true } };
    save(); renderSim();
  } else if (a === "bonus-add") {
    const all = offeredBonuses(), b = all.find((x) => x.id === t.value); if (!b) return;
    const saved = savedBonuses();
    if (b.group) for (const x of all) if (x.group === b.group) delete saved[x.id];
    saved[b.id] = {};
    save(); renderSim(); $("#add-bonus")?.focus();
  } else if (a === "bonus-cond") {
    const cond = savedBonuses()[t.dataset.id]; if (!cond) return;
    cond[t.dataset.k] = t.type === "checkbox" ? t.checked : Number(t.value) || 0;
    save(); renderSim();
  } else if (a === "sim") {
    const key = t.dataset.k;
    if (key === "broken") state.sim.broken = t.checked;
    else if (["enemyIdx", "enemyLevel", "count"].includes(key)) state.sim[key] = Number(t.value) || 0;
    else state.sim[key] = (Number(t.value) || 0) / 100;
    save(); renderSim();
  }
});

document.addEventListener("submit", async (e) => {
  if (e.target.id !== "import-form") return;
  e.preventDefault();
  const uid = $("#uid").value.trim();
  const id = state.gameId;
  setUid(id, uid); refreshProfile(id).then((did) => { if (did) renderHeader(); });
  roster.say("Fetching showcase…", id);
  try {
    const r = await GAMES[id].importRoster(uid);
    roster.say(addShowcase(r, id), id);
  } catch (err) {
    roster.say(`${err.message || "Import failed."} You can also add characters by hand.`, id);
  }
});

endgame.refreshModes();
render();
window.appStarted = true; // index.html reloads the page when this is missing after an error.
if (!GUIDE) refreshProfiles(renderHeader);
if (GUIDE) { document.body.classList.add("guided"); import("./guide.js").then((m) => m.runGuide(GUIDE)); }
