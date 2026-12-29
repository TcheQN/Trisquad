// The gear screen of the inventory page. It shows what one character wears, and lets the player try other
// weapons and pieces from their inventory. The planner can't change anything in the game, so this makes a plan:
// saved as state.tryOn["game:id"] = { weapon, slots: { 1: relic } }, with a list of what to swap in the game.
import { WORDS, sameAs } from "./best-relics-ui.js";
import { img } from "./icons.js";
import { FILTERS, pieces, rosterOf, sorted, weapons } from "./inventory.js";
import { topLevel, redraw } from "./inventory-ui.js";
import { relicCard } from "./relics-ui.js";

const PAGE = 40;
const sameWeapon = (a, b) => !!a && !!b && String(a.id) === String(b.id) && a.level === b.level && a.rank === b.rank;

/** What the character would wear: { weapon, relics } from their gear and a plan. */
export function wearing(gear, plan) {
  const slots = plan?.slots || {}, relics = (gear?.relics || []).filter((r) => !slots[r.slot]);
  return { weapon: plan?.weapon || gear?.cone || gear?.weapon || null, relics: [...relics, ...Object.values(slots)].sort((a, b) => a.slot - b.slot) };
}
/** The plan without what the character wears by now, or null when nothing is left. */
export function openPlan(gear, plan) {
  if (!plan) return null;
  const worn = new Set((gear?.relics || []).map(sameAs)), now = gear?.cone || gear?.weapon;
  const slots = Object.fromEntries(Object.entries(plan.slots || {}).filter(([, r]) => !worn.has(sameAs(r)))), weapon = plan.weapon && !sameWeapon(plan.weapon, now) ? plan.weapon : null;
  return weapon || Object.keys(slots).length ? { ...(weapon ? { weapon } : {}), slots } : null;
}

/** `ctx`: { root, game, esc, state, save, fightOf, charById, bar, back, open }. `bar` is inventory-ui.js's filterBar(). */
export function createSwap({ root, game, esc, state, save, fightOf, charById, bar, back, open }) {
  let id = null, slot = 1, limit = PAGE, turn = 0, scores = new Map(), failed = false;
  const filters = {};
  const fresh = () => ({ text: "", rarity: [], element: [], type: [], slot: [], set: "", main: "", subs: [], who: "", level: "", gear: "", order: "damage", up: false });
  const f = () => (filters[`${state.gameId}:${slot ? "gear" : "weapon"}`] ||= fresh());
  const $ = (s) => root.querySelector(s), words = () => ({ ...WORDS, ...game().best }), key = () => `${state.gameId}:${id}`;
  const roster = () => rosterOf(state, state.gameId), gear = () => roster()[id]?.gear || null;
  const nameOf = (x) => charById(x)?.name || x, fmt = (n) => Math.round(n).toLocaleString("en-US");
  const plan = () => openPlan(gear(), state.tryOn?.[key()]);
  function setPlan(p) { const left = openPlan(gear(), p); if (left) (state.tryOn ||= {})[key()] = left; else delete state.tryOn?.[key()]; save(); }
  const label = (x) => (x.owner === id ? "Wearing now" : x.owner ? `Worn by ${nameOf(x.owner)}` : x.worn ? "Worn when you scanned it" : "Spare");
  const typeOf = (w) => w.type || (game().formulas?.cones && game().formulas.ready() ? game().formulas.cones().find((c) => String(c.id) === String(w.id))?.path : undefined);

  /** Damage and stats for a weapon and relics, or null when the formulas can't tell. */
  let benches = new Map();
  function measure({ weapon, relics }) {
    const g = game(), at = JSON.stringify(weapon && [weapon.id, weapon.level, weapon.rank]);
    if (!benches.has(at)) {
      const { member, others, target, targetName, team, bonuses, assumed } = fightOf(id), field = state.gameId === "hsr" ? "cone" : "weapon";
      const bench = g.formulas.relicBench({ ...member, gear: { ...member.gear, [field]: weapon, relics: member.gear?.relics || [] } }, others, target, team, bonuses);
      benches.set(at, bench && { bench, member, others, targetName, assumed });
    }
    const b = benches.get(at);
    if (!b) return null;
    const worn = relics.length ? g.formulas.relicsFor(relics) : [];
    return { ...b, damage: b.bench.ranks && !b.bench.alone ? b.bench.score(worn).combo : null, stats: b.bench.stats(worn) };
  }
  const tryIt = (look) => { try { return measure(look); } catch (err) { console.error(err); return null; } };

  function candidates() {
    if (slot) return pieces(roster(), state.relics[state.gameId] || []).filter((r) => r.slot === slot);
    const type = game().typeOf(charById(id));
    // A weapon of another type can't be used, or does nothing special. Without a known type it stays in the list.
    return weapons(roster(), state.weapons?.[state.gameId], state.gameId).filter((w) => { const t = typeOf(w); return !t || t === type; })
      // Someone else's copy of what this character wears would change nothing.
      .filter((w) => w.owner === id || !sameWeapon(w, wearing(gear()).weapon));
  }
  const keyOf = (x) => (slot ? sameAs(x) : [x.id, x.level, x.rank, x.owner || ""].join()), isOn = (x, look) => (slot ? look.relics.some((r) => r.slot === slot && sameAs(r) === sameAs(x)) : sameWeapon(x, look.weapon) && (x.owner || null) === (plan()?.weapon ? look.weapon.owner || null : id));
  const putOn = (x, p) => (slot ? { ...p, slots: { ...p?.slots, [slot]: x } } : { ...p, slots: p?.slots || {}, weapon: { id: x.id, name: x.name, level: x.level, rank: x.rank, rarity: x.rarity, owner: x.owner } });

  /** Rates every candidate in small steps, so the page stays usable. */
  async function rate() {
    const mine = ++turn, g = game(), who = id, at = slot, here = () => mine === turn && id === who && slot === at && root.isConnected && g === game() && !!$("#sw-list");
    scores = new Map();
    try { await g.formulas.load(); } catch (err) { console.error(err); failed = true; if (here()) { side(); list(); } return; }
    if (!here()) return;
    side(); draw();
    const base = tryIt(wearing(gear(), plan()));
    if (base?.damage == null) return;
    let last = performance.now();
    const p = plan(), found = new Map();
    for (const x of candidates()) {
      const r = tryIt(wearing(gear(), putOn(x, p)));
      if (r?.damage != null) found.set(keyOf(x), r.damage / (base.damage || 1) - 1);
      if (performance.now() - last > 30) { await new Promise((ok) => setTimeout(ok)); if (!here()) return; last = performance.now(); }
    }
    scores = found; draw();
  }

  /** The left side: what they would wear, the stats and the swaps to make. */
  function side() {
    const g = game(), p = plan(), look = wearing(gear(), p), now = wearing(gear()), ready = g.formulas.ready(), w = words();
    const a = ready ? tryIt(now) : null, b = ready && p ? tryIt(look) : a, gain = a?.damage && b?.damage != null ? b.damage / a.damage - 1 : null;
    const row = (n, x, name, line, pic, level) => `<button class="sw-slot ${n === slot ? "on" : ""} ${(n ? p?.slots?.[n] : p?.weapon) ? "new" : ""}" data-inv="slot" data-id="${n}" aria-pressed="${n === slot}">
      ${x ? img(pic, { cls: "pic", size: 44, name }) : '<span class="pic noimg" aria-hidden="true">+</span>'}<span><b>${esc(name)}</b><small>${esc(line)}</small></span><em>${esc(level)}</em></button>`;
    const stats = b ? w.shown(b.stats, b.member).map((k) => { const v = w.text(k, b.stats[k]), was = w.text(k, a?.stats?.[k] ?? b.stats[k]); return `<li><span>${esc(k.replace(/ Boost$/, "").replace("Energy Regeneration Rate", "Energy Regen"))}</span><b class="${v === was ? "" : b.stats[k] > a.stats[k] ? "up" : "down"}">${v === was ? v : `<small>${was} →</small> ${v}`}</b></li>`; }).join("") : "";
    const steps = p && [p.weapon && [p.weapon, p.weapon.name, g.weapons.label], ...Object.values(p.slots).map((r) => [r, `${g.gear.slots[r.slot]}: ${g.gear.setName(r.set)}, ${r.main?.join(" ") || ""}`])].filter(Boolean);
    const note = failed ? "The damage formulas could not be loaded, so only the lists work. Reload to try again." : !ready ? "Loading the damage formulas…" : !b ? "The damage formulas can't rate this character yet." : !b.bench.ranks ? `${nameOf(id)} helps the squad more than they deal damage, so only their stats are compared.` : b.bench.alone ? w.alone(nameOf(id)) : "";
    redraw($("#sw-side"), `${row(0, look.weapon, look.weapon?.name || `No ${g.weapons.label}`, look.weapon ? `${g.weapons.rankName(look.weapon.rank)}` : "Press to choose one", look.weapon && g.icons.cone(look.weapon), look.weapon ? `Lv. ${look.weapon.level}` : "")}
      ${g.gear.slots.slice(1).map((name, i) => { const r = look.relics.find((x) => x.slot === i + 1); return row(i + 1, r, r ? `${name}: ${r.main?.join(" ") || ""}` : name, r ? g.gear.setName(r.set) : "Empty", r && g.icons.relic(r), r ? `+${r.level}` : ""); }).join("")}
      ${look.relics.length ? `<p class="sets">${g.gear.activeSets(look.relics).map((s) => `<span>${esc(s)}</span>`).join("")}</p>` : ""}
      ${b?.damage != null ? `<p class="sw-damage">${gain !== null && p ? `<b class="${gain >= 0 ? "up" : "down"}">${gain >= 0 ? "+" : "−"}${Math.abs(gain * 100).toFixed(1)}%</b> ${b.bench.whole ? "squad damage" : "damage"}, ${fmt(a.damage)} → ${fmt(b.damage)}` : `${b.bench.whole ? "Squad damage" : "Damage"} in one rotation: <b>${fmt(b.damage)}</b>`}<small>Against ${esc(b.targetName)}${b.others.length ? `, with ${esc(b.others.map((m) => m.name).join(", "))}` : ", without teammates"}</small></p>` : ""}
      ${note ? `<p class="hint">${esc(note)}</p>` : ""}
      ${stats ? `<ul class="sw-stats">${stats}</ul><p class="hint">Without the squad's buffs.</p>` : ""}
      ${steps ? `<div class="sw-plan"><h3>To swap in the game</h3><ul>${steps.map(([x, text]) => `<li><b>${esc(text)}</b><small>${esc(label(x))}</small></li>`).join("")}</ul><p class="hint">This plan is saved here only. Your squads keep counting what's worn until you swap in the game and import again.</p><button class="btn ghost" data-inv="undo-all">Undo all</button></div>` : ""}`);
  }

  function list() {
    const g = game(), p = plan(), look = wearing(gear(), p), all = candidates(), rated = scores.size > 0, now = { ...f(), max: topLevel(state.gameId) };
    let found = all.filter((x) => FILTERS[slot ? "gear" : "weapons"](x, now, g));
    if (now.order !== "damage" || !rated) found = sorted(found, now.order === "damage" ? "level" : now.order, now.up, g);
    else { const v = (x) => scores.get(keyOf(x)) ?? -9; found = sorted(found, "level", false, g).sort((a, b) => (now.up ? -1 : 1) * (v(b) - v(a))); }
    const foot = (x) => {
      const on = isOn(x, look), s = scores.get(keyOf(x)), mark = on ? '<b class="sw-on">On now</b>' : s === undefined ? "" : `<b class="${s >= 0.0005 ? "up" : s <= -0.0005 ? "down" : "muted"}">${Math.abs(s) < 0.0005 ? "Same damage" : `${s > 0 ? "+" : "−"}${Math.abs(s * 100).toFixed(1)}%`}</b>`;
      return `<footer class="sw-foot"><span class="${x.owner || x.worn ? "muted" : "applies"}">${esc(label(x))}</span>${mark}${on ? "" : `<button class="btn ghost" data-inv="wear" data-id="${esc(keyOf(x))}">Try on</button>`}</footer>`;
    };
    const card = (x) => (slot ? relicCard(x, g, foot(x)) : `<article class="relic r${x.rarity}"><header>${img(g.icons.cone(x), { cls: "pic", size: 44, name: x.name })}<div><b>${esc(x.name)}</b><span>${esc(g.weapons.rankName(x.rank))}${x.n > 1 ? `, ×${x.n}` : ""}</span></div><em>Lv. ${x.level}</em></header>${foot(x)}</article>`);
    $("#sw-count").innerHTML = `<span role="status">${found.length === all.length ? "" : `${found.length} of `}${all.length} to choose from${rated ? `. The percentages are against what's on now` : ""}</span>${bar.picked(now) ? '<button class="link" data-inv="clear">Clear filters</button>' : ""}`;
    $("#sw-list").innerHTML = `${found.length ? `<div class="relics">${found.slice(0, limit).map(card).join("")}</div>` : `<p class="hint">${all.length ? "Nothing matches these filters." : `You have none for this place yet. Add spare ones on the ${esc(g.relicScan.many)} tab.`}</p>`}${found.length > limit ? `<p><button class="btn ghost" data-inv="more">Show ${Math.min(PAGE, found.length - limit)} more</button></p>` : ""}`;
  }
  function draw() {
    const all = candidates(), more = [["damage", "Damage"]], b = $("#sw-bar"), name = slot ? game().gear.slots[slot] : game().weapons.label;
    $("#sw-title").textContent = `Your inventory: ${name}`;
    redraw(b, slot ? bar.gear(f(), all, { slots: false, more }) : bar.arms(f(), all, more));
    list();
  }

  function render(who) {
    if (id !== who) { id = who; slot = 1; limit = PAGE; }
    const g = game(), c = charById(id), r = roster()[id], people = Object.keys(roster()).filter(charById).sort((a, b) => nameOf(a).localeCompare(nameOf(b)));
    benches = new Map(); scores = new Map();
    if (state.tryOn?.[key()]) setPlan(state.tryOn[key()]);
    root.innerHTML = `<section class="panel sw" aria-labelledby="h-sw">
      <div class="sw-top"><button class="btn ghost" data-inv="back">← All characters</button>
        <label class="f"><span>Character</span><select data-inv="who">${people.map((x) => `<option value="${esc(x)}" ${x === id ? "selected" : ""}>${esc(nameOf(x))}</option>`).join("")}</select></label>
        <button class="btn ghost" data-ro="open" data-id="${esc(id)}">Full details</button></div>
      <div class="sw-head r${c.rarity || 5}">${img(g.icons.character(c, r), { cls: "pic", size: 80, name: c.name })}<div><h2 id="h-sw">${esc(c.name)}</h2><p>${img(g.icons.element(c.element), { cls: "ic", size: 20, name: " " })} ${esc(c.element)} · ${esc(g.typeOf(c))} · Level ${r.level} · ${esc(g.words.rankShort)}${r.eidolon || 0}</p></div></div>
      <div class="sw-grid"><div id="sw-side"></div><div class="sw-inv"><h3 id="sw-title"></h3><div id="sw-bar"></div><div class="count" id="sw-count"></div><div id="sw-list"></div></div></div></section>`;
    side(); draw(); rate();
  }

  function act(e) {
    const t = e.target.closest?.("[data-inv]"), a = t?.dataset.inv;
    if (e.type === "change" && a === "who") { open(t.value); root.querySelector('[data-inv="who"]').focus(); return; }
    const change = bar.use(e, f());
    if (change) { limit = PAGE; change === "all" ? draw() : list(); return; }
    if (e.type !== "click" || !t) return;
    if (a === "back") back();
    else if (a === "slot") { slot = Number(t.dataset.id); limit = PAGE; scores = new Map(); side(); draw(); rate(); if (innerWidth < 900) $("#sw-title").scrollIntoView(); }
    else if (a === "more") { limit += PAGE; list(); }
    else if (a === "clear") { filters[`${state.gameId}:${slot ? "gear" : "weapon"}`] = { ...fresh(), order: f().order, up: f().up }; limit = PAGE; draw(); }
    else if (a === "undo-all") { setPlan(null); rate(); side(); draw(); }
    else if (a === "wear") {
      const x = candidates().find((y) => keyOf(y) === t.dataset.id);
      if (!x) return;
      setPlan(putOn(x, plan())); rate(); side(); draw();
    }
  }
  return { render, act };
}
