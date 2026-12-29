// The inventory page: every character, weapon and piece of gear the player has, with filters and an order.
// Pressing a character opens the gear screen in gear-swap.js. inventory.js holds what is listed and how it is filtered.
import { createBattlePass } from "./battle-pass-ui.js";
import { createSwap } from "./gear-swap.js";
import { img } from "./icons.js";
import { FILTERS, characters, critValue, pieces, rosterOf, sorted, statKey, weapons } from "./inventory.js";
import { relicCard } from "./relics-ui.js";
import { bagOf, countWeapons } from "./weapon-list.js";

/** Cards shown at once. A whole bag can hold two thousand pieces. */
const PAGE = 60;
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const fresh = () => ({ text: "", rarity: [], element: [], type: [], slot: [], set: "", main: "", subs: [], who: "", level: "", gear: "", order: "level", up: false });

/** The filter bar and its events, shared by the lists here and in gear-swap.js. `f` holds the picked filters. */
export function filterBar({ esc, game }) {
  const el = (e) => img(game().icons.element(e), { alt: e, cls: "ic", size: 22 });
  const chips = (f, key, label, items) => (items.length > 1 ? `<div class="fg" role="group" aria-label="${esc(label)}"><button data-inv="any" data-key="${key}" class="${f[key].length ? "" : "on"}" aria-pressed="${!f[key].length}" title="Any ${esc(label.toLowerCase())}">✱</button>
    ${items.map(([v, html, name]) => `<button data-inv="pick" data-key="${key}" data-v="${esc(v)}" class="${f[key].includes(v) ? "on" : ""}" aria-pressed="${f[key].includes(v)}" title="${esc(name)}">${html}</button>`).join("")}</div>` : "");
  const list = (f, key, label, items) => `<label class="f"><span>${esc(label)}</span><select data-inv="set" data-key="${key}">${items.map(([v, n]) => `<option value="${esc(v)}" ${String(f[key]) === String(v) ? "selected" : ""}>${esc(n)}</option>`).join("")}</select></label>`;
  const stars = (r) => (game().rarityName && r > 2 ? [r, `<b class="s${r}">${r === 3 ? "B" : game().rarityName(r)}</b>`, `${r === 3 ? "B" : game().rarityName(r)}-Rank`] : [r, `<b class="s${r}">${r}★</b>`, `${r} stars`]);
  const search = (f, what) => `<input type="search" data-inv="text" placeholder="Search ${esc(what)}…" aria-label="Search ${esc(what)}" value="${esc(f.text)}" autocomplete="off">`;
  const order = (f, items) => `<div class="inv-order">${list(f, "order", "Order by", items)}<button class="btn ghost" data-inv="turn" aria-label="${f.up ? "Order: reversed. Press to turn it around" : "Turn the order around"}" title="Turn the order around">${f.up ? "↑" : "↓"}</button></div>`;
  const kinds = (items) => [...new Set(items)].filter((x) => x !== undefined && x !== null && x !== 0);
  const who = (f) => list(f, "who", "Show", [["", "Worn and spare"], ["worn", "Only worn"], ["spare", "Only spare"]]);

  /** Filters for relics, artifacts or Drive Discs. `all` is the whole list, so only stats and sets the player has are offered. `more` are extra orders. */
  function gear(f, all, { slots = true, more = [] } = {}) {
    const g = game(), sets = new Map(), mains = new Set(), subs = new Set();
    for (const r of all) { sets.set(String(r.set), (sets.get(String(r.set)) || 0) + 1); if (r.main) mains.add(statKey(r.main)); for (const s of r.subs || []) subs.add(statKey(s)); }
    if (f.set && !sets.has(f.set)) sets.set(f.set, 0);
    if (f.main) mains.add(f.main);
    for (const k of f.subs) subs.add(k);
    const stats = [...subs].sort((a, b) => a.localeCompare(b));
    return `<div class="inv-filters">${slots ? chips(f, "slot", "Slot", g.gear.slots.slice(1).map((n, i) => [i + 1, esc(n), n])) : ""}${chips(f, "rarity", "Rarity", kinds(all.map((r) => r.rarity)).sort((a, b) => b - a).map(stars))}</div>
      <div class="inv-lists">${list(f, "set", "Set", [["", "Any set"], ...[...sets].map(([id, n]) => [id, `${g.gear.setName(id)} (${n})`]).sort((a, b) => a[1].localeCompare(b[1]))])}
        ${list(f, "main", "Main stat", [["", "Any main stat"], ...[...mains].sort().map((k) => [k, k])])}${who(f)}
        ${list(f, "level", "Level", [["", "Any level"], ["max", "Fully leveled"], ["part", "Partly leveled"], ["zero", "Level 0"]])}
        ${order(f, [...more, ["level", "Level"], ["set", "Set name"], ["rarity", "Rarity"], ["crit", "CRIT value"], ...stats.map((k) => [`sub:${k}`, `Substat ${k}`])])}</div>
      ${stats.length ? `<div class="inv-subs" role="group" aria-label="Substats it must have"><span>Has substats</span>${stats.map((k) => `<button class="chip ${f.subs.includes(k) ? "on" : ""}" data-inv="pick" data-key="subs" data-v="${esc(k)}" aria-pressed="${f.subs.includes(k)}">${img(g.icons.stat(k.replace(/%$/, "")), { cls: "ic", size: 16, name: " " })}${esc(k)}</button>`).join("")}</div>` : ""}`;
  }
  function people(f, all) {
    const g = game();
    return `<div class="inv-filters">${search(f, "characters")}${chips(f, "rarity", "Rarity", g.rarities.map(stars))}${chips(f, "element", "Element", g.elements.map((e) => [e, el(e), e]))}
      ${chips(f, "type", g.typeLabel, g.types.map((t) => [t, img(g.icons.type(t), { alt: t, cls: "ic white", size: 22 }), t]))}</div>
      <div class="inv-lists">${list(f, "gear", "Equipment", [["", "Any"], ["full", "Fully equipped"], ["weapon", `No ${g.weapons.label}`], ["pieces", `Missing ${g.relicScan.many}`]])}
        ${order(f, [["level", "Level"], ["rank", g.words.rank], ["rarity", "Rarity"], ["name", "Name"]])}</div>`;
  }
  function arms(f, all, more = []) {
    const g = game();
    return `<div class="inv-filters">${search(f, g.weapons.plural)}${chips(f, "rarity", "Rarity", kinds(all.map((w) => w.rarity)).sort((a, b) => b - a).map(stars))}
      ${chips(f, "type", g.typeLabel, g.types.filter((t) => all.some((w) => w.type === t)).map((t) => [t, img(g.icons.type(t), { alt: t, cls: "ic white", size: 22 }), t]))}</div>
      <div class="inv-lists">${who(f)}${order(f, [...more, ["level", "Level"], ["rarity", "Rarity"], ["rank", cap(g.words.weaponRank)], ["name", "Name"], ["count", "Copies"]])}</div>`;
  }
  /** Changes `f` after an event on the bar. Says what to redraw: "all", "list" or nothing. */
  function use(e, f) {
    const t = e.target.closest?.("[data-inv]"), a = t?.dataset.inv, key = t?.dataset.key;
    if (e.type === "input" && a === "text") { f.text = t.value; return "list"; }
    if (e.type === "change" && a === "set") { f[key] = t.value; return "all"; }
    if (e.type !== "click" || !["any", "pick", "turn"].includes(a)) return null;
    if (a === "turn") f.up = !f.up;
    else if (a === "any") f[key] = [];
    else { const v = ["rarity", "slot"].includes(key) ? Number(t.dataset.v) : t.dataset.v; f[key] = f[key].includes(v) ? f[key].filter((x) => x !== v) : [...f[key], v]; }
    return "all";
  }
  const picked = (f) => !!(f.text || f.set || f.main || f.who || f.level || f.gear || f.rarity.length || f.element.length || f.type.length || f.slot.length || f.subs.length);
  return { gear, people, arms, use, picked };
}
/** Redraws `box` with `html` and puts the focus back on the same control. */
export function redraw(box, html) {
  const on = box.contains(document.activeElement) ? document.activeElement : null, d = on?.dataset;
  box.innerHTML = html;
  if (d?.inv) [...box.querySelectorAll(`[data-inv="${d.inv}"]`)].find((x) => x.dataset.key === d.key && x.dataset.v === d.v && x.dataset.id === d.id)?.focus({ preventScroll: true });
}
/** The highest level of a piece, by its rarity. */
export const topLevel = (gameId) => (r) => r.rarity * (gameId === "genshin" ? 4 : 3);

/** `ctx`: { root, game, esc, state, save, relics, fightOf, charById, wanted } from app.js. */
export function createPage(ctx) {
  const { root, game, esc, state, save, relics, charById } = ctx;
  const bar = filterBar({ esc, game }), filters = {};
  let tab = "characters", limit = PAGE, shownFor = null, person = null, sure = null;
  const f = () => (filters[`${state.gameId}:${tab}`] ||= fresh());
  const $ = (s) => root.querySelector(s);
  const roster = () => rosterOf(state, state.gameId);
  const nameOf = (id) => charById(id)?.name || id;
  const swap = createSwap({ ...ctx, bar, back: () => { person = null; render(); }, open: (id) => { person = id; render(); } });

  const pass = createBattlePass({ root: () => $("#inv-pass"), game, esc, saved: () => ({ ...state, bag: bagOf(state) }) });

  const lists = {
    characters: () => characters(roster(), game().characters),
    weapons: () => { const types = conePaths(); return weapons(roster(), state.weapons?.[state.gameId], state.gameId).map((w) => ({ ...w, type: w.type || types?.get(String(w.id)) })); },
    gear: () => pieces(roster(), state.relics[state.gameId] || []),
  };
  /** Only Star Rail's formulas know each light cone's Path, so its filter shows once they are loaded. */
  let paths = null;
  function conePaths() {
    const { formulas } = game();
    if (!formulas?.cones) return null;
    if (formulas.ready()) return (paths ||= new Map(formulas.cones().map((c) => [String(c.id), c.path])));
    formulas.load().then(() => { if (root.isConnected && !root.hidden && tab === "weapons" && !person) draw(); }).catch(() => { /* The list works without it. */ });
    return null;
  }

  const wearer = (id) => `<button class="link" data-inv="person" data-id="${esc(id)}">${esc(nameOf(id))}</button>`;
  const cards = {
    characters: ({ c, r, weapon: w, pieces: p }) => { const g = game(); return `<button class="inv-person r${c.rarity || 5}" data-inv="person" data-id="${esc(c.id)}">
      ${img(g.icons.character(c, r), { cls: "pic", size: 72, name: c.name })}
      <span><b>${esc(c.name)}</b><small>${img(g.icons.element(c.element), { alt: c.element, cls: "ic", size: 18 })} Level ${r.level} · ${esc(g.words.rankShort)}${r.eidolon || 0}</small>
        <small>${w ? `${esc(w.name)}, level ${w.level}, ${esc(g.weapons.rankName(w.rank))}` : `No ${esc(g.weapons.label)}`}</small>
        <small>${p.length} of ${g.gear.slots.length - 1} ${esc(g.relicScan.many)}${p.length ? `<br>${g.gear.activeSets(p).map(esc).join(", ")}` : ""}</small></span></button>`; },
    weapons: (w) => { const g = game(); return `<article class="inv-weapon r${w.rarity}">${img(g.icons.cone(w), { cls: "pic", size: 64, name: w.name })}
      <div><b>${esc(w.name)}</b><small>Level ${w.level} · ${esc(g.weapons.rankName(w.rank))}${w.type ? ` · ${esc(w.type)}` : ""}</small>
      <small>${w.owner ? `Worn by ${wearer(w.owner)}` : w.worn ? "Worn when you scanned it" : "Spare"}${w.n > 1 ? ` · <b>×${w.n}</b>` : ""}</small></div></article>`; },
    gear: (r) => relicCard(r, game(), `<footer>${r.owner ? `<span class="muted">Worn by</span>${wearer(r.owner)}` : `<span class="${r.worn ? "muted" : "applies"}">${r.worn ? "Worn when you scanned it" : "Spare"}</span>${r.key ? `<button class="link" data-inv="remove" data-id="${esc(r.key)}">${sure === r.key ? "Press again to remove" : "Remove"}</button>` : ""}`}</footer>`),
  };
  const GRID = { characters: "inv-people", weapons: "inv-weapons", gear: "relics" };

  function fill(all = lists[tab]()) {
    const g = game(), now = { ...f(), max: topLevel(state.gameId) }, found = sorted(all.filter((x) => FILTERS[tab](x, now, g)), now.order, now.up, g);
    const count = (list) => (tab === "weapons" ? countWeapons(list) : list.length), n = count(found), of = count(all);
    const crit = now.order === "crit" && tab === "gear", word = { characters: "characters", weapons: g.weapons.plural, gear: g.relicScan.many }[tab];
    $("#inv-count").innerHTML = `<span role="status">${n === of ? "" : `${n} of `}${of} ${esc(word)}${crit ? ". CRIT value is CRIT Rate twice, plus CRIT DMG" : ""}</span>${bar.picked(now) ? '<button class="link" data-inv="clear">Clear filters</button>' : ""}`;
    const empty = { characters: "No characters yet. Import them from HoYoLAB or by UID to see them here.", weapons: `No ${g.weapons.plural} yet. Your characters' ones come in with an import. A scanner's .json can add spare ones.`, gear: `No ${g.relicScan.many} yet. Your characters' ones come in with an import. Add spare ones above.` }[tab];
    $("#inv-list").innerHTML = `${found.length ? `<div class="${GRID[tab]}">${found.slice(0, limit).map((x) => cards[tab](x).replace("</header>", crit ? `</header><p class="inv-crit">CRIT value ${critValue(x).toFixed(1)}</p>` : "</header>")).join("")}</div>` : `<p class="hint">${esc(all.length ? "Nothing matches these filters." : empty)}</p>`}
      ${!all.length && g.importRecords ? '<p><button class="btn" data-action="hoyolab">Import from HoYoLAB</button></p>' : ""}
      ${found.length > limit ? `<p><button class="btn ghost" data-inv="more">Show ${Math.min(PAGE, found.length - limit)} more</button></p>` : ""}`;
  }
  /** Redraws the tabs, filters and list. */
  function draw() {
    const all = lists[tab]();
    redraw($("#inv-bar"), all.length ? { characters: bar.people, weapons: bar.arms, gear: bar.gear }[tab](f(), all) : "");
    fill(all);
  }

  function render() {
    const g = game(), at = ctx.wanted();
    if (shownFor !== g.id) { shownFor = g.id; person = null; limit = PAGE; }
    if (at?.tab) { tab = at.tab; person = null; limit = PAGE; }
    if (at?.character) { tab = "characters"; person = at.character; }
    if (person && !roster()[person]) person = null;
    if (person) { swap.render(person); return; }
    const n = { characters: Object.keys(roster()).length, weapons: countWeapons(weapons(roster(), state.weapons?.[g.id], g.id)), gear: lists.gear().length };
    root.innerHTML = `<section class="panel" aria-labelledby="h-inv"><h2 id="h-inv">Inventory</h2>
      <div class="tabs inv-tabs" role="tablist">${[["characters", "Characters"], ["weapons", cap(g.weapons.plural)], ["gear", cap(g.relicScan.many)]].map(([id, name]) => `<button role="tab" data-inv="tab" data-id="${id}" class="${id === tab ? "on" : ""}" aria-selected="${id === tab}">${esc(name)} <small>${n[id]}</small></button>`).join("")}</div>
      ${tab === "gear" ? '<div id="relics"></div>' : ""}${tab === "weapons" ? `<p class="hint">These are the ones your characters wear${countWeapons(state.weapons?.[g.id] || []) ? ", and the ones from your scanner's .json" : `. Spare ones come in with a scanner's .json, if it includes them. Import it on the ${esc(cap(g.relicScan.many))} tab`}.</p>` : ""}
      ${tab === "characters" ? `<p class="hint">Press a character to see what they wear and try other ${esc(g.relicScan.many)} on them.</p>` : ""}
      <div id="inv-bar"></div><div class="count" id="inv-count"></div><div id="inv-list"></div></section>${tab === "weapons" ? '<section class="panel" id="inv-pass"></section>' : ""}`;
    if (tab === "gear") relics.render();
    if (tab === "weapons") pass.render();
    draw();
  }

  const act = (e) => {
    if (root.hidden) return;
    if (person) { swap.act(e); return; }
    const change = bar.use(e, f());
    if (change) { limit = PAGE; sure = null; change === "all" ? draw() : fill(); return; }
    const t = e.type === "click" && e.target.closest("button[data-inv]");
    if (!t) return;
    const a = t.dataset.inv, id = t.dataset.id;
    if (a === "tab") { tab = id; limit = PAGE; sure = null; render(); $(`[role=tab][data-id=${id}]`).focus(); }
    else if (a === "person") { person = id; render(); scrollTo(0, 0); }
    else if (a === "more") { limit += PAGE; fill(); }
    else if (a === "clear") { filters[`${state.gameId}:${tab}`] = { ...fresh(), order: f().order, up: f().up }; limit = PAGE; draw(); }
    else if (a === "remove") {
      if (sure !== id) { sure = id; fill(); [...root.querySelectorAll('[data-inv="remove"]')].find((x) => x.dataset.id === id)?.focus({ preventScroll: true }); return; }
      state.relics[state.gameId] = (state.relics[state.gameId] || []).filter((r) => r.key !== id); sure = null; save(); render();
    }
  };
  for (const type of ["click", "input", "change"]) root.addEventListener(type, act);
  return { render };
}
