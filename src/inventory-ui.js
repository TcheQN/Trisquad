// The inventory page: every character, weapon and piece of gear the player has, with filters and an order.
// Characters are brought in here too, with the import box from roster-ui.js.
// Pressing a character opens the gear screen in gear-swap.js. inventory.js holds what is listed and how it is filtered.
import { createBattlePass } from "./battle-pass-ui.js";
import { createSwap } from "./gear-swap.js";
import { img } from "./icons.js";
import { FILTERS, characters, critValue, keptIds, pieces, rosterOf, sorted, statKey, weapons } from "./inventory.js";
import { SOURCE, recommendedFor } from "./recommended.js";
import { relicCard } from "./relics-ui.js";
import { ROLES } from "./roster-ui.js";
import { bagOf, countWeapons } from "./weapon-list.js";

/** Cards shown at once. A whole bag can hold two thousand pieces. */
const PAGE = 60;
const cap = (s) => s[0].toUpperCase() + s.slice(1);
export const noFilters = () => ({ text: "", rarity: [], element: [], type: [], role: [], slot: [], set: "", main: "", subs: [], any: [], who: "", by: "", level: "", gear: "", order: "level", up: false });

/** The filter bar and its events, shared by the lists here and in gear-swap.js. `f` holds the picked filters. */
export function filterBar({ esc, game, person }) {
  const el = (e) => img(game().icons.element(e), { alt: e, cls: "ic", size: 22 });
  const chips = (f, key, label, items) => (items.length > 1 ? `<div class="fg" role="group" aria-label="${esc(label)}"><button data-inv="any" data-key="${key}" class="${f[key].length ? "" : "on"}" aria-pressed="${!f[key].length}" title="Any ${esc(label.toLowerCase())}">✱</button>
    ${items.map(([v, html, name]) => `<button data-inv="pick" data-key="${key}" data-v="${esc(v)}" class="${f[key].includes(v) ? "on" : ""}" aria-pressed="${f[key].includes(v)}" title="${esc(name)}">${html}</button>`).join("")}</div>` : "");
  const list = (f, key, label, items) => `<label class="f"><span>${esc(label)}</span><select data-inv="set" data-key="${key}">${items.map(([v, n]) => `<option value="${esc(v)}" ${String(f[key]) === String(v) ? "selected" : ""}>${esc(n)}</option>`).join("")}</select></label>`;
  const pic = (sources, cls = "ic white", size = 22) => img(sources, { cls, size, name: " " }), statPic = (k) => pic(game().icons.stat(k.replace(/%$/, "")));
  /** A list with pictures, which a select can't show. Items are [value, name, picture]. */
  const drop = (f, key, label, items) => { const now = items.find(([v]) => String(f[key]) === String(v)) || items[0]; return `<div class="f"><span>${esc(label)}</span><details class="inv-drop" name="inv-drop"><summary data-inv="drop" data-key="${key}" aria-label="${esc(`${label}: ${now[1]}`)}">${now[2] || ""}<span>${esc(now[1])}</span></summary>
    <div>${items.map(([v, n, p]) => `<button data-inv="choose" data-key="${key}" data-v="${esc(v)}" class="${v === now[0] ? "on" : ""}" aria-pressed="${v === now[0]}">${p || '<i class="ic"></i>'}<span>${esc(n)}</span></button>`).join("")}</div></details></div>`; };
  const stars = (r) => (game().rarityName && r > 2 ? [r, `<b class="s${r}">${r === 3 ? "B" : game().rarityName(r)}</b>`, `${r === 3 ? "B" : game().rarityName(r)}-Rank`] : [r, `<b class="s${r}">${r}★</b>`, `${r} stars`]);
  const search = (f, what) => `<input type="search" data-inv="text" placeholder="Search ${esc(what)}…" aria-label="Search ${esc(what)}" value="${esc(f.text)}" autocomplete="off">`;
  const order = (f, items) => `<div class="inv-order">${(items.some((x) => x[2]) ? drop : list)(f, "order", "Order by", items)}<button class="btn ghost" data-inv="turn" aria-label="${f.up ? "Order: reversed. Press to turn it around" : "Turn the order around"}" title="Turn the order around">${f.up ? "↑" : "↓"}</button></div>`;
  const kinds = (items) => [...new Set(items)].filter((x) => x !== undefined && x !== null && x !== 0);
  const who = (f) => list(f, "who", "Show", [["", "Worn and spare"], ["worn", "Only worn"], ["spare", "Only spare"]]);

  /** Whose gear to show. `person(id)` gives [name, picture]. */
  const by = (f, all) => {
    const ids = kinds([...all.map((x) => x.owner), f.by || null]), items = ids.map((id) => [id, ...person(id)]).sort((a, b) => a[1].localeCompare(b[1]));
    return items.length ? drop(f, "by", "Equipped by", [["", "Anyone"], ...items]) : "";
  };

  /** Filters for relics, artifacts or Drive Discs. `all` is the whole list, so only stats and sets the player has are offered. `more` are extra orders. */
  function gear(f, all, { slots = true, more = [] } = {}) {
    const g = game(), sets = new Map(), mains = new Set(), subs = new Set();
    for (const r of all) { sets.set(String(r.set), (sets.get(String(r.set)) || 0) + 1); if (r.main) mains.add(statKey(r.main)); for (const s of r.subs || []) subs.add(statKey(s)); }
    if (f.set && !sets.has(f.set)) sets.set(f.set, 0);
    if (f.main) mains.add(f.main);
    for (const k of [...f.subs, ...f.any]) subs.add(k);
    const stats = [...subs].sort((a, b) => a.localeCompare(b));
    return `<div class="inv-filters">${slots ? chips(f, "slot", "Slot", g.gear.slots.slice(1).map((n, i) => [i + 1, `${pic(g.icons.slot(i + 1))} ${esc(n)}`, n])) : ""}${chips(f, "rarity", "Rarity", kinds(all.map((r) => r.rarity)).sort((a, b) => b - a).map(stars))}</div>
      <div class="inv-lists">${drop(f, "set", "Set", [["", "Any set"], ...[...sets].map(([id, n]) => [id, `${g.gear.setName(id)} (${n})`, pic(g.icons.set(id), "pic", 28)]).sort((a, b) => a[1].localeCompare(b[1]))])}
        ${drop(f, "main", "Main stat", [["", "Any main stat"], ...[...mains].sort().map((k) => [k, k, statPic(k)])])}${by(f, all)}${who(f)}
        ${list(f, "level", "Level", [["", "Any level"], ["max", "Fully leveled"], ["part", "Partly leveled"], ["zero", "Level 0"]])}
        ${order(f, [...more, ["level", "Level"], ["set", "Set name"], ["rarity", "Rarity"], ["crit", "CRIT value", statPic("CRIT Rate")], ...stats.map((k) => [`sub:${k}`, `Substat ${k}`, statPic(k)])])}</div>
      ${stats.length ? `<div class="inv-subs" role="group" aria-label="Substats"><span>Substats</span>${stats.map((k) => { const way = f.subs.includes(k) ? "and" : f.any.includes(k) ? "or" : ""; return `<button class="chip ${way}" data-inv="sub" data-v="${esc(k)}" aria-label="${esc(k)}: ${{ and: "must have", or: "one of these", "": "not picked" }[way]}">${statPic(k)}${esc(k)}${way ? `<b>${way.toUpperCase()}</b>` : ""}</button>`; }).join("")}
        <small>Press once for <b class="or">OR</b>, twice for <b class="and">AND</b>. A piece needs every AND, and at least one OR.</small></div>` : ""}`;
  }
  function people(f, all) {
    const g = game();
    return `<div class="inv-filters">${search(f, "characters")}${chips(f, "rarity", "Rarity", g.rarities.map(stars))}${chips(f, "element", "Element", g.elements.map((e) => [e, el(e), e]))}
      ${chips(f, "type", g.typeLabel, g.types.map((t) => [t, img(g.icons.type(t), { alt: t, cls: "ic white", size: 22 }), t]))}${chips(f, "role", "Role", Object.entries(g.roles || ROLES).map(([k, v]) => [k, esc(v), v]))}</div>
      <div class="inv-lists">${list(f, "gear", "Equipment", [["", "Any"], ["full", "Fully equipped"], ["weapon", `No ${g.weapons.label}`], ["pieces", `Missing ${g.relicScan.many}`]])}
        ${order(f, [["level", "Level"], ["rank", g.words.rank], ["rarity", "Rarity"], ["name", "Name"]])}</div>`;
  }
  function arms(f, all, more = []) {
    const g = game();
    return `<div class="inv-filters">${search(f, g.weapons.plural)}${chips(f, "rarity", "Rarity", kinds(all.map((w) => w.rarity)).sort((a, b) => b - a).map(stars))}
      ${chips(f, "type", g.typeLabel, g.types.filter((t) => all.some((w) => w.type === t)).map((t) => [t, img(g.icons.type(t), { alt: t, cls: "ic white", size: 22 }), t]))}</div>
      <div class="inv-lists">${by(f, all)}${who(f)}${order(f, [...more, ["level", "Level"], ["rarity", "Rarity"], ["rank", cap(g.words.weaponRank)], ["name", "Name"], ["count", "Copies"]])}</div>`;
  }
  /** Changes `f` after an event on the bar. Says what to redraw: "all", "list" or nothing. */
  function use(e, f) {
    const t = e.target.closest?.("[data-inv]"), a = t?.dataset.inv, key = t?.dataset.key;
    if (e.type === "input" && a === "text") { f.text = t.value; return "list"; }
    if (e.type === "change" && a === "set") { f[key] = t.value; return "all"; }
    if (e.type !== "click" || !["any", "pick", "turn", "choose", "sub"].includes(a)) return null;
    if (a === "choose") f[key] = t.dataset.v;
    else if (a === "sub") {
      // Off, then OR, then AND, then off again.
      const k = t.dataset.v, was = f.any.includes(k);
      f.any = was ? f.any.filter((x) => x !== k) : f.subs.includes(k) ? f.any : [...f.any, k];
      f.subs = was ? [...f.subs, k] : f.subs.filter((x) => x !== k);
    }
    else if (a === "turn") f.up = !f.up;
    else if (a === "any") f[key] = [];
    else { const v = ["rarity", "slot"].includes(key) ? Number(t.dataset.v) : t.dataset.v; f[key] = f[key].includes(v) ? f[key].filter((x) => x !== v) : [...f[key], v]; }
    return "all";
  }
  const picked = (f) => !!(f.text || f.set || f.main || f.who || f.by || f.level || f.gear || f.rarity.length || f.element.length || f.type.length || f.role.length || f.slot.length || f.subs.length || f.any.length);
  return { gear, people, arms, use, picked };
}
/** Redraws `box` with `html` and puts the focus back on the same control. */
export function redraw(box, html) {
  const on = box.contains(document.activeElement) ? document.activeElement : null, d = on?.dataset;
  box.innerHTML = html;
  // A chosen item's list is closed now, so its button gets the focus.
  if (d?.inv === "choose") box.querySelector(`[data-inv="drop"][data-key="${d.key}"]`)?.focus({ preventScroll: true });
  else if (d?.inv) [...box.querySelectorAll(`[data-inv="${d.inv}"]`)].find((x) => x.dataset.key === d.key && x.dataset.v === d.v && x.dataset.id === d.id)?.focus({ preventScroll: true });
}
/** Complete set effects with the set's number, for its picture: [[id, "4-piece …"]]. */
export function setLines(g, relics) {
  const ids = [...new Set(relics.map((r) => r.set))];
  return g.gear.activeSets(relics).map((text) => [ids.find((id) => text.endsWith(`-piece ${g.gear.setName(id)}`)), text]);
}
/** The highest level of a piece, by its rarity. */
export const topLevel = (gameId) => (r) => r.rarity * (gameId === "genshin" ? 4 : 3);

/** `ctx`: { root, game, esc, state, save, relics, imports, fightOf, charById, wanted } from app.js. */
export function createPage(ctx) {
  const { root, game, esc, state, save, relics, charById } = ctx;
  const bar = filterBar({ esc, game, person: (id) => [nameOf(id), charById(id) ? face(id) : ""] }), filters = {};
  let tab = "characters", limit = PAGE, shownFor = null, person = null, sure = null, guarding = false, others = false;
  const f = () => (filters[`${state.gameId}:${tab}`] ||= noFilters());
  const $ = (s) => root.querySelector(s);
  const roster = () => rosterOf(state, state.gameId);
  const nameOf = (id) => charById(id)?.name || id;
  const swap = createSwap({ ...ctx, bar, back: () => { person = null; render(); }, open: (id) => { person = id; render(); } });

  const pass = createBattlePass({ root: () => $("#inv-pass"), game, esc, saved: () => ({ ...state, bag: bagOf(state) }) });

  const lists = {
    characters: () => characters(roster(), game().characters, others && !guarding),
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

  const face = (id) => img(game().icons.character(charById(id), roster()[id]), { cls: "inv-face", size: 28, name: nameOf(id) });
  const wearer = (id) => `${charById(id) ? face(id) : ""}<button class="link" data-inv="person" data-id="${esc(id)}">${esc(nameOf(id))}</button>`;
  const cards = {
    characters: ({ c, r, weapon: w, pieces: p }) => {
      const g = game(), safe = !!r && keptIds(state, g.id).has(c.id);
      // Someone the player doesn't have opens the character card, which can add them.
      const act = `${r ? `data-inv="${guarding ? "guard" : "person"}"` : 'data-ro="open"'} data-id="${esc(c.id)}" ${guarding ? `aria-pressed="${safe}"` : ""}`;
      if (state.faces) return `<button class="tile r${c.rarity || 5} ${r ? "" : "off"}" ${act}>${img(g.icons.character(c, r), { cls: "pic", size: 96, name: c.name })}
        <span class="marks">${img(g.icons.element(c.element), { alt: c.element, cls: "ic", size: 20 })}${img(g.icons.type(g.typeOf(c)), { alt: g.typeOf(c), cls: "ic white", size: 20 })}</span>
        ${r?.eidolon ? `<span class="eid">${g.words.rankShort}${r.eidolon}</span>` : ""}${safe ? '<span class="used" title="Never take from">🔒</span>' : ""}<span class="nm">${esc(c.name)}</span></button>`;
      if (!r) return `<button class="inv-person off r${c.rarity || 5}" ${act}>${img(g.icons.character(c, r), { cls: "pic", size: 72, name: c.name })}
        <span><b>${esc(c.name)}</b><small>${img(g.icons.element(c.element), { alt: c.element, cls: "ic", size: 18 })} ${esc(g.typeOf(c))}</small><small>You don't have them. Press to add.</small></span></button>`;
      return `<button class="inv-person r${c.rarity || 5}" ${act}>
      ${img(g.icons.character(c, r), { cls: "pic", size: 72, name: c.name })}
      <span><b>${esc(c.name)}</b><small>${img(g.icons.element(c.element), { alt: c.element, cls: "ic", size: 18 })} Level ${r.level} · ${esc(g.words.rankShort)}${r.eidolon || 0}</small>
        <small class="inv-set">${w ? `${img(g.icons.cone(w), { cls: "pic", size: 22, name: " " })}${esc(w.name)}, level ${w.level}, ${esc(g.weapons.rankName(w.rank))}` : `No ${esc(g.weapons.label)}`}</small>
        <small>${p.length} of ${g.gear.slots.length - 1} ${esc(g.relicScan.many)}</small>${setLines(g, p).map(([id, text]) => `<small class="inv-set">${img(g.icons.set(id), { cls: "pic", size: 22, name: " " })}${esc(text)}</small>`).join("")}${safe ? '<small class="inv-safe">🔒 Never take from</small>' : ""}</span></button>`;
    },
    weapons: (w) => { const g = game(); return `<article class="inv-weapon r${w.rarity}">${img(g.icons.cone(w), { cls: "pic", size: 64, name: w.name })}
      <div><b>${esc(w.name)}</b><small>Level ${w.level} · ${esc(g.weapons.rankName(w.rank))}${w.type ? ` · ${img(g.icons.type(w.type), { cls: "ic white", size: 18, name: " " })} ${esc(w.type)}` : ""}</small>
      <small class="inv-by">${w.owner ? `Worn by ${wearer(w.owner)}` : w.worn ? "Worn when you scanned it" : "Spare"}${w.n > 1 ? ` · <b>×${w.n}</b>` : ""}</small></div></article>`; },
    gear: (r) => relicCard(r, game(), `<footer>${r.owner ? `<span class="muted">Worn by</span>${wearer(r.owner)}` : `<span class="${r.worn ? "muted" : "applies"}">${r.worn ? "Worn when you scanned it" : "Spare"}</span>${r.key ? `<button class="link" data-inv="remove" data-id="${esc(r.key)}">${sure === r.key ? "Press again to remove" : "Remove"}</button>` : ""}`}</footer>`, f().by && recommendedFor(state.gameId, f().by) ? { rec: recommendedFor(state.gameId, f().by), who: nameOf(f().by) } : null),
  };
  const GRID = { get characters() { return state.faces ? "tiles" : "inv-people"; }, weapons: "inv-weapons", gear: "relics" };

  function fill(all = lists[tab]()) {
    const most = tab === "characters" ? Infinity : limit;
    const g = game(), now = { ...f(), max: topLevel(state.gameId) }, found = sorted(all.filter((x) => FILTERS[tab](x, now, g)), now.order, now.up, g);
    const count = (list) => (tab === "weapons" ? countWeapons(list) : list.length), n = count(found), of = count(all);
    const crit = now.order === "crit" && tab === "gear", word = { characters: "characters", weapons: g.weapons.plural, gear: g.relicScan.many }[tab];
    $("#inv-count").innerHTML = `<span role="status">${n === of ? "" : `${n} of `}${of} ${esc(word)}${crit ? ". CRIT value is CRIT Rate twice, plus CRIT DMG" : ""}${tab === "gear" && now.by ? `. ${recommendedFor(g.id, now.by) ? `👍 is recommended for ${esc(nameOf(now.by))}. ${esc(SOURCE[g.id])}` : `There are no recommendations for ${esc(nameOf(now.by))} yet`}` : ""}</span>${bar.picked(now) ? '<button class="link" data-inv="clear">Clear filters</button>' : ""}${tab === "characters" ? `<span class="inv-view">${guarding ? "" : `<label><input type="checkbox" data-inv="others" ${others ? "checked" : ""}> Show characters I don't have</label>`}<button class="link" data-inv="faces">${state.faces ? "Show their gear" : "Show pictures only"}</button></span>` : ""}`;
    const empty = { characters: "No characters yet. Import them above, or tick Show characters I don't have and add your own.", weapons: `No ${g.weapons.plural} yet. Your characters' ones come in with an import. A scanner's .json can add spare ones.`, gear: `No ${g.relicScan.many} yet. Your characters' ones come in with an import. Add spare ones above.` }[tab];
    $("#inv-list").innerHTML = `${found.length ? `<div class="${GRID[tab]}">${found.slice(0, most).map((x) => cards[tab](x).replace("</header>", crit ? `</header><p class="inv-crit">CRIT value ${critValue(x).toFixed(1)}</p>` : "</header>")).join("")}</div>` : `<p class="hint">${esc(all.length ? "Nothing matches these filters." : empty)}</p>`}
      ${!all.length && tab !== "characters" && g.importRecords ? '<p><button class="btn" data-action="hoyolab">Import from HoYoLAB</button></p>' : ""}
      ${found.length > most ? `<p><button class="btn ghost" data-inv="more">Show ${Math.min(PAGE, found.length - most)} more</button></p>` : ""}`;
  }
  /** Redraws the tabs, filters and list. */
  function draw() {
    const all = lists[tab]();
    if (tab === "characters") guardBar();
    redraw($("#inv-bar"), all.length ? { characters: bar.people, weapons: bar.arms, gear: bar.gear }[tab](f(), all) : "");
    fill(all);
  }

  /** The mode that picks whose gear is never taken, in one go. */
  function guardBar() {
    const g = game(), n = [...keptIds(state, g.id)].filter((id) => roster()[id]).length, box = $("#inv-guard");
    if (!box) return;
    box.className = `inv-guard ${guarding ? "on" : ""}`;
    redraw(box, guarding ? `<span role="status"><b>Never take from: ${n} picked.</b> Press every ${esc(g.best?.person || "character")} whose gear should stay with them. Gear swaps and the best ${esc(g.relicScan.many)} search leave it alone.</span><button class="btn" data-inv="guarding">Done</button>`
      : `<span>Press a character to see what they wear and what's recommended, and to try other ${esc(g.relicScan.many)} on them.</span><button class="btn ghost" data-inv="guarding">🔒 Never take from${n ? ` (${n})` : "…"}</button>`);
  }

  function render() {
    const g = game(), at = ctx.wanted();
    if (shownFor !== g.id) { shownFor = g.id; person = null; guarding = false; limit = PAGE; }
    if (at?.tab) { tab = at.tab; person = null; limit = PAGE; }
    if (at?.character) { tab = "characters"; person = at.character; }
    if (person && !roster()[person]) person = null;
    if (person) { swap.render(person); return; }
    const n = { characters: Object.keys(roster()).length, weapons: countWeapons(weapons(roster(), state.weapons?.[g.id], g.id)), gear: lists.gear().length };
    root.innerHTML = `<section class="panel" aria-labelledby="h-inv"><h2 id="h-inv">Inventory</h2>
      <div class="tabs inv-tabs" role="tablist">${[["characters", "Characters"], ["weapons", cap(g.weapons.plural)], ["gear", cap(g.relicScan.many)]].map(([id, name]) => `<button role="tab" data-inv="tab" data-id="${id}" class="${id === tab ? "on" : ""}" aria-selected="${id === tab}">${esc(name)} <small>${n[id]}</small></button>`).join("")}</div>
      ${tab === "gear" ? '<div id="relics"></div>' : ""}${tab === "weapons" ? `<p class="hint">These are the ones your characters wear${countWeapons(state.weapons?.[g.id] || []) ? ", and the ones from your scanner's .json" : `. Spare ones come in with a scanner's .json, if it includes them. Import it on the ${esc(cap(g.relicScan.many))} tab`}.</p>` : ""}
      ${tab === "characters" ? `${ctx.imports()}${n.characters ? '<div id="inv-guard"></div>' : ""}` : ""}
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
    if (e.type === "change" && e.target.dataset.inv === "others") { others = e.target.checked; draw(); $('[data-inv="others"]').focus({ preventScroll: true }); return; }
    const t = e.type === "click" && e.target.closest("button[data-inv]");
    if (!t) return;
    const a = t.dataset.inv, id = t.dataset.id;
    if (a === "tab") { tab = id; guarding = false; limit = PAGE; sure = null; render(); $(`[role=tab][data-id=${id}]`).focus(); }
    else if (a === "faces") { state.faces = !state.faces; save(); fill(); $('[data-inv="faces"]').focus({ preventScroll: true }); }
    else if (a === "guarding") { guarding = !guarding; draw(); }
    else if (a === "guard") {
      const k = `${state.gameId}:${id}`;
      if ((state.kept ||= {})[k]) delete state.kept[k]; else state.kept[k] = true;
      save(); guardBar(); fill(); [...root.querySelectorAll('[data-inv="guard"]')].find((x) => x.dataset.id === id)?.focus({ preventScroll: true });
    }
    else if (a === "person") { person = id; render(); scrollTo(0, 0); }
    else if (a === "more") { limit += PAGE; fill(); }
    else if (a === "clear") { filters[`${state.gameId}:${tab}`] = { ...noFilters(), order: f().order, up: f().up }; limit = PAGE; draw(); }
    else if (a === "remove") {
      if (sure !== id) { sure = id; fill(); [...root.querySelectorAll('[data-inv="remove"]')].find((x) => x.dataset.id === id)?.focus({ preventScroll: true }); return; }
      state.relics[state.gameId] = (state.relics[state.gameId] || []).filter((r) => r.key !== id); sure = null; save(); render();
    }
  };
  // The lists with pictures close on a press elsewhere and on Escape.
  const close = () => root.querySelectorAll(".inv-drop[open]").forEach((d) => { d.open = false; });
  document.addEventListener("click", (e) => { if (!e.target.closest?.(".inv-drop")) close(); });
  root.addEventListener("keydown", (e) => { const d = e.key === "Escape" && e.target.closest(".inv-drop[open]"); if (d) { d.open = false; d.querySelector("summary").focus(); } });
  // The character card can correct a level or a stat. This page shows it once the card is closed.
  let corrected = false;
  document.addEventListener("change", (e) => { if (e.target.dataset?.action === "stat") corrected = true; });
  document.querySelector("#character").addEventListener("close", () => { if (corrected && !root.hidden && root.isConnected) render(); corrected = false; });
  for (const type of ["click", "input", "change"]) root.addEventListener(type, act);
  return { render };
}
