// "Which battle pass weapon?" on the inventory page. The ranking is in
// battle-pass.js, and each game's list and numbers in its `battlePass`.
import { rankPass } from "./battle-pass.js";
import { img } from "./icons.js";

const SHOWN = 3, PEOPLE = 3;
const pct = (v) => { const n = Math.round(v * 1000) / 10; return `${n < 0 ? "−" : "+"}${Math.abs(n).toFixed(1)}%`; };
const list = (names) => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`);

/** `root()` finds the section, and `saved()` reads the planner's saved data. */
export function createBattlePass({ root, game, esc, saved }) {
  let turn = 0, all = false, last = null;
  const pass = () => game().battlePass;

  function render() {
    const p = pass(), box = root();
    turn++; last = null; all = false;
    box.hidden = !p;
    if (!p) return;
    box.innerHTML = `<h2>${esc(p.name)} weapon</h2>${p.reason ? `<p class="hint">${esc(p.reason)}</p>`
      : `<p class="hint">If you buy the pass, this ranks its ${esc(p.plural)} by what each adds for your characters.</p>
      <button class="btn" data-pass="find">Suggest a pick</button><div id="bp-out" role="status"></div>`}`;
  }

  async function find() {
    const mine = ++turn, g = game(), p = pass(), box = root(), out = box.querySelector("#bp-out"), button = box.querySelector("[data-pass=find]");
    const here = () => mine === turn && out.isConnected, say = (text) => { out.innerHTML = `<p class="hint">${esc(text)}</p>`; };
    // Leaving the page stops the work.
    const pause = () => new Promise((done, stop) => setTimeout(() => (here() ? done() : stop(new Error("stopped")))));
    button.disabled = true; say("Comparing…");
    try {
      const r = await rankPass({ pass: p, characters: g.characters, gameId: g.id, saved: saved(), pause, progress: (n, of) => { if (here()) say(`Comparing your characters, ${n + 1} of ${of}…`); } });
      if (!here()) return;
      last = r; draw();
    } catch (err) { if (here()) { console.error(err); say("The comparison failed. Reload the page and try again."); } }
    finally { if (button.isConnected && mine === turn) button.disabled = false; }
  }

  function person(b, rank) {
    const g = game(), p = pass(), c = b.character, over = b.over ? `${b.over.name} ${p.rankName(b.over.rank)}` : "nothing equipped";
    const notes = [`${b.squad ? "Squad damage" : "Own damage"}, over ${over}`, b.free?.gain >= 0.005 ? `${b.free.name} ${p.rankName(b.free.rank)} gives ${pct(b.free.gain)} without paying` : "", b.rank !== rank ? (b.rank > 1 ? `Takes theirs to ${p.rankName(b.rank)}` : "A new copy for them") : "", b.rough ? game().words?.noGuess || "No artifacts saved, so plain ones stand in" : ""].filter(Boolean);
    return `<li>${img(g.icons.character(c), { cls: "bp-face", size: 36, name: c.name })}<span><b>${esc(c.name)}</b>${b.used ? ' <i>In your squads</i>' : ""}<small>${esc(notes.join(". "))}.</small></span><b class="bp-gain">${pct(b.gain)}</b></li>`;
  }

  function weapon(w, i) {
    const g = game(), p = pass(), rank = w.by[0].rank;
    return `<li class="bp-w">${img(g.icons.cone({ id: w.id, name: w.name }), { cls: "pic r4", size: 48, name: w.name })}<div><b>${i + 1}. ${esc(w.name)}</b><small>${rank > 1 ? `Takes yours to ${esc(p.rankName(rank))}` : "A new copy"}</small></div>
      <ul>${w.by.slice(0, PEOPLE).map((b) => person(b, rank)).join("")}</ul></li>`;
  }

  function draw() {
    const p = pass(), r = last, out = root().querySelector("#bp-out"), shown = all ? r.ranked : r.ranked.slice(0, SHOWN);
    if (!r.measured) {
      out.innerHTML = `<p class="alert">There's nobody to compare yet. Import your characters with their gear first.</p>`;
      return;
    }
    const best = r.ranked[0], who = best?.by[0];
    out.innerHTML = `${best ? `<p><b>Best pick: ${esc(best.name)}, for ${esc(who.character.name)}.</b></p>`
      : `<p class="alert"><b>No ${esc(p.name)} pick beats what your characters already have or can get without paying.</b></p>`}
      ${best ? `<ol class="bp">${shown.map(weapon).join("")}</ol>` : ""}
      ${r.ranked.length > SHOWN ? `<button class="link" data-pass="all">${all ? "Show fewer" : `Show all ${r.ranked.length}`}</button>` : ""}
      ${best && r.none.length ? `<p class="hint">No gain for your characters, or a free weapon does as much: ${esc(r.none.join("; "))}.</p>` : ""}
      <details><summary>How this is ranked</summary>
        <p>The order goes by the biggest gain for one character, after what a free weapon would give them. Characters in your squads or endgame records count in full, and others count half.${r.used ? "" : " None of yours are in a squad or an endgame record yet."} Those below level 60 only count if you use them.</p>
        <p>${esc(p.basis)}</p>${p.assumes.map((t) => `<p>${esc(t)}</p>`).join("")}
        <p>“Without paying” means ${esc(p.free)}. Weapons someone wears are known, plus those from a scanner's .json and those you ticked as “I have it” on a character's card.</p>
        ${r.skipped.length ? `<p>Not compared, because no gear is saved or the formulas can't measure them: ${esc(list(r.skipped))}.</p>` : ""}
        <p>You pick one at pass level ${p.level}, on the paid pass. List checked ${esc(p.checked)}: ${p.sources.map(([name, url]) => `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(name)}</a>`).join(", ")}.</p></details>`;
  }

  document.addEventListener("click", (e) => {
    const a = e.target.closest?.("[data-pass]")?.dataset.pass;
    if (a === "find") find();
    if (a === "all" && last) { all = !all; draw(); root().querySelector("[data-pass=all]")?.focus(); }
  });
  return { render };
}
