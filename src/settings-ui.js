// The settings window: general choices, UIDs, and where data comes from.
import { SERVERS } from "./endgame.js";
import { getUid, setUid } from "./uids.js";
import { ENEMY_SOURCES, SQUAD_COUNTS, moveSource } from "./settings.js";

/** `ctx`: { state, games, esc, save, apply, server } from app.js. */
export function createSettings({ state, games, esc, save, apply, server }) {
  const box = document.querySelector("#settings");
  let page = "general", tab = "enemy", uidsChanged = false;
  const s = () => state.settings;

  const general = () => `
    <label class="f" for="set-server"><span>Server</span><select id="set-server" data-set="server">${Object.entries(SERVERS).map(([k, v]) => `<option value="${k}" ${k === server() ? "selected" : ""}>${esc(v.label)}</option>`).join("")}</select></label>
    <p class="hint">Sets when each cycle starts and ends for you.</p>
    <label class="f" for="set-count"><span>Prydwen squads to list</span><select id="set-count" data-set="squadCount">${SQUAD_COUNTS.map((n) => `<option ${n === s().squadCount ? "selected" : ""}>${n}</option>`).join("")}</select></label>
    <p class="hint">You can still change it for one look on the list itself.</p>
    <label class="f chk" for="set-owned"><input type="checkbox" id="set-owned" data-set="ownedOnly" ${s().ownedOnly ? "checked" : ""}><span>List only squads I can build</span></label>
    <label class="f chk" for="set-avoid"><input type="checkbox" id="set-avoid" data-set="avoidUsed" ${s().avoidUsed ? "checked" : ""}><span>Suggest only characters I haven't used on another stage of the mode</span></label>`;

  const uids = () => `<p>Saved once and used by every import.</p>
    ${games.map((g) => `<div class="uid"><label class="f" for="uid-${g.id}"><span>${esc(g.name)}</span><input id="uid-${g.id}" data-uid="${g.id}" type="text" inputmode="numeric" autocomplete="off" maxlength="10" placeholder="9 or 10 digit UID" aria-describedby="uid-${g.id}-msg" value="${esc(getUid(g.id))}"></label>
      <button class="btn ghost" data-set="uid-clear" data-id="${g.id}" aria-label="Clear the ${esc(g.name)} UID" ${getUid(g.id) ? "" : "disabled"}>Clear</button>
      <p class="hint" id="uid-${g.id}-msg" role="status">${getUid(g.id) ? "Saved" : "None saved"}</p></div>`).join("")}
    <p class="hint">UIDs stay in this browser. One is sent out only when you press an import button: to Enka.Network for your showcase, or to StarDB for your roll history.</p>`;
  /** Saves while typing, without redrawing the field under the cursor. */
  function saveUid(input) {
    const id = input.dataset.uid, ok = setUid(id, input.value), has = !!getUid(id);
    if (ok) uidsChanged = true;
    box.querySelector(`#uid-${id}-msg`).textContent = ok ? (has ? "Saved" : "None saved") : /\D/.test(input.value.trim()) ? "Not saved. A UID has only digits." : "Not saved yet. A UID has 9 or 10 digits.";
    input.setAttribute("aria-invalid", String(!ok));
    box.querySelector(`[data-set=uid-clear][data-id=${id}]`).disabled = !has && !input.value;
  }

  const enemy = () => `<p>When sources disagree about an enemy, the highest one that's switched on wins.</p>
    <ol class="sources">${s().enemySources.map(([id, on], i, all) => `<li><input type="checkbox" id="src-${id}" data-set="source" data-id="${id}" ${on ? "checked" : ""} ${id === "notes" ? "disabled" : ""}>
      <label for="src-${id}"><b>${i + 1}. ${esc(ENEMY_SOURCES[id].name)}</b><span>${esc(ENEMY_SOURCES[id].note)}</span></label>
      <button class="btn ghost" data-set="up" data-id="${id}" aria-label="Move ${esc(ENEMY_SOURCES[id].name)} up" ${i ? "" : "disabled"}>↑</button>
      <button class="btn ghost" data-set="down" data-id="${id}" aria-label="Move ${esc(ENEMY_SOURCES[id].name)} down" ${i < all.length - 1 ? "" : "disabled"}>↓</button></li>`).join("")}</ol>`;
  const squads = () => `<p><b>Prydwen</b></p><p class="hint">The squads come from the <a href="https://huggingface.co/datasets/LvlUrArti/MocDataProcessed" target="_blank" rel="noopener">data behind Prydwen's endgame pages</a>, collected from players by LvlUrArti. The planner saves a copy in this browser and looks for a newer one once a day.</p>`;
  const sources = () => `<div class="tabs" role="tablist">${[["enemy", "Enemy data"], ["squads", "Squads"]].map(([k, n]) => `<button role="tab" data-set="tab" data-id="${k}" aria-selected="${k === tab}" class="${k === tab ? "on" : ""}">${n}</button>`).join("")}</div>${tab === "enemy" ? enemy() : squads()}`;

  function draw() {
    box.innerHTML = `<header><h2 id="h-set">Settings</h2><button class="btn ghost" data-ro="close">Close</button></header>
      <div class="setgrid"><nav aria-label="Settings">${[["general", "General"], ["uids", "My UIDs"], ["sources", "Sources"]].map(([k, n]) => `<button data-set="page" data-id="${k}" class="${k === page ? "on" : ""}" aria-current="${k === page}">${n}</button>`).join("")}</nav>
      <div>${({ general, uids, sources })[page]()}</div></div>`;
  }
  const done = (focus) => { save(); apply(); draw(); if (focus) (box.querySelector(`${focus}:not(:disabled)`) || box.querySelector("[data-set=up]:not(:disabled)"))?.focus(); };

  box.addEventListener("click", (e) => {
    const t = e.target.closest("button[data-set]");
    if (!t) return;
    const { set: a, id } = t.dataset;
    if (a === "page") { page = id; draw(); }
    else if (a === "uid-clear") { const input = box.querySelector(`#uid-${id}`); input.value = ""; saveUid(input); input.focus(); }
    else if (a === "tab") { tab = id; draw(); }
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
  return { open(at) { if (at) [page, tab] = at; draw(); if (!box.open) box.showModal(); } };
}
