// The weapon part of a character card: what they wear, and what each other one
// would change. Light cones, weapons and W-Engines share it. A game takes part with
//   weapons: { label, plural, rankName(n), page(character), icon(weapon), compare }
// page() is an address with a guide, or null. compare({ fight, owned, pause }) gets
// fightOf() from app.js and a Map of weapon id to { rank, level, owner }, and gives
// { reason } or
//   { equipped: { id, name, rarity, rank, level, next: { rank, change } } or null,
//     basis, assumes: [sentences],
//     rows: [{ id, name, rarity, rank, level, owner, group, source, change, teamChange, idle, top: { rank, change }, notes }] }
// Changes are signed shares of the damage with the equipped one. teamChange is the
// squad's. When `change` is the squad's already, ownChange is the character's own. idle is without situational effects. top is at the highest rank.
// group: "owned", "free" (no pulls), "check" (maybe in the bag) or "pull".
import { img } from "./icons.js";

const SHOWN = 3;
const GROUPS = {
  owned: ["You have", ""],
  free: ["Without pulls", ""],
  check: ["Maybe in your bag", "Imports only show ones that someone wears. Pick your copy's level under “I have it” to move it up."],
  pull: ["From pulls", ""],
};
export const signed = (v) => { const n = Math.round(v * 1000) / 10; return n ? `${n > 0 ? "+" : "−"}${Math.abs(n).toFixed(1)}%` : "0%"; };

/** Weapons the player has besides the one `id` wears: worn by others, or ticked by hand. Tests use it. */
export function ownedBy({ state, gameId, id }) {
  const out = new Map(), at = `${gameId}:`;
  const take = (key, w) => { if (!(out.get(key)?.rank >= w.rank)) out.set(key, w); };
  for (const [k, v] of Object.entries(state.roster)) {
    const w = v.gear?.cone || v.gear?.weapon;
    if (k.startsWith(at) && k !== at + id && w?.id) take(String(w.id), { rank: Number(w.rank) || 1, level: w.level, owner: k.slice(at.length) });
  }
  for (const [k, rank] of Object.entries(state.bag || {})) if (k.startsWith(at)) take(k.slice(at.length), { rank });
  return out;
}

/** `ctx`: { state, game, esc, save, charById, fightOf } from app.js. */
export function createWeapons({ state, game, esc, save, charById, fightOf }) {
  let turn = 0, last = null, open = new Set();
  const root = () => document.querySelector("#weapons");
  const pause = () => new Promise((done) => setTimeout(done));

  function html(id) {
    const w = game().weapons, mine = ++turn;
    if (!w) return "";
    last = null; open = new Set();
    // The card is on the page once the caller is done.
    setTimeout(() => { if (mine === turn && root()) compare(); });
    return `<section id="weapons" data-id="${esc(id)}"><h3>Compare ${esc(w.plural)}</h3><div id="weapons-out" role="status"><p class="hint">Comparing ${esc(w.plural)}…</p></div></section>`;
  }

  async function compare() {
    const mine = ++turn, box = root(), id = box.dataset.id, w = game().weapons, out = box.querySelector("#weapons-out");
    const here = () => mine === turn && box.isConnected;
    try {
      const result = await w.compare({ fight: fightOf(id), owned: ownedBy({ state, gameId: state.gameId, id }), pause });
      if (!here()) return;
      last = { result, id }; draw();
    } catch (err) { console.error(err); if (here()) out.innerHTML = '<p class="hint">The comparison failed. Reload the page and try again.</p>'; }
  }

  const tone = (v) => (Math.abs(v) < 0.0005 ? "same" : v > 0 ? "up" : "down");
  const plate = (x, size) => img(game().weapons.icon(x), { cls: `pic r${x.rarity}`, size, name: x.name });

  function row(r) {
    const w = game().weapons, owner = r.owner && (charById(r.owner)?.name || r.owner), bag = state.bag?.[`${state.gameId}:${r.id}`] || 0;
    const about = [owner ? `Worn by ${owner}` : r.group === "owned" ? "In your bag" : r.source, r.level && r.level < (w.maxLevel || 80) ? `level ${r.level} now` : "", ...(r.notes || [])].filter(Boolean).join(" · ");
    const more = [r.ownChange !== undefined ? `Own ${signed(r.ownChange)}` : "", r.teamChange !== undefined ? `Squad ${signed(r.teamChange)}` : "", r.idle !== undefined && Math.abs(r.idle - r.change) >= 0.0005 ? `${signed(r.idle)} effects off` : "", r.top ? `${signed(r.top.change)} at ${w.rankName(r.top.rank)}` : ""].filter(Boolean);
    return `<li>${plate(r, 44)}<div class="wn"><b>${esc(r.name)} <i>${esc(w.rankName(r.rank))}</i></b><small>${esc(about)}</small>
        ${owner ? "" : `<label>I have it <select data-weapon="${esc(r.id)}" aria-label="I have ${esc(r.name)}"><option value="0">No</option>${[1, 2, 3, 4, 5].map((n) => `<option value="${n}" ${n === bag ? "selected" : ""}>${esc(w.rankName(n))}</option>`).join("")}</select></label>`}</div>
      <div class="wv"><b class="${tone(r.change)}">${signed(r.change)}</b>${more.map((t) => `<small>${esc(t)}</small>`).join("")}</div></li>`;
  }

  function draw() {
    const w = game().weapons, { result: r, id } = last, out = root().querySelector("#weapons-out");
    const page = w.page?.(charById(id)), link = page ? `<p class="hint">See also <a href="${esc(page)}" target="_blank" rel="noopener">Prydwen's guide</a>. These numbers don't come from there.</p>` : "";
    if (r.reason) { out.innerHTML = `<p class="hint">${esc(r.reason)}</p>${link}`; return; }
    const e = r.equipped;
    const now = e ? `<div class="wnow">${plate(e, 56)}<div><small>Equipped</small><b>${esc(e.name)} <i>${esc(w.rankName(e.rank))}</i></b><span>Level ${esc(e.level)}${e.next ? ` · ${signed(e.next.change)} at ${esc(w.rankName(e.next.rank))}, with another copy` : ""}</span></div></div>`
      : `<p class="alert">No ${esc(w.label)} is equipped, so the changes are against wearing none.</p>`;
    const groups = Object.entries(GROUPS).map(([key, [title, note]]) => {
      const all = r.rows.filter((x) => x.group === key);
      if (!all.length) return "";
      const shown = open.has(key) ? all : all.slice(0, SHOWN);
      return `<h4>${title}</h4>${note ? `<p class="hint">${note}</p>` : ""}<ul class="wlist">${shown.map(row).join("")}</ul>${all.length > SHOWN ? `<button class="link" data-weapons="${key}">${open.has(key) ? "Show fewer" : `Show all ${all.length}`}</button>` : ""}`;
    }).join("");
    out.innerHTML = `${now}<p>${esc(r.basis)}</p>${groups}
      <details><summary>What these numbers assume</summary><ul class="wassume">${r.assumes.map((t) => `<li>${esc(t)}</li>`).join("")}</ul></details>${link}`;
  }

  document.addEventListener("click", (e) => {
    const key = e.target.closest?.("button[data-weapons]")?.dataset.weapons;
    if (!key || !last) return;
    if (open.has(key)) open.delete(key); else open.add(key);
    draw();
    root().querySelector(`[data-weapons="${key}"]`)?.focus();
  });
  document.addEventListener("change", (e) => {
    const id = e.target.dataset?.weapon;
    if (!id) return;
    const rank = Number(e.target.value), key = `${state.gameId}:${id}`;
    state.bag ||= {};
    if (rank) state.bag[key] = rank; else delete state.bag[key];
    save(); compare();
  });
  return { html };
}
