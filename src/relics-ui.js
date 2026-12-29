// The "add spare gear" panel of the inventory page: relics, artifacts or Drive Discs from screenshots, or those and
// weapons from a scanner's file. They are saved in this browser, and inventory-ui.js lists them.
import { openGearFile, readGear } from "./gear-file.js";
import { img } from "./icons.js";
import { statKey } from "./inventory.js";
import { marksOf, thumb } from "./recommended.js";
import { countWeapons, readWeapons } from "./weapon-list.js";

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const SLOT = { Head: 1, Hands: 2, Body: 3, Feet: 4, "Planar Sphere": 5, "Link Rope": 6 };
const short = (name) => ({ "Energy Regeneration Rate": "Energy Regen", "Outgoing Healing Boost": "Healing Boost" }[name] || name.replace(/ DMG Boost$/, " DMG"));
const stat = (s) => [short(s.name), s.percent ? `${s.value.toFixed(1)}%` : String(s.value)];

/** A relic from the reader, in the shape each game's gear.js describes. `write` turns a stat's value into text, if the game has its own way. */
export const fromScan = (r, key, write) => { const line = (s) => (write ? [s.name, write(s)] : stat(s)); return {
  key, set: Number(r.setId), slot: SLOT[r.slot] || r.slot, name: r.name, level: r.level, rarity: r.rarity, worn: !!r.equipped,
  main: line(r.main), subs: r.subs.map((s) => [...line(s), s.rolls || 1]), ...(r.preview?.length ? { locked: r.preview.map(line) } : {}),
}; };

/** One relic as a card. `foot` is extra HTML at the end. `good` is { rec, who }: what is recommended for a character, by name. */
export function relicCard(r, g, foot = "", good = null) {
  const marks = marksOf(good?.rec, r), up = good ? thumb(esc, good.who) : "";
  const line = ([name, value, rolls], cls = "", ok = false) => `<li class="${cls}">${img(g.icons.stat(name), { cls: "ic white", size: 18, name: " " })}<span>${esc(name)}${ok ? up : ""}</span><b>${esc(value)}</b>${rolls > 1 ? `<small title="Upgraded ${rolls - 1} times">+${rolls - 1}</small>` : ""}</li>`;
  return `<article class="relic"><header>${img(g.icons.relic(r), { cls: "pic", size: 44, name: g.gear.setName(r.set) })}
    <div><b>${img(g.icons.slot(r.slot), { cls: "ic white", size: 20, name: " " })} ${esc(g.gear.slots[r.slot] || "Relic")}</b><span>${esc(g.gear.setName(r.set))}${marks.set ? up : ""}</span></div><em>+${r.level}</em></header>
    <ul>${r.main ? line(r.main, "main", marks.main) : ""}${r.subs.map((s) => line(s, "", marks.subs.includes(statKey(s)))).join("")}${(r.locked || []).map((s) => line(s, "locked")).join("")}</ul>${foot}</article>`;
}

/** `ctx`: { state, game, games, save, changed } from app.js. changed() runs after saved gear changed. `games` is every game by its id. */
export function createRelics({ state, game, games, save, changed }) {
  const root = () => document.querySelector("#relics");
  let scanner = null, scannerOf = null, message = "", confirm = false, shownFor = null, found = null;
  const list = () => (state.relics[state.gameId] ||= []);

  function render() {
    const g = game(), w = g.relicScan;
    if (!w || !root()) return;
    if (shownFor !== g.id) { shownFor = g.id; message = ""; confirm = false; found = null; }
    const all = list();
    root().innerHTML = `<div class="hoyo"><div><b>Add spare ${esc(w.many)}</b><span>${esc(w.many[0].toUpperCase() + w.many.slice(1))} nobody wears aren't on HoYoLAB. Take screenshots of them yourself, or import the .json a scanner made of your whole bag.</span></div>
        <div class="rl-add"><button class="btn" data-rl="scan">Add ${esc(w.many)} from screenshots</button> <button class="btn ghost" data-rl="file">Import a scanner's .json</button><input type="file" id="rl-file" accept=".json,application/json" hidden></div></div>
      ${w.scanners ? scannersHtml(w) : ""}
      <p class="hint" role="status">${esc(message)}</p>${found ? foundHtml(w) : ""}
      ${all.length ? `<p class="hint">${count(all.length)} saved from screenshots or a scanner. <button class="link" data-rl="clear">${confirm ? "Press again to remove them all" : "Remove them all"}</button></p>` : ""}`;
  }
  /** How to make the file, for each scanner whose files the planner reads. */
  const scannersHtml = (w) => `<details class="hint rl-how"><summary>How to make the .json with a scanner</summary>
      <p><b>Using a scanner is at your own risk.</b> Other people make these tools, not this planner, and HoYoverse hasn't said they're allowed. The planner only reads the finished file, in this browser.</p>
      ${w.scanners.map((s) => `<details><summary>${esc(s.name)}</summary><p>${esc(s.how)} <a href="${esc(s.url)}/releases/latest" target="_blank" rel="noopener">Download</a> · <a href="${esc(s.url)}" target="_blank" rel="noopener">Its instructions</a></p>
        <ol>${s.steps.map((x) => `<li>${esc(x)}</li>`).join("")}<li>Come back here and press <b>Import a scanner's .json</b>.</li></ol></details>`).join("")}</details>`;
  const count = (n, w = game().relicScan) => `${n} ${n === 1 ? w.one : w.many}`;

  /** What a file holds, before anything is saved. */
  function foundHtml(w) {
    const { name, source, relics, failed, weapons, unknown } = found, names = game().weapons, worn = relics.filter((r) => r.equipped).length, had = list().length;
    const all = countWeapons(weapons), onSomeone = countWeapons(weapons.filter((x) => x.worn)), before = countWeapons(state.weapons[state.gameId] || []), many = (n) => `${n} ${n === 1 ? names.label : names.plural}`;
    const left = [worn && count(worn, w), onSomeone && many(onSomeone)].filter(Boolean).join(" and ");
    return `<div class="rl-found"><p><b>${esc(name)}</b> has ${count(relics.length, w)}${all ? ` and ${esc(many(all))}` : ""} the planner can use${source ? `, from ${esc(source)}` : ""}.</p>
      ${left ? `<label class="f chk"><input type="checkbox" id="rl-worn" checked><span>Leave out the ${esc(left)} that characters wear. HoYoLAB brings those in.</span></label>` : ""}
      ${all && before ? `<p class="hint">The ${esc(names.plural)} in this file replace the ${before} saved here before.</p>` : ""}
      ${had && relics.length ? `<label class="f chk"><input type="checkbox" id="rl-replace" checked><span>Replace the ${count(had, w)} saved here before</span></label>` : ""}
      ${failed.length ? `<details class="hint"><summary>${count(failed.length, w)} can't be used</summary><ul>${failed.slice(0, 50).map((f) => `<li>${esc(f.name)}: ${esc(f.why)}</li>`).join("")}${failed.length > 50 ? `<li>And ${failed.length - 50} more.</li>` : ""}</ul></details>` : ""}
      ${unknown.length ? `<p class="hint">${esc(many(unknown.length))} can't be used, because the planner doesn't know ${unknown.length === 1 ? "it" : "them"} yet: ${esc([...new Set(unknown)].slice(0, 8).join(", "))}.</p>` : ""}
      <p><button class="btn" data-rl="import" ${relics.length || all ? "" : "disabled"}>Save them</button> <button class="btn ghost" data-rl="cancel">Cancel</button></p></div>`;
  }
  async function open(file) {
    const g = game();
    found = null; confirm = false; message = "Reading the file…"; render();
    try {
      const { game: id, items, weapons, source } = openGearFile(await file.text());
      if (id !== g.id) throw new Error(`This file is from ${games[id].name}. Open ${games[id].name} in the planner and import it there.`);
      const scan = await g.relicScan.load(), catalog = await scan.load(), read = readGear(items, scan, catalog);
      if (game() !== g) return;
      found = { name: file.name, source, scan, ...read, ...readWeapons(id, weapons) }; message = "";
    } catch (err) { if (game() !== g) return; message = err.message; }
    render();
  }
  function importFound() {
    const { relics, scan, weapons } = found, skip = root().querySelector("#rl-worn")?.checked, use = relics.filter((r) => !skip || !r.equipped);
    if (root().querySelector("#rl-replace")?.checked) state.relics[state.gameId] = [];
    found = null;
    // A scan lists every weapon, so it replaces the last one. Adding to it would count them twice.
    const kept = weapons.filter((w) => !skip || !w.worn), n = countWeapons(kept), names = game().weapons;
    if (weapons.length) state.weapons[state.gameId] = kept;
    message = [use.length || !n ? add(use, scan) : "", n ? `Saved ${n} ${n === 1 ? names.label : names.plural}.` : ""].filter(Boolean).join(" ");
    save(); changed();
  }

  /** The reader loads only when it is first used. */
  async function scan() {
    const g = game(), w = g.relicScan;
    try {
      if (scannerOf !== g.id) {
        const [{ createRelicScanner }, scan] = await Promise.all([import("./relic-scan-ui.js"), w.load()]);
        if (game() !== g) return;
        scanner?.remove();
        scanner = createRelicScanner({ scan, words: { ...w, slots: g.gear.slots, rarity: g.rarityName && ((r) => `${g.rarityName(r)}-Rank`) }, save: (relics) => add(relics, scan) });
        scannerOf = g.id;
      }
      scanner.open();
    } catch { message = "The screenshot reader could not be loaded. Reload the page and try again."; render(); }
  }
  function add(relics, scan) {
    const { one, many } = game().relicScan, have = new Set(list().map((r) => r.key)), fresh = relics.map((r) => fromScan(r, scan.keyOf(r), scan.write)).filter((r) => r.slot && !have.has(r.key) && have.add(r.key));
    for (const r of fresh) list().push(r);
    save(); changed();
    const again = relics.length - fresh.length;
    return `Saved ${fresh.length} ${fresh.length === 1 ? one : many}.${again ? ` ${again} ${again === 1 ? "is the same as one" : "are the same as others"} in your list.` : ""}`;
  }

  document.addEventListener("click", (e) => {
    const t = e.target.closest("[data-rl]");
    if (!t) return;
    const a = t.dataset.rl;
    if (a === "scan") { scan(); return; }
    if (a === "file") { root().querySelector("#rl-file").click(); return; }
    if (a === "import") { importFound(); render(); return; }
    if (a === "cancel") found = null;
    const all = a === "clear" && confirm;
    if (all) { state.relics[state.gameId] = []; save(); }
    confirm = a === "clear" && !confirm; message = "";
    if (all) changed(); else render();
  });
  document.addEventListener("change", (e) => { if (e.target.id === "rl-file" && e.target.files[0]) open(e.target.files[0]); });
  return { render };
}
