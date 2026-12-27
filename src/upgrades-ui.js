// "Suggest upgrades" on a character card: what would add the most damage.
import { img } from "./icons.js";

const SHOWN = 3;
const SOURCE = { store: "Herta's Store", common: "3-star, a common reward", event: "Was a free event reward", four: "4-star", warp: "5-star, from warps" };
const pct = (v) => `+${(v * 100).toFixed(1)}%`;
const list = (names) => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`);

/** `ctx`: { state, game, esc, charById, fightOf } from app.js. */
export function createUpgrades({ state, game, esc, charById, fightOf }) {
  let turn = 0;
  const root = () => document.querySelector("#upgrades");

  function html(id) {
    turn++;
    if (!game().formulas) return "";
    return `<section id="upgrades" data-id="${esc(id)}"><h3>Upgrades</h3>
      <p class="hint">Compares levels, skills and light cones by the damage they would add against the enemy you picked.</p>
      <button class="btn" data-up="find">Suggest upgrades</button><div id="up-out" role="status"></div></section>`;
  }

  /** Light cones worn by characters outside the fight. */
  function wornBy(ids) {
    const at = `${state.gameId}:`;
    return Object.entries(state.roster).filter(([k, v]) => k.startsWith(at) && v.gear?.cone && !ids.includes(k.slice(at.length)))
      .map(([k, v]) => ({ ...v.gear.cone, id: String(v.gear.cone.id), rank: v.gear.cone.rank || 1, owner: k.slice(at.length) }));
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
      const ids = [id, ...others.map((m) => m.id)];
      const found = await findUpgrades({ bench, eidolon: Number(member.eidolon) || 0, cone: member.gear.cone, relics: member.gear.relics.filter((r) => r.slot >= 1 && r.slot <= 6), worn: wornBy(ids),
        cones: g.formulas.cones(), skip: others.map((m) => m.gear?.cone?.id).filter(Boolean), pause });
      if (here()) out.innerHTML = show(fight, bench, found, name);
    } catch (err) { console.error(err); if (here()) say("The comparison failed. Reload the page and try again."); }
    finally { if (box.isConnected && mine === turn) button.disabled = false; }
  }

  function row(u) {
    const g = game(), owner = u.owner && (charById(u.owner)?.name || u.owner);
    const small = u.kind === "level" ? u.detail
      : u.kind === "rank" ? `Superimposition ${u.rank}, with another copy`
      : u.kind === "eidolon" ? "Another copy of the character"
      : owner ? `Worn by ${owner}, superimposition ${u.rank}${u.level < 80 ? `, level ${u.level} now` : ""}` : `${SOURCE[u.source]}, superimposition 1`;
    return `<li>${u.id ? img(g.icons.cone({ id: u.id }), { cls: "pic", size: 40, name: u.name }) : "<span></span>"}<span><b>${esc(u.name)}</b><small>${esc(small)}</small></span><span class="gain">${pct(u.gain)}</span></li>`;
  }
  const rows = (items, n = SHOWN) => `<ul class="ups">${items.slice(0, n).map(row).join("")}</ul>`;

  function show({ others, targetName }, bench, r, name) {
    if (!(r.now > 0)) return '<p class="hint">This character does no damage in this fight, so upgrades can\'t be compared.</p>';
    const rest = others.filter((m) => !bench.through.includes(m)).map((m) => m.name);
    const squad = rest.length ? `, with ${esc(list(rest))}` : others.length ? "" : ", without teammates";
    const whose = bench.own ? `${name}'s damage` : `the damage of ${esc(list(bench.through.map((m) => m.name)))}, because ${name} mainly helps others`;
    const section = (title, note, items, n) => (items.length ? `<h4>${title}</h4>${note ? `<p class="hint">${note}</p>` : ""}${rows(items, n)}` : "");
    const notes = [
      r.unknownSkills ? "Skill levels aren't saved for this character, so they count as maxed and aren't in the list. Import by UID or from HoYoLAB again to add them. For HoYoLAB, make the bookmark again first, because older ones skip skill levels." : "",
      r.locked ? `${r.locked === 1 ? "One bonus ability is" : `${r.locked} bonus abilities are`} still locked in the traces. The estimate counts them as unlocked, so get ${r.locked === 1 ? "it" : "them"} first.` : "",
    ].filter(Boolean).map((t) => `<p class="alert">${t}</p>`).join("");
    const any = r.have.length || r.swap.length || r.free.length || r.check.length;
    return `<p>Percentages show what each upgrade adds to ${whose}, in one rotation against ${esc(targetName)}${squad}.</p>${notes}
      ${section("Level up what you have", r.all ? `All of these together: <b>${pct(r.all)}</b>.` : "", r.have, 12)}
      ${r.nothing.length ? `<p class="hint">Not worth it for damage here: ${esc(list(r.nothing))}.</p>` : ""}
      ${section("Light cones your other characters wear", "", r.swap)}
      ${section("Light cones without warps", "", r.free)}
      ${section("4-star light cones to look for in your bag", "Imports only show light cones that someone wears, so you may already have these.", r.check)}
      ${any ? "" : '<p class="applies">Nothing you can do without pulls adds damage here.</p>'}
      ${r.pulls.length ? `<details><summary>Upgrades that need pulls</summary>${rows(r.pulls, 5)}</details>` : ""}
      <p class="hint">Light cones are compared at level 80. SPD, Energy Regen, healing and shields don't show in this number, so look at a light cone's effect before you switch.</p>`;
  }

  document.addEventListener("click", (e) => { if (e.target.closest("[data-up=find]")) find(); });
  return { html };
}
