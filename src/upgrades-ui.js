// "Suggest upgrades" on a character card: which levels would add the most damage.
// Light cones have their own part, weapons-ui.js.

const pct = (v) => `+${(v * 100).toFixed(1)}%`;
const list = (names) => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`);

/** `ctx`: { game, esc, fightOf } from app.js. */
export function createUpgrades({ game, esc, fightOf }) {
  let turn = 0;
  const root = () => document.querySelector("#upgrades");

  function html(id) {
    turn++;
    if (!game().formulas) return "";
    return `<section id="upgrades" data-id="${esc(id)}"><h3>Upgrades</h3>
      <p class="hint">Compares levels, skills and traces by the damage they would add against the enemy you picked.</p>
      <button class="btn" data-up="find">Suggest upgrades</button><div id="up-out" role="status"></div></section>`;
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
      const found = findUpgrades({ bench, eidolon: Number(member.eidolon) || 0, relics: member.gear.relics.filter((r) => r.slot >= 1 && r.slot <= 6) });
      if (here()) out.innerHTML = show(fight, bench, found, name);
    } catch (err) { console.error(err); if (here()) say("The comparison failed. Reload the page and try again."); }
    finally { if (box.isConnected && mine === turn) button.disabled = false; }
  }

  const row = (u) => `<li><span><b>${esc(u.name)}</b><small>${esc(u.detail || "Another copy of the character")}</small></span><span class="gain">${pct(u.gain)}</span></li>`;
  const rows = (items) => `<ul class="ups">${items.map(row).join("")}</ul>`;

  function show({ others, targetName }, bench, r, name) {
    if (!(r.now > 0)) return '<p class="hint">This character does no damage in this fight, so upgrades can\'t be compared.</p>';
    const rest = others.filter((m) => !bench.through.includes(m)).map((m) => m.name);
    const squad = rest.length ? `, with ${esc(list(rest))}` : others.length ? "" : ", without teammates";
    const whose = bench.own ? `${name}'s damage` : `the damage of ${esc(list(bench.through.map((m) => m.name)))}, because ${name} mainly helps others`;
    const notes = [
      r.unknownSkills ? "Skill levels aren't saved for this character, so they count as maxed and aren't in the list. Import by UID or from HoYoLAB again to add them. For HoYoLAB, make the bookmark again first, because older ones skip skill levels." : "",
      r.locked ? `${r.locked === 1 ? "One bonus ability is" : `${r.locked} bonus abilities are`} still locked in the traces. The estimate counts them as unlocked, so get ${r.locked === 1 ? "it" : "them"} first.` : "",
    ].filter(Boolean).map((t) => `<p class="alert">${t}</p>`).join("");
    return `<p>Percentages show what each upgrade adds to ${whose}, in one rotation against ${esc(targetName)}${squad}.</p>${notes}
      ${r.have.length ? `<h4>Level up what you have</h4>${r.all ? `<p class="hint">All of these together: <b>${pct(r.all)}</b>.</p>` : ""}${rows(r.have)}` : '<p class="applies">Nothing left to level adds damage here.</p>'}
      ${r.nothing.length ? `<p class="hint">Not worth it for damage here: ${esc(list(r.nothing))}.</p>` : ""}
      ${r.pulls.length ? `<details><summary>Upgrades that need pulls</summary>${rows(r.pulls)}</details>` : ""}
      <p class="hint">SPD, Energy Regen, healing and shields don't show in this number.</p>`;
  }

  document.addEventListener("click", (e) => { if (e.target.closest("[data-up=find]")) find(); });
  return { html };
}
