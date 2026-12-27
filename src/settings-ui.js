// The settings window: general choices, UIDs with their imports, and where data comes from.
import { SERVERS } from "./endgame.js";
import { getUid, setUid } from "./uids.js";
import { SOURCES, importFrom } from "./import-all.js";
import { HOME } from "./hoyolab-pages.js";
import { genshinStatus, hoyolabStatus, oldBookmark, zenlessStatus } from "./hoyolab-status.js";
import { ENEMY_SOURCES, SQUAD_COUNTS, moveSource } from "./settings.js";

const MARK = { done: "✓", failed: "✕", ask: "?", "no-uid": "–" };

/** `ctx`: { state, games, esc, save, apply, server, addShowcase, hoyolab, player, playerBadge, hoyolabState, openRelics } from app.js. */
export function createSettings({ state, games, esc, save, apply, server, addShowcase, hoyolab, player, playerBadge, hoyolabState, openRelics }) {
  const box = document.querySelector("#settings");
  let page = "general", tab = "enemy", uidTab = "uids", uidsChanged = false, running = false;
  const results = {}; // What each import answered, until the page reloads.
  const s = () => state.settings;
  const when = (ms) => new Date(ms).toLocaleString([], { dateStyle: "medium", timeStyle: "short" });

  const general = () => `
    <label class="f" for="set-server"><span>Server</span><select id="set-server" data-set="server">${Object.entries(SERVERS).map(([k, v]) => `<option value="${k}" ${k === server() ? "selected" : ""}>${esc(v.label)}</option>`).join("")}</select></label>
    <p class="hint">Sets when each cycle starts and ends for you.</p>
    <label class="f" for="set-count"><span>Prydwen squads to list</span><select id="set-count" data-set="squadCount">${SQUAD_COUNTS.map((n) => `<option ${n === s().squadCount ? "selected" : ""}>${n}</option>`).join("")}</select></label>
    <p class="hint">You can still change it for one look on the list itself.</p>
    <label class="f chk" for="set-owned"><input type="checkbox" id="set-owned" data-set="ownedOnly" ${s().ownedOnly ? "checked" : ""}><span>List only squads I can build</span></label>
    <label class="f chk" for="set-avoid"><input type="checkbox" id="set-avoid" data-set="avoidUsed" ${s().avoidUsed ? "checked" : ""}><span>Suggest only characters I haven't used on another stage of the mode</span></label>`;

  const tabs = (list, on) => `<div class="tabs" role="tablist">${list.map(([k, n]) => `<button role="tab" data-set="tab" data-id="${k}" aria-selected="${k === on}" class="${k === on ? "on" : ""}">${n}</button>`).join("")}</div>`;
  const away = (href, text) => `<a href="${esc(href)}" target="_blank" rel="noopener">${text}</a>`;
  const uidGame = (g) => `<section class="uidgame" aria-labelledby="ug-${g.id}"><h3 id="ug-${g.id}">${esc(g.name)}</h3>
      <div class="uid"><label class="f" for="uid-${g.id}"><span>UID</span><input id="uid-${g.id}" data-uid="${g.id}" type="text" inputmode="numeric" autocomplete="off" maxlength="10" placeholder="9 or 10 digit UID" aria-describedby="uid-${g.id}-msg" value="${esc(getUid(g.id))}"></label>
      <button class="btn ghost" data-set="uid-clear" data-id="${g.id}" aria-label="Clear the ${esc(g.name)} UID" ${getUid(g.id) ? "" : "disabled"}>Clear</button>
      <div class="who" id="who-${g.id}" role="status">${who(g.id)}</div>
      <p class="hint" id="uid-${g.id}-msg" role="status">${getUid(g.id) ? "Saved" : "None saved"}</p></div>
      <ul class="froms">${SOURCES.filter((x) => x.gameId === g.id).map((x) => `<li id="from-${x.id}">${from(x)}</li>`).join("")}
        <li>${g.id !== "zzz" ? `<span class="mark ${hoyolabState(g.id).last ? "applies" : "hint"}" aria-hidden="true">${hoyolabState(g.id).last ? "✓" : "○"}</span><div><b>HoYoLAB</b><span>All your characters, and your endgame results. It needs your sign-in there, so you press a bookmark on its page and send or paste the data here.</span>
          <p class="links">${away(HOME[g.id], "Open HoYoLAB")} <button class="link" data-set="tab" data-id="hoyolab">See the steps and what's missing</button></p></div><button class="btn ghost" data-set="hoyo-paste">Paste</button>`
          : `<span class="mark hint" aria-hidden="true">–</span><div><b>HoYoLAB</b><span>Not read for this game yet.</span><p class="links">${away(HOME[g.id], "Open HoYoLAB")}</p></div>`}</li></ul></section>`;
  const myUids = () => `<p>Saved once and used by every import.</p>
    <div class="row"><button class="btn" data-set="import-all">Import everything</button></div>
    <p class="hint">Fetches from Enka.Network and StarDB for each UID below. HoYoLAB is separate.</p>
    ${games.map(uidGame).join("")}
    <p class="hint">UIDs stay in this browser. A saved one is sent to Enka.Network to show your in-game name and picture, checked again about once a week. The import buttons send it to Enka.Network for your showcase, or to StarDB for your roll history.</p>`;
  const MARKS = { ok: ["✓", "applies"], part: ["!", "warn"], none: ["○", "hint"] };
  function status() {
    const one = (name, st, rows) => { const left = rows.filter((r) => r.tone !== "ok").length; return `<h3>${name}</h3>
      <p>${!st.last ? "Nothing imported from HoYoLAB yet." : `Last import ${esc(when(st.last))}. ${left ? `${left} thing${left === 1 ? "" : "s"} to get.` : "Nothing is missing."}`}</p>
      <ul class="froms">${rows.map((r) => `<li><span class="mark ${MARKS[r.tone][1]}" aria-hidden="true">${MARKS[r.tone][0]}</span><div><b>${esc(r.name)}</b><span>${esc(r.text)}</span>${r.at ? `<small>Imported ${esc(when(r.at))}</small>` : ""}</div>
        ${r.link ? away(r.link, esc(r.linkText)) : "<span></span>"}</li>`).join("")}</ul>`; };
    const hsr = hoyolabState("hsr"), genshin = hoyolabState("genshin"), zenless = hoyolabState("zzz");
    const rows = { hsr: one("Honkai: Star Rail", hsr, hoyolabStatus(hsr)), genshin: one("Genshin Impact", genshin, genshinStatus(genshin)), zzz: one("Zenless Zone Zero", zenless, zenlessStatus(zenless)) };
    return `${[hsr, genshin, zenless].some((st) => oldBookmark(st.last, st.saved)) ? '<p class="alert">Your bookmark is an older one. Replace it with the one below to read Zenless too.</p>' : ""}
      ${[state.gameId, ...Object.keys(rows).filter((id) => id !== state.gameId)].map((id) => rows[id]).join("")}
      <p class="hint">Open a page from here to look at it. To bring it in, press the bookmark there first.</p>`;
  }
  const hoyo = () => `<div id="hoyo-status">${status()}</div>
    <h3>Import from HoYoLAB</h3><div id="set-hoyo"></div>
    <h3>Not available from HoYoLAB</h3><ul class="plain">
      <li>Relics nobody wears. <button class="link" data-set="relics">Add them from screenshots</button></li>
      <li>Light cones nobody wears. The planner has no way to add these yet.</li>
      <li>Warp history and pity. They come from StarDB, under <button class="link" data-set="tab" data-id="uids">UIDs</button>.</li>
      <li>Zenless Zone Zero's endgame results. HoYoLAB has them, but the planner doesn't read them yet. ${away(HOME.zzz, "Zenless Zone Zero page")}</li></ul>`;
  const uids = () => `${tabs([["uids", "UIDs"], ["hoyolab", "HoYoLAB"]], uidTab)}${uidTab === "hoyolab" ? hoyo() : myUids()}`;
  /** One source, with what its last import answered. */
  function from(x) {
    const r = results[x.id], tone = { done: "applies", failed: "warn", ask: "warn" }[r?.status] || "hint";
    return `<span class="mark ${tone}" aria-hidden="true">${r?.busy ? "…" : MARK[r?.status] || "○"}</span><div><b>${esc(x.site)}: ${esc(x.name.toLowerCase())}</b><span>${esc(x.from)}</span>
      <p class="links">${getUid(x.gameId) ? away(x.page(getUid(x.gameId)), `Open ${esc(x.site)}`) : ""} ${x.setup ? away(x.setup, "Add your history there") : ""}</p>
      <p class="${tone}" role="status">${r?.busy ? "Importing…" : esc(r?.message || "")}</p>${r?.go ? `<button class="btn ghost" data-set="import-go" data-id="${x.id}">${esc(r.button)}</button>` : ""}</div>
      <button class="btn ghost" data-set="import-one" data-id="${x.id}" aria-label="Fetch ${esc(x.name)} from ${esc(x.site)}" ${r?.busy || !getUid(x.gameId) ? "disabled" : ""}>Fetch</button>`;
  }
  function drawFroms() {
    for (const x of SOURCES) { const li = box.querySelector(`#from-${x.id}`); if (li) li.innerHTML = from(x); }
    const all = box.querySelector("[data-set=import-all]");
    if (all) { all.disabled = running || !SOURCES.some((x) => getUid(x.gameId)); all.textContent = running ? "Importing…" : "Import everything"; }
  }
  const ctx = { roster: () => state.roster, readShowcase: (uid, gameId) => games.find((g) => g.id === gameId).importRoster(uid), addShowcase, rolls: () => import("./gacha/saved.js") };
  /** Runs `work` for one source and shows its answer. */
  async function one(x, work = () => importFrom(x, ctx)) {
    results[x.id] = { busy: true }; drawFroms();
    results[x.id] = await work(); drawFroms();
    if (results[x.id].status === "done") player(x.gameId, x.id.startsWith("showcase")).then(() => drawWho(x.gameId));
  }
  async function everything() {
    running = true; drawFroms();
    // The histories share one store, so each site's go one after another.
    const sites = [...new Set(SOURCES.map((x) => x.site))].map((site) => SOURCES.filter((x) => x.site === site));
    await Promise.all(sites.map(async (list) => { for (const x of list) await one(x); }));
    running = false; drawFroms();
  }
  const who = (id) => (getUid(id) ? playerBadge(id) : "");
  const drawWho = (id) => { const el = box.querySelector(`#who-${id}`); if (el) el.innerHTML = who(id); };
  /** Saves while typing, without redrawing the field under the cursor. */
  function saveUid(input) {
    const id = input.dataset.uid, ok = setUid(id, input.value), has = !!getUid(id);
    if (ok) uidsChanged = true;
    box.querySelector(`#uid-${id}-msg`).textContent = ok ? (has ? "Saved" : "None saved") : /\D/.test(input.value.trim()) ? "Not saved. A UID has only digits." : "Not saved yet. A UID has 9 or 10 digits.";
    input.setAttribute("aria-invalid", String(!ok));
    box.querySelector(`[data-set=uid-clear][data-id=${id}]`).disabled = !has && !input.value;
    drawFroms();
    if (ok) { drawWho(id); player(id).then(() => drawWho(id)); }
  }

  const enemy = () => `<p>When sources disagree about an enemy, the highest one that's switched on wins.</p>
    <ol class="sources">${s().enemySources.map(([id, on], i, all) => `<li><input type="checkbox" id="src-${id}" data-set="source" data-id="${id}" ${on ? "checked" : ""} ${id === "notes" ? "disabled" : ""}>
      <label for="src-${id}"><b>${i + 1}. ${esc(ENEMY_SOURCES[id].name)}</b><span>${esc(ENEMY_SOURCES[id].note)}</span></label>
      <button class="btn ghost" data-set="up" data-id="${id}" aria-label="Move ${esc(ENEMY_SOURCES[id].name)} up" ${i ? "" : "disabled"}>↑</button>
      <button class="btn ghost" data-set="down" data-id="${id}" aria-label="Move ${esc(ENEMY_SOURCES[id].name)} down" ${i < all.length - 1 ? "" : "disabled"}>↓</button></li>`).join("")}</ol>`;
  const squads = () => `<p><b>Prydwen</b></p><p class="hint">The squads come from the <a href="https://huggingface.co/datasets/LvlUrArti/MocDataProcessed" target="_blank" rel="noopener">data behind Prydwen's endgame pages</a>, collected from players by LvlUrArti. The planner saves a copy in this browser and looks for a newer one once a day.</p>`;
  const sources = () => `${tabs([["enemy", "Enemy data"], ["squads", "Squads"]], tab)}${tab === "enemy" ? enemy() : squads()}`;

  function draw() {
    box.innerHTML = `<header><h2 id="h-set">Settings</h2><button class="btn ghost" data-ro="close">Close</button></header>
      <div class="setgrid"><nav aria-label="Settings">${[["general", "General"], ["uids", "My UIDs and imports"], ["sources", "Sources"]].map(([k, n]) => `<button data-set="page" data-id="${k}" class="${k === page ? "on" : ""}" aria-current="${k === page}">${n}</button>`).join("")}</nav>
      <div>${({ general, uids, sources })[page]()}</div></div>`;
    if (page !== "uids") return;
    if (uidTab === "hoyolab") hoyolab.placeIn(box.querySelector("#set-hoyo")); else drawFroms();
  }
  const done = (focus) => { save(); apply(); draw(); if (focus) (box.querySelector(`${focus}:not(:disabled)`) || box.querySelector("[data-set=up]:not(:disabled)"))?.focus(); };

  box.addEventListener("click", (e) => {
    const t = e.target.closest("button[data-set]");
    if (!t) return;
    const { set: a, id } = t.dataset;
    if (a === "page") { page = id; draw(); }
    else if (a === "uid-clear") { const input = box.querySelector(`#uid-${id}`); input.value = ""; saveUid(input); input.focus(); }
    else if (a === "import-all") everything();
    else if (a === "import-one" || a === "import-go") { const x = SOURCES.find((y) => y.id === id), go = results[id]?.go; one(x, a === "import-go" && go ? go : undefined).then(() => box.querySelector(`#from-${id} button:not(:disabled)`)?.focus()); }
    else if (a === "tab") { if (page === "uids") uidTab = id; else tab = id; draw(); box.querySelector(`[role=tab][data-id=${id}]`)?.focus(); }
    // Read first, while the click still counts as one for the browser.
    else if (a === "hoyo-paste") { const text = hoyolab.paste(); uidTab = "hoyolab"; draw(); text.finally(() => box.querySelector("#set-hoyo")?.scrollIntoView({ block: "nearest" })); }
    else if (a === "relics") { box.close(); openRelics(); }
    else if (a === "up" || a === "down") { s().enemySources = moveSource(s().enemySources, id, a === "up" ? -1 : 1); done(`[data-set=${a}][data-id=${id}]`); }
  });
  box.addEventListener("input", (e) => { if (e.target.dataset.uid) saveUid(e.target); });
  // The page behind shows the UID and the server guessed from it.
  box.addEventListener("close", () => { if (uidsChanged) { uidsChanged = false; apply(); } });
  box.addEventListener("change", (e) => {
    const t = e.target, a = t.dataset.set;
    if (a === "server") state.server = t.value;
    else if (a === "squadCount") s().squadCount = Number(t.value);
    else if (a === "source") s().enemySources = s().enemySources.map(([id, on]) => [id, id === t.dataset.id ? t.checked : on]);
    else if (a) s()[a] = t.checked;
    else return;
    done(`#${t.id}`);
  });
  return { imported() { const el = box.querySelector("#hoyo-status"); if (el) el.innerHTML = status(); }, open(at) { if (at) { page = at[0]; if (page === "uids") uidTab = at[1] || "uids"; else if (at[1]) tab = at[1]; } draw(); if (!box.open) box.showModal(); } };
}
