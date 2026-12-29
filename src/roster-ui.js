// The character grid with its filters, the squad picker and the character card.
import { getUid } from "./uids.js";
import { img } from "./icons.js";
import { relicCard } from "./relics-ui.js";

const ROLES = { dps: "Damage", support: "Support", sustain: "Sustain" };
const plain = (s) => s.toLowerCase().normalize("NFD").replace(/[^\p{L}\p{N}]/gu, "");
const fresh = () => ({ text: "", rarity: [], element: [], type: [], role: [], all: false });

/** `f` lists the picked values per group. An empty group lets everyone through. */
export function matches(c, f, roleOf, typeOf) {
  const ok = (list, v) => !list.length || list.includes(v);
  return (!f.text || plain(c.name).includes(plain(f.text))) && ok(f.rarity, c.rarity) && ok(f.element, c.element) && ok(f.type, typeOf(c)) && ok(f.role, roleOf(c));
}

/** `ctx`: { state, game, esc, save, render, renderSim, charById, usedElsewhere, squadIds, setSlot } from app.js. */
export function createRoster(ctx) {
  const { state, game, esc, save, render, charById } = ctx;
  const $ = (s) => document.querySelector(s);
  const filters = { roster: fresh(), pick: fresh() };
  let slot = 0, openId = null;
  const entry = (id) => state.roster[`${state.gameId}:${id}`];
  const owned = () => Object.keys(state.roster).filter((k) => k.startsWith(`${state.gameId}:`)).map((k) => k.slice(state.gameId.length + 1)).filter(charById);
  const el = (name, size = 22) => img(game().icons.element(name), { alt: name, cls: "ic", size });

  /** A character's picture with element and path marks. */
  function face(id, { size = 64, cls = "" } = {}) {
    const c = charById(id);
    if (!c) return `<span class="face ${cls}">${img([], { name: id.replace(/-/g, " "), cls: "pic", size })}</span>`;
    return `<span class="face r${c.rarity || 5} ${cls}" title="${esc(c.name)}">${img(game().icons.character(c, entry(id)), { alt: c.name, cls: "pic", size })}
      <i class="mark">${el(c.element, 18)}</i></span>`;
  }

  function bar(where) {
    const f = filters[where], g = game();
    const group = (key, items) => `<div class="fg" role="group" aria-label="${key === "type" ? g.typeLabel : key}">
      <button data-ro="all" data-where="${where}" data-key="${key}" class="${f[key].length ? "" : "on"}" aria-pressed="${!f[key].length}" title="Any">✱</button>
      ${items.map(([v, html, name]) => `<button data-ro="filter" data-where="${where}" data-key="${key}" data-v="${v}" class="${f[key].includes(v) ? "on" : ""}" aria-pressed="${f[key].includes(v)}" title="${esc(name)}">${html}</button>`).join("")}</div>`;
    return `<div class="filters"><input type="search" id="${where}-search" data-ro="search" data-where="${where}" placeholder="Search characters…" aria-label="Search characters" value="${esc(f.text)}" autocomplete="off">
      ${group("rarity", g.rarities.map((r) => (g.rarityName ? [r, `<b class="s${r}">${g.rarityName(r)}</b>`, `${g.rarityName(r)}-Rank`] : [r, `<b class="s${r}">${r}★</b>`, `${r} stars`])))}
      ${group("element", g.elements.map((e) => [e, el(e), e]))}
      ${group("type", g.types.map((t) => [t, img(g.icons.type(t), { alt: t, cls: "ic white", size: 22 }), t]))}
      ${group("role", Object.entries(g.roles || ROLES).map(([k, v]) => [k, v, v]))}
      <button class="reset" data-ro="reset" data-where="${where}">✕ Reset</button></div>`;
  }

  function tiles(where) {
    const f = filters[where], g = game(), mine = new Set(owned()), used = where === "pick" ? ctx.usedElsewhere() : new Map(), here = where === "pick" ? ctx.squadIds() : [];
    const from = f.all && where === "roster" ? g.characters : [...mine].map(charById);
    const list = from.filter((c) => matches(c, f, g.roleOf, g.typeOf)).sort((a, b) => a.name.localeCompare(b.name));
    const html = list.map((c) => {
      const r = entry(c.id), at = used.get(c.id);
      return `<button class="tile r${c.rarity || 5} ${r ? "" : "off"} ${here.includes(c.id) ? "in" : ""}" data-ro="${where === "pick" ? "choose" : "open"}" data-id="${esc(c.id)}">
        ${img(g.icons.character(c, r), { cls: "pic", size: 96, name: c.name })}
        <span class="marks">${el(c.element, 20)}${img(g.icons.type(g.typeOf(c)), { alt: g.typeOf(c), cls: "ic white", size: 20 })}</span>
        ${r?.eidolon ? `<span class="eid">${g.words.rankShort}${r.eidolon}</span>` : ""}${at ? `<span class="used">${esc(at)}</span>` : ""}
        <span class="nm">${esc(c.name)}</span></button>`;
    }).join("");
    return { html: html || `<p class="hint">${mine.size ? "No characters match these filters." : "No characters yet. Import them above, or show all characters and add your own."}</p>`, count: list.length, total: from.length };
  }

  function fill(where) {
    if (!$(`#${where}-grid`)) return; // A card can also open from another page.
    const t = tiles(where);
    $(`#${where}-grid`).innerHTML = t.html;
    $(`#${where}-count`).textContent = t.count === t.total ? `${t.total} characters` : `${t.count} of ${t.total} characters`;
  }

  function renderRoster() {
    const g = game(), last = ctx.importedAt();
    $("#roster").innerHTML = `
      <div class="imports">
        ${g.importRecords ? `<div class="hoyo"><div><b>${last ? "Update your characters" : "Import all your characters"}</b><span>${last ? `Saved in this browser. Last updated ${esc(new Date(last).toLocaleString())}.` : esc(g.words.hoyolab)}</span></div>
          <span class="acts"><button class="btn" data-action="hoyolab">${last ? "Update from HoYoLAB" : "Import from HoYoLAB"}</button>${last ? ' <button class="btn ghost" data-action="hoyolab-status">What\'s missing</button>' : ""}</span></div>` : ""}
        <form class="import" id="import-form">
          <label class="f" for="uid"><span>${g.importRecords ? "Or import" : "Import"} your public showcase by UID</span><input id="uid" inputmode="numeric" autocomplete="off" placeholder="9 or 10 digit UID" value="${esc(getUid(state.gameId))}"></label>
          <button class="btn ghost" type="submit">Import</button></form>
      </div>
      <p class="hint" id="import-msg" role="status"></p>
      ${owned().length ? '<div class="hoyo"><div><b>What should you invest in next?</b><span>Takes your characters, squads and results to your own Claude or ChatGPT as a short question.</span></div><button class="btn" data-action="ask-next">Ask AI</button></div>' : ""}
      ${bar("roster")}
      <div class="count"><span id="roster-count"></span><label><input type="checkbox" data-ro="show-all" ${filters.roster.all ? "checked" : ""}> Show characters I don't have</label></div>
      <div class="tiles" id="roster-grid"></div>`;
    fill("roster");
  }

  /* ---------- character card ---------- */

  function relics(gear) {
    const g = game();
    if (!gear) return `<p class="hint">${esc(g.words.noGear)}</p>`;
    const sets = g.gear.activeSets(gear.relics), w = gear.cone || gear.weapon;
    return `${w ? `<div class="cone">${img(g.icons.cone(w), { cls: "pic", size: 56, name: w.name })}<div><b>${esc(w.name)}</b><span>Level ${w.level}, ${g.words.weaponRank} ${w.rank}</span></div></div>` : `<p class="hint">${esc(g.words.noWeapon)}</p>`}
      ${sets.length ? `<p class="sets">${sets.map((s) => `<span>${esc(s)}</span>`).join("")}</p>` : ""}
      <div class="relics">${(gear.relics || []).map((r) => relicCard(r, g)).join("") || `<p class="hint">${esc(g.words.noRelics)}</p>`}</div>`;
  }

  const levels = (r) => `Level ${r.level} · ${game().words.rank} ${r.eidolon || 0}`;
  function renderCard() {
    const box = $("#character"), g = game(), c = charById(openId);
    if (!c) { box.close(); return; }
    const mine = entry(openId), r = { ...g.defaults, ...mine }, pct = (v) => Math.round(v * 1000) / 10;
    const field = (key, label, v, step = 1) => `<label class="f" for="r-${key}"><span>${label}</span><input id="r-${key}" data-action="stat" data-id="${esc(c.id)}" data-k="${key}" type="number" step="${step}" value="${v}"></label>`;
    const sheet = Object.entries(r.gear?.sheet || {}), real = g.formulas && r.gear?.relics?.length;
    const info = `<h2 id="h-char">${esc(c.name)}</h2><p>${el(c.element, 26)} ${esc(c.element)} ${img(g.icons.type(g.typeOf(c)), { cls: "ic white", size: 26, name: " " })} ${esc(g.typeOf(c))}</p>
        <p>${[g.rarityName ? `${g.rarityName(c.rarity)}-Rank` : "★".repeat(c.rarity || 5), (g.roles || ROLES)[g.roleOf(c)]].filter(Boolean).join(" · ")}${mine ? ` · <span id="r-now">${esc(levels(r))}</span>` : ""}</p>`;
    box.innerHTML = `${ctx.art.html(`${state.gameId}:${c.id}`, c.rarity || 5, g.icons.splash(c, mine), info, img(g.icons.portrait(c, mine), { cls: "portrait", size: 150, name: c.name }))}
      ${mine ? `<div class="cbody">
        ${sheet.length ? `<h3>Stats</h3><ul class="sheet">${sheet.map(([k, v]) => `<li>${img(g.icons.stat(k), { cls: "ic white", size: 20, name: " " })}<span>${esc(k)}</span><b>${esc(v)}</b></li>`).join("")}</ul>` : ""}
        <h3>${esc(g.words.gearTitle)}</h3>${relics(r.gear)}
        <p><button class="btn ghost" data-action="try-gear" data-id="${esc(c.id)}">Try other ${esc(g.words.gear)}</button></p>
        ${ctx.weapons?.(c.id) || ""}
        ${ctx.bestRelics(c.id)}
        ${ctx.upgrades?.(c.id) || ""}
        ${g.rankOnly ? `<details><summary>Correct the level or ${esc(g.words.rank)}</summary><div class="fields">${field("level", "Level", r.level)}${field("eidolon", g.words.rank, r.eidolon || 0)}</div></details>` : `<details ${sheet.length || real ? "" : "open"}><summary>${real ? "Correct a stat for the damage estimate" : "Values used in the damage estimate"}</summary><div class="fields">
          ${field("level", "Level", r.level)}${field("atk", "ATK", r.atk)}${field("critRate", "Crit rate %", pct(r.critRate), "any")}${field("critDmg", "Crit DMG %", pct(r.critDmg), "any")}
          ${real ? "" : `${field("dmgBoost", "DMG boost %", pct(r.dmgBoost), "any")}${field("mult", "Hit mult %", pct(r.mult), "any")}${field("hits", "Hits / rotation", r.hits)}
          <label class="f" for="r-dmgType"><span>Hit type</span><select id="r-dmgType" data-action="stat" data-id="${esc(c.id)}" data-k="dmgType">${g.dmgTypes.map((t) => `<option ${t === r.dmgType ? "selected" : ""}>${esc(t)}</option>`).join("")}</select></label>`}</div>
          <p class="hint">${real ? `The estimate already counts skills, the light cone and set effects. ${sheet.length ? "These are the stats on the character's screen." : "These came without light cone and set effects, and the estimate adds those. If you change one, type the value from the character's screen."}` : "Hit mult and hits are placeholders until you change them. Add set effects and light cone buffs to DMG boost. With relics saved, the real formulas replace all of this."}</p></details>`}
        <p><button class="link" data-ro="remove" data-id="${esc(c.id)}">Remove from my characters</button></p></div>`
        : `<div class="cbody"><p>This character isn't in your roster.</p><button class="btn" data-ro="add" data-id="${esc(c.id)}">Add to my characters</button></div>`}`;
    ctx.art.mount();
  }
  function open(id) { openId = id; renderCard(); if (!$("#character").open) $("#character").showModal(); }

  /* ---------- squad picker ---------- */

  function pick(i) {
    slot = i;
    const box = $("#picker");
    box.innerHTML = `<header><h2 id="h-pick">Choose a character for slot ${i + 1}</h2><button class="btn ghost" data-ro="close">Close</button></header>
      ${bar("pick")}<div class="count"><span id="pick-count"></span></div><div class="tiles" id="pick-grid"></div>`;
    fill("pick");
    if (!box.open) box.showModal();
  }

  /** Redraws one filter bar without losing the search box's focus. */
  function refresh(where) {
    const old = $(`#${where}-search`).closest(".filters");
    old.outerHTML = bar(where); fill(where);
  }

  document.addEventListener("click", (e) => {
    const t = e.target.closest("button[data-ro]");
    if (!t) { if (e.target.matches?.("#character, #picker, #settings")) e.target.close(); return; }
    const a = t.dataset.ro, where = t.dataset.where, f = filters[where];
    if (a === "open") open(t.dataset.id);
    else if (a === "close") t.closest("dialog").close();
    else if (a === "pick") pick(Number(t.dataset.i));
    else if (a === "choose") { $("#picker").close(); ctx.setSlot(slot, t.dataset.id); }
    else if (a === "add") { state.roster[`${state.gameId}:${t.dataset.id}`] = { ...game().defaults }; save(); render(); renderCard(); }
    else if (a === "remove") {
      const id = t.dataset.id;
      delete state.roster[`${state.gameId}:${id}`];
      for (const k of Object.keys(state.squads)) if (k.startsWith(`${state.gameId}:`)) state.squads[k] = state.squads[k].map((x) => (x === id ? null : x));
      $("#character").close(); save(); render();
    }
    else if (a === "reset") { filters[where] = { ...fresh(), all: f.all }; refresh(where); }
    else if (a === "all") { f[t.dataset.key] = []; refresh(where); }
    else if (a === "filter") {
      const key = t.dataset.key, v = key === "rarity" ? Number(t.dataset.v) : t.dataset.v;
      f[key] = f[key].includes(v) ? f[key].filter((x) => x !== v) : [...f[key], v];
      refresh(where);
      $(`.filters [data-where="${where}"][data-key="${key}"][data-v="${v}"]`)?.focus();
    }
  });
  document.addEventListener("input", (e) => {
    if (e.target.dataset?.ro === "search") { filters[e.target.dataset.where].text = e.target.value; fill(e.target.dataset.where); }
  });
  document.addEventListener("change", (e) => {
    if (e.target.dataset?.ro === "show-all") { filters.roster.all = e.target.checked; fill("roster"); }
    // app.js saves the corrected value first. The card stays as it is, so the open part doesn't close.
    if (["level", "eidolon"].includes(e.target.dataset?.k)) setTimeout(() => { const at = $("#r-now"); if (at) at.textContent = levels({ ...game().defaults, ...entry(openId) }); fill("roster"); });
  });

  return { renderRoster, face, owned, entry };
}
