// The "Relics" panel: relics the player added from screenshots, saved in this browser.
import { img } from "./icons.js";

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const SLOT = { Head: 1, Hands: 2, Body: 3, Feet: 4, "Planar Sphere": 5, "Link Rope": 6 };
const short = (name) => ({ "Energy Regeneration Rate": "Energy Regen", "Outgoing Healing Boost": "Healing Boost" }[name] || name.replace(/ DMG Boost$/, " DMG"));
const stat = (s) => [short(s.name), s.percent ? `${s.value.toFixed(1)}%` : String(s.value)];

/** A relic from the reader, in the shape games/hsr/gear.js describes. */
export const fromScan = (r, key) => ({
  key, set: Number(r.setId), slot: SLOT[r.slot], name: r.name, level: r.level, rarity: r.rarity, worn: !!r.equipped,
  main: stat(r.main), subs: r.subs.map((s) => [...stat(s), 1]), ...(r.preview?.length ? { locked: r.preview.map(stat) } : {}),
});

/** One relic as a card. `foot` is extra HTML at the end. */
export function relicCard(r, g, foot = "") {
  const line = ([name, value, rolls], cls = "") => `<li class="${cls}">${img(g.icons.stat(name), { cls: "ic white", size: 18, name: " " })}<span>${esc(name)}</span><b>${esc(value)}</b>${rolls > 1 ? `<small title="Upgraded ${rolls - 1} times">+${rolls - 1}</small>` : ""}</li>`;
  return `<article class="relic"><header>${img(g.icons.relic(r), { cls: "pic", size: 44, name: g.gear.setName(r.set) })}
    <div><b>${esc(g.gear.slots[r.slot] || "Relic")}</b><span>${esc(g.gear.setName(r.set))}</span></div><em>+${r.level}</em></header>
    <ul>${r.main ? line(r.main, "main") : ""}${r.subs.map((s) => line(s)).join("")}${(r.locked || []).map((s) => line(s, "locked")).join("")}</ul>${foot}</article>`;
}

/** `ctx`: { state, game, save } from app.js. */
export function createRelics({ state, game, save }) {
  const root = () => document.querySelector("#relics");
  let slot = 0, scanner = null, message = "", confirm = false;
  const list = () => (state.relics[state.gameId] ||= []);

  function render() {
    root().parentElement.hidden = !game().relicScan;
    if (!game().relicScan) return;
    const g = game(), all = list(), shown = all.filter((r) => !slot || r.slot === slot);
    root().innerHTML = `<div class="hoyo"><div><b>Spare relics</b><span>Relics nobody wears aren't on HoYoLAB. Take screenshots of them yourself, and the planner reads the pictures.</span></div>
        <button class="btn" data-rl="scan">Add relics from screenshots</button></div>
      <p class="hint" role="status">${esc(message)}</p>
      ${all.length ? `<div class="filters"><div class="fg" role="group" aria-label="Relic slot">${["All", ...g.gear.slots.slice(1)].map((n, i) => `<button data-rl="slot" data-id="${i}" class="${i === slot ? "on" : ""}" aria-pressed="${i === slot}">${esc(n)}</button>`).join("")}</div>
        <span class="muted">${shown.length} of ${all.length} relics</span><button class="reset" data-rl="clear">${confirm ? "Press again to remove all" : "Remove all"}</button></div>
        <div class="relics">${shown.map((r) => relicCard(r, g, `<footer>${r.worn ? '<span class="muted">Worn when you took the picture</span>' : ""}<button class="link" data-rl="remove" data-id="${esc(r.key)}">Remove</button></footer>`)).join("")}</div>` : ""}`;
  }

  /** The reader loads only when it is first used. */
  async function scan() {
    try {
      if (!scanner) {
        const [{ createRelicScanner }, { relicKey }] = await Promise.all([import("./relic-scan-ui.js"), import("./games/hsr/relic-scan.js")]);
        scanner = createRelicScanner({ save: (relics) => add(relics, relicKey) });
      }
      scanner.open();
    } catch { message = "The relic reader could not be loaded. Reload the page and try again."; render(); }
  }
  function add(relics, keyOf) {
    const have = new Set(list().map((r) => r.key)), fresh = relics.map((r) => fromScan(r, keyOf(r))).filter((r) => r.slot && !have.has(r.key));
    list().push(...fresh);
    save(); render();
    const again = relics.length - fresh.length;
    return `Saved ${fresh.length} relic${fresh.length === 1 ? "" : "s"}.${again ? ` ${again} ${again === 1 ? "was" : "were"} already in your list.` : ""}`;
  }

  document.addEventListener("click", (e) => {
    const t = e.target.closest("[data-rl]");
    if (!t) return;
    const a = t.dataset.rl;
    if (a === "scan") { scan(); return; }
    if (a === "slot") slot = Number(t.dataset.id);
    else if (a === "remove") { state.relics[state.gameId] = list().filter((r) => r.key !== t.dataset.id); save(); }
    else if (a === "clear" && confirm) { state.relics[state.gameId] = []; slot = 0; save(); }
    confirm = a === "clear" && !confirm; message = "";
    render();
  });
  return { render };
}
