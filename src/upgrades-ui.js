// Upgrades on a character card: what each Eidolon or Constellation above the
// player's adds, and "Suggest upgrades", which compares levels. The first comes from
// the game's copyGains, as on the gacha planner's banners, so the numbers match.
// Light cones have their own part, weapons-ui.js.

const pct = (v) => `+${(v * 100).toFixed(1)}%`;
const list = (names) => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`);

const ends = (v) => (v === undefined || v === null ? [] : [v].flat()).filter(Number.isFinite);
const plain = (v) => (ends(v).length === 1 ? ends(v)[0] : null);
const signed = (v) => { const n = Math.round(v * 1000) / 10; return n ? `${n > 0 ? "+" : "−"}${Math.abs(n).toFixed(1)}%` : "0%"; };
/** A share, or a [low, high] range, as text. */
const written = (v) => [...new Set(ends(v).map(signed))].join(" to ");

/**
 * The rows of copyGains({ kind: "character" }) for the card. Adds `step`, the gain
 * over the copy before, unless a share is missing, a range, or `step: null`.
 */
export function withSteps(rows) {
  return rows.map((r, i) => {
    const key = ends(r.change).length ? "change" : "teamChange", now = plain(r[key]), before = i ? plain(rows[i - 1][key]) : 0;
    const known = r.step !== null && now !== null && before !== null && (!i || (rows[i - 1].step !== null && rows[i - 1].copies === r.copies - 1));
    return { ...r, step: known ? (1 + now) / (1 + before) - 1 : null };
  });
}

/** `ctx`: { game, esc, fightOf } from app.js. */
export function createUpgrades({ game, esc, fightOf }) {
  let turn = 0, drawn = 0;
  const root = () => document.querySelector("#upgrades");

  function html(id) {
    turn++;
    const mine = ++drawn, g = game(), levels = !!g.formulas?.upgradeBench, copies = !g.noCopyList && !!g.copyGains && g.words?.rank;
    if (!levels && !copies) return "";
    // The card is on the page once the caller is done.
    if (copies) setTimeout(() => { if (mine === drawn && root()) copiesOf(id, mine); });
    return `<section id="upgrades" data-id="${esc(id)}"><h3>Upgrades</h3>
      ${copies ? `<h4>${esc(g.words.rank)}s</h4><div id="up-copies" role="status"><p class="hint">Estimating what each ${esc(g.words.rank)} adds…</p></div>` : ""}
      ${levels ? `<h4>Levels, skills and traces</h4><p class="hint">Compares them by the damage they would add against the enemy you picked.</p>
      <button class="btn" data-up="find">Suggest upgrades</button><div id="up-out" role="status"></div>` : ""}</section>`;
  }

  async function copiesOf(id, mine) {
    const g = game(), c = fightOf(id).member, out = root().querySelector("#up-copies"), here = () => mine === drawn && out.isConnected, say = (text) => { out.innerHTML = `<p class="hint">${esc(text)}</p>`; };
    const has = Number(c.eidolon) || 0, short = g.words.rankShort;
    if (has >= 6) { say(`${c.name} is at ${short}6, the highest.`); return; }
    try {
      const x = await g.copyGains({ kind: "character", id: String(c.avatar), name: c.name, owned: has + 1 });
      if (!here()) return;
      if (!x?.rows?.length) { say(x?.reason || `There's no estimate for ${c.name}'s ${g.words.rank}s yet.`); return; }
      const sources = (x.sources || [x.source]).filter(Boolean);
      out.innerHTML = `<p>${esc(x.basis)} Each one includes those before it. ${short}${has} is what you have now.</p>
        <ul class="ups">${withSteps(x.rows).map((r) => copyRow(r, short)).join("")}</ul>
        <details><summary>What these numbers assume</summary>${(x.assumes || []).map((t) => `<p>${esc(t)}</p>`).join("")}${sources.length ? `<p>Source: ${sources.map((s) => `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.name)}</a>`).join(", ")}</p>` : ""}</details>`;
    } catch (err) { console.error(err); if (here()) say("The estimate failed. Reload the page and try again."); }
  }

  function copyRow(r, short) {
    const n = r.copies - 1, own = written(r.change), team = written(r.teamChange), notes = (r.notes || []).map((t) => (/[.!?]$/.test(t) ? t : `${t}.`)).join(" ");
    const more = [own && team ? `Squad ${team}` : "", r.step !== null && Math.abs(r.step) >= 0.0005 && n > 1 && r.step !== plain(r.change ?? r.teamChange) ? `${signed(r.step)} over ${short}${n - 1}` : ""].filter(Boolean);
    return `<li><span><b>${short}${n}</b>${notes ? `<small>${esc(notes)}</small>` : ""}</span><span class="gain${own || team ? "" : " none"}">${own || team || "No estimate"}${more.map((t) => `<small>${esc(t)}</small>`).join("")}</span></li>`;
  }

  async function find() {
    const mine = ++turn, box = root(), id = box.dataset.id, g = game(), out = box.querySelector("#up-out"), button = box.querySelector("[data-up=find]");
    const here = () => mine === turn && box.isConnected, say = (text) => { out.innerHTML = `<p class="hint">${text}</p>`; };
    const pause = () => new Promise((done) => setTimeout(done));
    button.disabled = true; say("Comparing upgrades…");
    try {
      const [{ findUpgrades }] = await Promise.all([import("./games/hsr/upgrades.js"), g.formulas.load()]);
      await pause();
      if (!here()) return;
      const fight = fightOf(id), { member, others, target, team, bonuses } = fight, name = esc(member.name);
      if (!member.gear?.relics?.length) { say(`${name} has no relics saved, so there is nothing to compare with. Import your characters first.`); return; }
      const bench = g.formulas.upgradeBench(member, others, target, team, bonuses);
      if (!bench) { say("The damage formulas don't cover this character yet."); return; }
      if (!bench.own && !bench.through.length) { say(`${name} helps others more than they deal damage. Put them in the squad with a damage dealer who has relics saved, and this shows what their upgrades add to that damage.`); return; }
      const found = findUpgrades({ bench, relics: member.gear.relics.filter((r) => r.slot >= 1 && r.slot <= 6) });
      if (here()) out.innerHTML = show(fight, bench, found, name);
    } catch (err) { console.error(err); if (here()) say("The comparison failed. Reload the page and try again."); }
    finally { if (box.isConnected && mine === turn) button.disabled = false; }
  }

  const row = (u) => `<li><span><b>${esc(u.name)}</b><small>${esc(u.detail)}</small></span><span class="gain">${pct(u.gain)}</span></li>`;
  const rows = (items) => `<ul class="ups">${items.map(row).join("")}</ul>`;

  function show({ others, targetName }, bench, r, name) {
    if (!(r.now > 0)) return '<p class="hint">This character does no damage in this fight, so upgrades can\'t be compared.</p>';
    const rest = others.filter((m) => !bench.through.includes(m)).map((m) => m.name);
    const squad = rest.length ? `, with ${esc(list(rest))}` : others.length ? "" : ", without teammates";
    const whose = bench.own ? `${name}'s damage` : `the damage of ${esc(list(bench.names))}, because ${name} mainly helps others`;
    const notes = [
      r.unknownSkills ? "Skill levels aren't saved for this character, so they count as maxed and aren't in the list. Import by UID or from HoYoLAB again to add them. For HoYoLAB, make the bookmark again first, because older ones skip skill levels." : "",
      r.locked ? `${r.locked === 1 ? "One bonus ability is" : `${r.locked} bonus abilities are`} still locked in the traces. The estimate counts them as unlocked, so get ${r.locked === 1 ? "it" : "them"} first.` : "",
    ].filter(Boolean).map((t) => `<p class="alert">${t}</p>`).join("");
    return `<p>Percentages show what each upgrade adds to ${whose}, in one rotation against ${esc(targetName)}${squad}.</p>${notes}
      ${r.have.length ? `<h5>Level up what you have</h5>${r.all ? `<p class="hint">All of these together: <b>${pct(r.all)}</b>.</p>` : ""}${rows(r.have)}` : '<p class="applies">Nothing left to level adds damage here.</p>'}
      ${r.nothing.length ? `<p class="hint">Not worth it for damage here: ${esc(list(r.nothing))}.</p>` : ""}
      <p class="hint">SPD, Energy Regen, healing and shields don't show in this number.</p>`;
  }

  document.addEventListener("click", (e) => { if (e.target.closest("[data-up=find]")) find(); });
  // The Eidolon corrected by hand on the card. app.js saves it first.
  document.addEventListener("change", (e) => { if (e.target.dataset?.k === "eidolon" && e.target.dataset.action === "stat") setTimeout(() => { if (root()?.querySelector("#up-copies")) copiesOf(root().dataset.id, ++drawn); }); });
  return { html };
}
