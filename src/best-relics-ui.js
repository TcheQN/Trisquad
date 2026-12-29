// "Best relics" on a character card: the most damage from relics the player has.
// A game's `best` holds its own words and stats, see WORDS.
import { relicCard } from "./relics-ui.js";

export const WORDS = {
  one: "relic", many: "relics", person: "character", who: { free: "Spare ones and those of characters outside my squads", all: "All my relics", spare: "Only spare relics" },
  /** What the result keeps when the player wants it to: the box's label, and score() as a floor. */
  keep: "SPD and Energy Regen", floor: ({ speed, energy }) => ({ speed, energy }),
  empty: "Import from HoYoLAB or add spare ones first.",
  helper: (name) => `${name} helps the squad more than they deal damage, so ranking their relics by damage would mislead you. Try this on your damage dealers.`,
  /** The stats to compare, and how to write one. */
  shown: (stats, member) => Object.keys(stats).filter((k) => !/%$/.test(k) && (!/ DMG Boost$/.test(k) || k.startsWith(member.element))),
  text: (k, v) => (["HP", "ATK", "DEF"].includes(k) ? Math.round(v).toLocaleString("en-US") : k === "SPD" ? v.toFixed(1) : `${(v * 100).toFixed(1)}%`),
  note: "",
};
// A screenshot of a worn relic is the same relic, so equal ones count once. One source writes 14%, another 14.0%.
const plain = (s) => s && `${s[0]} ${String(s[1]).replace(/\.0+(?=%|$)/, "")}`;
export const sameAs = (r) => JSON.stringify([r.set, r.slot, plain(r.main), (r.subs || []).map(plain).sort()]);

/**
 * Every relic that may be used for `id`, with who wears it: [{ ...relic, owner }]. `kept` are the
 * characters whose relics the player never wants taken. Tests use it.
 */
export function relicPool({ id, who, roster, spare, busy, kept = new Set() }) {
  const out = new Map(), take = (r, owner) => { const k = sameAs(r); if (r.main && !out.has(k)) out.set(k, { ...r, owner }); };
  const blocked = new Set();
  for (const r of roster[id]?.gear?.relics || []) take(r, id);
  for (const [other, entry] of Object.entries(roster)) {
    if (other === id) continue;
    for (const r of entry.gear?.relics || []) if (!kept.has(other) && (who === "all" || (who === "free" && !busy.has(other)))) take(r, other); else blocked.add(sameAs(r));
  }
  for (const r of spare) if (!blocked.has(sameAs(r)) && !(who === "spare" && r.worn)) take(r, null);
  return [...out.values()];
}

const list = (names) => (names.length > 2 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names.join(" and "));

/** `ctx`: { state, game, esc, save, charById, fightOf, busy } from app.js. */
export function createBestRelics({ state, game, esc, save, charById, fightOf, busy }) {
  const opts = { who: "free", keep: true };
  let turn = 0;
  const root = () => document.querySelector("#best"), words = () => ({ ...WORDS, ...game().best });
  const rosterOf = () => Object.fromEntries(Object.entries(state.roster).filter(([k]) => k.startsWith(`${state.gameId}:`)).map(([k, v]) => [k.slice(state.gameId.length + 1), v]));

  /** Characters of this game whose relics the search leaves alone. Saved as state.kept: { "game:id": true }. */
  const keptIds = () => new Set(Object.keys(state.kept ||= {}).filter((k) => k.startsWith(`${state.gameId}:`)).map((k) => k.slice(state.gameId.length + 1)));
  const nameOf = (id) => charById(id)?.name || id, byName = (a, b) => nameOf(a).localeCompare(nameOf(b));
  function keptHtml(id) {
    const w = words(), kept = keptIds(), roster = rosterOf(), more = Object.keys(roster).filter((x) => x !== id && !kept.has(x) && roster[x].gear?.relics?.length).sort(byName), shown = [...kept].filter((x) => x !== id).sort(byName);
    return `<div class="best-kept"><label class="f" for="best-kept"><span>Never take ${esc(w.many)} from</span><select id="best-kept" data-best="protect" ${more.length ? "" : "disabled"}><option value="">Add ${/^[aeiou]/.test(w.person) ? "an" : "a"} ${esc(w.person)}…</option>${more.map((x) => `<option value="${esc(x)}">${esc(nameOf(x))}</option>`).join("")}</select></label>
      ${shown.length ? `<div class="kept-list">${shown.map((x) => `<button class="chip on" data-best="release" data-id="${esc(x)}" aria-label="Allow taking from ${esc(nameOf(x))} again">${esc(nameOf(x))} <span aria-hidden="true">✕</span></button>`).join("")}</div>` : ""}</div>`;
  }
  /** Protects a character or takes that back, and drops the result, which may use their relics. */
  function protect(id, on) {
    if (on) (state.kept ||= {})[`${state.gameId}:${id}`] = true; else delete state.kept?.[`${state.gameId}:${id}`];
    save(); turn++;
    root().querySelector(".best-kept").outerHTML = keptHtml(root().dataset.id);
    root().querySelector("#best-out").innerHTML = ""; root().querySelector("[data-best=find]").disabled = false;
  }

  /** The controls, placed in the card. Results from an earlier look are dropped. */
  function html(id) {
    turn++;
    if (!game().findBest) return "";
    const w = words();
    if (!w.who[opts.who]) opts.who = "free";
    return `<section id="best" data-id="${esc(id)}"><h3>Best ${esc(w.many)}</h3>
      <div class="best-opts"><label class="f" for="best-who"><span>${esc(w.many[0].toUpperCase() + w.many.slice(1))} to choose from</span><select id="best-who" data-best="who">${Object.entries(w.who).map(([k, n]) => `<option value="${k}" ${k === opts.who ? "selected" : ""}>${esc(n)}</option>`).join("")}</select></label>
      <label class="f chk" for="best-keep"><input type="checkbox" id="best-keep" data-best="keep" ${opts.keep ? "checked" : ""}><span>Keep at least the current ${esc(w.keep)}</span></label>
      ${keptHtml(id)}
      <button class="btn" data-best="find">Find the best ${esc(w.many)}</button></div>
      <div id="best-out" role="status"></div></section>`;
  }

  async function find() {
    const mine = ++turn, box = root(), id = box.dataset.id, g = game(), w = words(), out = () => box.querySelector("#best-out"), here = () => mine === turn && box.isConnected;
    const button = box.querySelector("[data-best=find]");
    const say = (text) => { out().innerHTML = `<p class="hint">${text}</p>`; };
    button.disabled = true; say(`Trying your ${esc(w.many)}…`);
    const pause = () => new Promise((done) => setTimeout(done));
    try {
      await g.formulas.load(); await pause();
      if (!here()) return;
      const { member, others, target, targetName, team, bonuses, assumed } = fightOf(id);
      const bench = g.formulas.relicBench(member, others, target, team, bonuses);
      if (!bench) { say("The damage formulas don't cover this character yet."); return; }
      if (!bench.ranks) { say(esc(w.helper(member.name))); return; }
      if (bench.alone) { say(esc(w.alone(member.name))); return; }
      // Teammates keep what they wear, also when nobody picked them.
      const taken = new Set([...busy(), ...(assumed ? others.map((m) => m.id) : [])]);
      const ready = (r) => ({ ...r, engine: g.formulas.relicsFor([r])[0] });
      const pool = relicPool({ id, who: opts.who, roster: rosterOf(), spare: state.relics[state.gameId] || [], busy: taken, kept: keptIds() }).filter((r) => r.slot >= 1 && r.slot < g.gear.slots.length).map(ready);
      const worn = pool.filter((r) => r.owner === id), now = bench.score(worn.map((r) => r.engine));
      const best = await g.findBest({ bench, pool, worn, floor: opts.keep ? w.floor(now) : {}, pause });
      if (!here()) return;
      if (!best) { say(pool.length ? `No mix of these ${esc(w.many)} keeps the current ${esc(w.keep)}.` : `There are no ${esc(w.many)} to choose from. ${esc(w.empty)}`); return; }
      show({ out: out(), g, member, others, assumed, targetName, worn, now, best, bench, count: pool.length, w, lost: [...new Set(pool.filter((r) => r.engine.set === null).map((r) => r.set))] });
    } catch (err) { console.error(err); if (here()) say("The search failed. Reload the page and try again."); }
    finally { if (box.isConnected) button.disabled = false; }
  }

  function show({ out, g, member, others, assumed, targetName, worn, now, best, bench, count, w, lost }) {
    const slots = g.gear.slots.length - 1; // the list starts with an empty one
    const fmt = (n) => Math.round(n).toLocaleString("en-US"), gain = now.combo ? best.combo / now.combo - 1 : null;
    const moved = best.relics.filter((r) => r.owner !== member.id), same = !moved.length || (gain !== null && gain < 0.0005);
    const against = `against ${esc(targetName)}${others.length ? `, with ${esc(list(others.map((m) => m.name)))}` : ", without teammates"}`, whole = bench.whole ? "squad damage" : "damage";
    const usual = assumed ? `<p class="hint">${esc(w.assumed(member.name, others.map((m) => m.name)))}</p>` : "";
    const from = bench.stats(worn.map((r) => r.engine)), to = bench.stats(best.relics.map((r) => r.engine));
    const changed = w.shown(to, member).filter((k) => w.text(k, from[k]) !== w.text(k, to[k]));
    const after = bench.score(best.relics.map((r) => r.engine)), other = !others.length || worn.length < slots ? null : bench.whole ? now.own && after.own / now.own - 1 : now.squad && after.squad / now.squad - 1;
    const missing = lost.length ? `<p class="hint">Not counted, because the formulas don't have ${lost.length > 1 ? "them" : "it"} yet: the set effect${lost.length > 1 ? "s" : ""} of ${lost.map((s) => esc(g.gear.setName(s))).join(" and ")}.</p>` : "";
    const label = (r) => (r.owner === member.id ? "Already on" : r.owner ? `Worn by ${charById(r.owner)?.name || r.owner}` : r.worn ? "Worn when you scanned it" : "Spare");
    out.innerHTML = same ? `<p class="applies">Nothing among these ${count} ${esc(count === 1 ? w.one : w.many)} beats what ${esc(member.name)} wears now, ${against}.</p>${usual}${missing}`
      : `<p class="best-gain"><b>${gain === null || worn.length < slots ? fmt(best.combo) : `+${(gain * 100).toFixed(1)}%`}</b> ${gain === null || worn.length < slots ? whole : `${whole}, from ${fmt(now.combo)} to ${fmt(best.combo)},`} in one rotation ${against}. The best mix found among ${count} ${esc(count === 1 ? w.one : w.many)}.${other === null ? "" : ` ${bench.whole ? `${esc(member.name)}'s own` : "The whole squad's"} damage changes by ${other < 0 ? "−" : "+"}${Math.abs(other * 100).toFixed(1)}%.`}</p>${usual}
        <p class="sets">${g.gear.activeSets(best.relics).map((s) => `<span>${esc(s)}</span>`).join("")}</p>
        ${worn.length ? `<p class="hint">${changed.map((k) => `${esc(k.replace(/ Boost$/, "").replace("Energy Regeneration Rate", "Energy Regen"))} ${w.text(k, from[k])} → <b>${w.text(k, to[k])}</b>`).join(" · ")}</p>` : ""}
        <div class="relics">${best.relics.map((r) => relicCard(r, g, `<footer><span class="${r.owner === member.id ? "muted" : "applies"}">${esc(label(r))}</span>${r.owner && r.owner !== member.id ? `<button class="link" data-best="keep-theirs" data-id="${esc(r.owner)}">Never take from ${esc(nameOf(r.owner))}</button>` : ""}</footer>`)).join("")}</div>
        <p class="hint">Swap them in the game, then update your characters from HoYoLAB. ${esc(w.many[0].toUpperCase() + w.many.slice(1))} count at the level they have now. The stats above are without the squad's buffs.${w.note ? ` ${esc(w.note)}` : ""}</p>${missing}`;
  }

  document.addEventListener("click", (e) => {
    const b = e.target.closest?.("button[data-best]"), a = b?.dataset.best;
    if (a === "find") find();
    else if (a === "release") { protect(b.dataset.id, false); root().querySelector("#best-kept").focus(); }
    else if (a === "keep-theirs") { protect(b.dataset.id, true); find(); root().querySelector("#best-kept").focus({ preventScroll: true }); }
  });
  document.addEventListener("change", (e) => {
    const a = e.target.dataset?.best;
    if (a === "protect") { if (e.target.value) { protect(e.target.value, true); root().querySelector("#best-kept").focus(); } return; }
    if (a === "who") opts.who = e.target.value; else if (a === "keep") opts.keep = e.target.checked; else return;
    turn++; root().querySelector("#best-out").innerHTML = ""; root().querySelector("[data-best=find]").disabled = false;
  });
  return { html };
}
