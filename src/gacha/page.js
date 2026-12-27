// The gacha planner page: banners, savings, income and the odds of a plan.
// Each game's banners and rules live in their own file and are listed here.
import { SERVERS, guessServer, serverOfUid, timeLeft } from "../endgame.js";
import { getUid, setUid } from "../uids.js";
import { GENSHIN } from "./genshin.js";
import { command, fetchOfficial } from "./game-link.js";
import { fetchStarDb, join, pack, readFile, summarize, unpack } from "./history.js";
import { HSR } from "./hsr.js";
import { ZZZ } from "./zzz.js";
import { inTimeOrder, income, moment, mustPrecede, rolls, simulate } from "./math.js";

const DATA = { hsr: HSR, genshin: GENSHIN, zzz: ZZZ };
const STORE_KEY = "gacha-planner:v1";
// HoYoverse's history address refuses requests from a public site's pages. Sending
// them through a server would hand it players' keys, so only the local app has this.
const LOCAL = ["localhost", "127.0.0.1"].includes(location.hostname);

function load() {
  try { return JSON.parse(localStorage.getItem(STORE_KEY)) || {}; } catch { return {}; }
}
/** The squad planner's server choice, read only, as a first guess. */
function squadServer() {
  try {
    const s = JSON.parse(localStorage.getItem("squad-planner:v1")) || {};
    return s.server || serverOfUid(getUid("hsr"));
  } catch { return null; }
}

export function createPage({ root, game, esc }) {
  const store = load();
  const save = () => { try { localStorage.setItem(STORE_KEY, JSON.stringify(store)); } catch { /* storage unavailable */ } };
  const data = () => DATA[game().id];
  const top = () => data().top || "5-star";
  const mine = () => {
    const s = (store[game().id] ||= {});
    for (const k of ["wallet", "pity", "sure", "recurring", "oneOff"]) s[k] ||= {};
    for (const k of ["plan", "custom"]) s[k] ||= [];
    return s;
  };
  const server = () => store.server || squadServer() || guessServer(-new Date().getTimezoneOffset() / 60);
  const $ = (sel) => root.querySelector(sel);
  const num = (n) => Math.round(n).toLocaleString("en-US");
  const rollCount = (n, more = "") => `${num(n)} ${more}${n === 1 ? data().roll : data().rolls}`;
  /** What an import found, waiting for the user to accept it. */
  let found = null, importOpen = false, importNote = "", busy = 0, linkOpen = false;
  const names = (list) => new Intl.ListFormat("en").format(list);
  const sourcesOf = (h) => h?.sources || (h ? [h.source] : []);
  const when = (ms) => new Date(ms).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
  const date = (ms) => new Date(ms).toLocaleDateString(undefined, { month: "short", day: "numeric" });
  const percent = (p, certain) => (p >= 0.995 && !certain ? "over 99%" : p > 0 && p < 0.005 ? "under 1%" : `${Math.round(p * 100)}%`);

  /** Banners that haven't closed, with real times, in date order. */
  function banners() {
    const d = data(), now = Date.now();
    const custom = mine().custom.map((c) => ({ id: c.id, custom: true, version: "Added by you", start: `${c.start}T12:00`, end: `${c.end}T11:59`,
      items: [{ id: c.id, name: c.name, pool: c.pool }] }));
    return [...d.banners, ...custom]
      .map((b) => ({ ...b, start: moment(b.start, server()), end: moment(b.end, server()) }))
      .filter((b) => b.end === null || b.end > now)
      .sort((a, b) => a.start - b.start || (a.end ?? Infinity) - (b.end ?? Infinity));
  }

  /** Plan rows whose banner is still listed, in an order the dates allow. */
  function plan(list) {
    const items = new Map(list.flatMap((b) => b.items.map((i) => [i.id, { ...i, banner: b, start: b.start, end: b.end }])));
    return inTimeOrder(mine().plan.filter((p) => items.has(p.id)).map((p) => ({ ...items.get(p.id), copies: p.copies })));
  }
  const setPlan = (rows) => { mine().plan = rows.map(({ id, copies }) => ({ id, copies })); };

  const incomeBy = (t) => income(data(), mine(), Date.now(), t, server());
  const rollsBy = (t) => rolls(data(), mine().wallet, incomeBy(t));
  /** The last date the planner knows. Banners with no end date are counted up to it. */
  const horizon = (list) => Math.max(Date.now(), ...list.map((b) => b.end || 0));

  /* ---------- rendering ---------- */

  function bannerCard(b) {
    const now = Date.now(), live = b.start <= now;
    const planned = new Set(mine().plan.map((p) => p.id));
    const about = b.estimated ? "about " : "";
    const time = !live ? `Opens ${about}${b.estimated ? date(b.start) : when(b.start)}, closes ${about}${b.estimated ? date(b.end) : when(b.end)}`
      : b.end === null ? "Open, no end date" : `Closes ${when(b.end)}, ${timeLeft(b.end - now)} left`;
    return `<article class="gp-card ${live ? "live" : ""}">
      <header><h4>${esc(b.items[0].name)}</h4>${b.estimated ? '<span class="gp-tag">Dates not official</span>' : ""}
        ${b.custom ? `<button class="gp-link" data-gp="uncustom" data-id="${esc(b.id)}" aria-label="Delete ${esc(b.items[0].name)}">Delete</button>` : ""}</header>
      <p class="gp-sub">${esc([b.items[0].about, b.version].filter(Boolean).join(" · "))}</p>
      <p class="gp-time">${esc(time)}</p>
      ${b.note ? `<p class="gp-sub">${esc(b.note)}</p>` : ""}
      <div class="gp-adds">${b.items.map((i) => {
        const on = planned.has(i.id), label = b.items.length > 1 && i === b.items[0] ? "Character" : i.name;
        return `<button class="btn ${on ? "" : "ghost"}" id="gp-add-${esc(i.id)}" data-gp="toggle" data-id="${esc(i.id)}" aria-pressed="${on}" aria-label="${esc(`${on ? "Remove" : "Plan"} ${i.name}`)}">${on ? "✓" : "+"} ${esc(label)}</button>`;
      }).join("")}</div></article>`;
  }

  function renderBanners() {
    const list = banners(), now = Date.now();
    const open = list.filter((b) => b.start <= now && !b.group), soon = list.filter((b) => b.start > now);
    const guess = soon.findIndex((b) => b.estimated), cut = guess < 0 ? soon.length : guess;
    const next = soon.slice(0, cut), later = soon.slice(cut);
    const groups = [...new Set(list.map((b) => b.group).filter(Boolean))];
    const block = (title, cards) => (cards.length ? `<h3>${esc(title)}</h3><div class="gp-cards">${cards.map(bannerCard).join("")}</div>` : "");
    const folded = $("#gp-banners details.gp-group");
    const wasOpen = folded ? folded.open : false, formOpen = !!$("#gp-custom")?.open;
    $("#gp-banners").innerHTML = `<h2>Banners</h2>
      ${open.length || next.length ? "" : `<p class="alert">The banner list is from ${esc(data().asOf)} and has run out. Add banners below until it's updated.</p>`}
      ${block("Open now", open)}${block("Next", next)}${block("After that", later)}
      ${groups.map((g) => `<details class="gp-group" ${wasOpen ? "open" : ""}><summary>${esc(g)}</summary><div class="gp-cards">${list.filter((b) => b.group === g).map(bannerCard).join("")}</div></details>`).join("")}
      <details id="gp-custom" ${formOpen ? "open" : ""}><summary>Add a banner yourself</summary>
        <form class="gp-fields" id="gp-custom-form">
          <label class="f" for="gp-c-name"><span>Name</span><input id="gp-c-name" type="text" maxlength="60" required></label>
          <label class="f" for="gp-c-pool"><span>Type</span><select id="gp-c-pool">${Object.entries(data().pools).map(([id, p]) => `<option value="${id}">${esc(p.label)}</option>`).join("")}</select></label>
          <label class="f" for="gp-c-start"><span>Opens</span><input id="gp-c-start" type="date" required></label>
          <label class="f" for="gp-c-end"><span>Closes</span><input id="gp-c-end" type="date" required></label>
          <button class="btn" type="submit">Add banner</button>
        </form><p class="hint" id="gp-custom-msg" role="status"></p></details>
      <p class="hint">Banner list from ${esc(data().asOf)}. Times are in your time zone.</p>`;
  }

  const number = (id, label, value, attrs, max) =>
    `<label class="f" for="${id}"><span>${esc(label)}</span><input id="${id}" type="number" inputmode="numeric" min="0" ${max ? `max="${max}"` : ""} step="1" value="${value}" ${attrs}></label>`;
  const check = (id, label, on, attrs) =>
    `<label class="f chk" for="${id}"><input id="${id}" type="checkbox" ${on ? "checked" : ""} ${attrs}><span>${esc(label)}</span></label>`;

  function renderInputs() {
    const d = data(), s = mine(), inc = d.income;
    const amount = (x) => [x.jade && `${num(x.jade)} ${d.money}`, x.passes && `${num(x.passes)} ${d.pass[x.passes === 1 ? 0 : 1]}`].filter(Boolean).join(" and ");
    const live = Date.now() < moment(inc.versionEnd, server());
    $("#gp-inputs").innerHTML = `<h2>What you have</h2>
      <div class="gp-fields">${d.wallet.map((w) => number(`gp-w-${w.id}`, w.label, s.wallet[w.id] || 0, `data-gp="wallet" data-id="${w.id}"`)).join("")}</div>
      <h3>Pity</h3>
      <p class="hint">Rolls since your last ${esc(top())}, from ${esc(d.where)}. Tick guaranteed if that ${esc(top())} wasn't the featured one.</p>
      ${Object.entries(d.pools).map(([id, p]) => `<div class="gp-pity">
        ${number(`gp-p-${id}`, `${p.label} pity`, s.pity[id] || 0, `data-gp="pity" data-id="${id}"`, p.hard - 1)}
        ${check(`gp-g-${id}`, p.sureLabel || "Next is guaranteed", s.sure[id], `data-gp="sure" data-id="${id}" aria-label="${esc(`${p.label}: ${p.sureLabel || "Next is guaranteed"}`)}"`)}</div>`).join("")}
      <h2>What you'll earn</h2>
      ${inc.recurring.map((r) => check(`gp-r-${r.id}`, `${r.label}: ${amount(r)} a ${r.every}`, s.recurring[r.id] ?? r.on, `data-gp="recurring" data-id="${r.id}"`)).join("")}
      <div class="gp-fields">${number("gp-steady", inc.steady.label, s.steady ?? inc.steady.jade, 'data-gp="amount" data-id="steady"')}</div>
      <p class="hint">${esc(inc.steady.hint)}</p>
      ${live ? `<h3>Still to collect in ${esc(inc.version)}</h3><p class="hint">Tick what you haven't collected yet.</p>
        ${inc.oneOff.filter((o) => !o.until || moment(o.until, server()) > Date.now()).map((o) => check(`gp-o-${o.id}`, `${o.label}: ${amount(o)}`, s.oneOff[o.id] ?? o.on, `data-gp="oneOff" data-id="${o.id}"`)).join("")}` : ""}
      <h3>Later versions</h3>
      <div class="gp-fields">${number("gp-laterJade", `Event ${d.money} per version`, s.laterJade ?? inc.later.jade, 'data-gp="amount" data-id="laterJade"')}
        ${number("gp-laterPasses", `Free ${d.pass[1]} per version`, s.laterPasses ?? inc.later.passes, 'data-gp="amount" data-id="laterPasses"')}</div>
      <p class="hint">These two are guesses based on ${esc(inc.version)}.</p>`;
  }

  function renderResults() {
    const d = data(), s = mine(), list = banners(), rows = plan(list), last = horizon(list);
    const now = Date.now(), have = rolls(d, s.wallet);
    const capOf = (t) => rollsBy(t.end ?? last);
    const pools = Object.fromEntries(Object.entries(d.pools).map(([id, rule]) => [id,
      { rule, share: s.measured && rule.measured ? rule.measured : rule.share, pity: s.pity[id] || 0, guaranteed: s.sure[id] }]));
    const caps = rows.map(capOf);
    const res = simulate(rows.map((t, i) => ({ pool: t.pool, copies: t.copies, cap: caps[i], banner: t.banner.id })), pools);
    const level = (t, n) => { const p = d.pools[t.pool]; return `${p.level}${n - 1 + p.from}`; };
    const focus = document.activeElement?.id;

    $("#gp-plan").innerHTML = `<h2>Your plan</h2>
      ${rows.length ? `<p class="gp-lead">${rows.length === 1 ? "Chance of getting it" : `Chance of getting all ${rows.length}`}: <b>${percent(res.all, res.targets.every((r, i) => caps[i] >= r.worst))}</b></p>
      <ol class="gp-plan">${rows.map((t, i) => {
        const r = res.targets[i], short = r.p90 - caps[i], p = d.pools[t.pool];
        const up = i > 0 && !mustPrecede(rows[i - 1], t), down = i < rows.length - 1 && !mustPrecede(t, rows[i + 1]);
        const by = t.end === null ? `by ${date(last)}, the last date listed` : `by ${t.banner.estimated ? "about " : ""}${date(t.end)}`;
        return `<li><header><h4>${esc(t.name)}</h4><b class="gp-chance ${r.chance >= 0.8 ? "good" : r.chance >= 0.5 ? "" : "low"}">${percent(r.chance, caps[i] >= r.worst)}</b></header>
          <div class="gp-bar" aria-hidden="true"><i style="width:${(r.chance * 100).toFixed(1)}%"></i></div>
          <p>You'll have <b>${rollCount(caps[i])}</b> in total ${by}. ${i ? "Everything down to here" : "This"} takes ${num(r.p50)} or fewer half the time, and ${num(r.p90)} or fewer nine times in ten.</p>
          <p class="${short > 0 ? "gp-short" : "gp-ok"}">${short > 0 ? `${rollCount(short, "more ")} (${num(short * d.jadePerRoll)} ${d.money}) would ${i ? "get you everything down to here" : "get you this"} nine times in ten.` : "Your rolls cover at least nine times in ten."}</p>
          <div class="gp-row"><label for="gp-n-${esc(t.id)}">Copies</label><select id="gp-n-${esc(t.id)}" data-gp="copies" data-id="${esc(t.id)}">${Array.from({ length: p.max }, (_, n) =>
            `<option value="${n + 1}" ${n + 1 === t.copies ? "selected" : ""}>${n + 1} (${level(t, n + 1)})</option>`).join("")}</select>
            <button class="gp-link" id="gp-up-${esc(t.id)}" data-gp="up" data-id="${esc(t.id)}" ${up ? "" : "disabled"} aria-label="Roll for ${esc(t.name)} earlier">Earlier</button>
            <button class="gp-link" id="gp-down-${esc(t.id)}" data-gp="down" data-id="${esc(t.id)}" ${down ? "" : "disabled"} aria-label="Roll for ${esc(t.name)} later">Later</button>
            <button class="gp-link" data-gp="toggle" data-id="${esc(t.id)}" aria-label="Remove ${esc(t.name)} from the plan">Remove</button></div></li>`;
      }).join("")}</ol>
      <p class="hint">The plan spends rolls from top to bottom and stops at each one once you have it. Copies start from none owned. ${esc(d.refund)} you get back while rolling isn't counted, so real results are slightly better.</p>`
      : '<p class="hint">Press + on a banner to plan for it. You\'ll see your chance of getting it and how many rolls to save.</p>'}
      ${d.measured ? check("gp-measured", d.measured, s.measured, 'data-gp="measured"') : ""}`;

    const ends = [...new Map(list.filter((b) => b.end !== null).map((b) => [b.end, b])).keys()].sort((a, b) => a - b);
    const most = Math.max(1, rollsBy(last), have);
    const line = (label, names, n, extra) => `<tr><th scope="row">${esc(label)}${names ? `<small>${esc(names)}</small>` : ""}</th>
      <td><div class="gp-bar" aria-hidden="true"><i style="width:${(n / most * 100).toFixed(1)}%"></i></div></td><td class="gp-n">${num(n)}<small>${extra}</small></td></tr>`;
    $("#gp-rolls").innerHTML = `<h2>Projected rolls</h2>
      <table class="gp-table"><tbody>${line("Now", "", have, "saved")}
      ${ends.map((t) => {
        const closing = list.filter((b) => b.end === t), n = rollsBy(t);
        return line(`${closing.some((b) => b.estimated) ? "About " : ""}${date(t)}`, `${closing.map((b) => b.items[0].name).join(", ")} close${closing.length === 1 ? "s" : ""}`, n, `+${num(n - have)}`);
      }).join("")}</tbody></table>
      <p class="hint">Totals if you spend nothing before that date.</p>`;
    if (focus && document.activeElement?.id !== focus) {
      const el = document.getElementById(focus);
      if (el && root.contains(el)) el.focus();
    }
  }

  function renderImport() {
    const root = $("#gp-import"), cfg = data().history;
    root.hidden = !importOpen;
    $("#gp-import-open").setAttribute("aria-expanded", String(importOpen));
    if (!importOpen) return;
    const p = found?.profiles[found.pick], next = p && joined(p), sum = p && summarize(next, cfg, data().pools);
    const label = (id) => data().pools[id]?.label || cfg.extra[id];
    const last = sum && Math.max(...Object.values(sum).map((x) => x.last || 0));
    root.innerHTML = `<h2>Import your ${esc(data().roll)} history</h2>
      ${p ? `<p>Found in ${esc(found.source)}: ${rollCount(Object.values(p.pools).reduce((n, x) => n + x.length, 0))}.${!next.kept ? "" : next.added ? ` ${num(next.added)} ${next.added === 1 ? "is" : "are"} new. Your history from ${esc(names(sourcesOf(mine().history)))} is kept, and ${next.added === 1 ? "it's" : "they're"} added to it.` : ` None are new: you already have them from ${esc(names(sourcesOf(mine().history)))}.`}</p>
        ${next.warn ? `<p class="alert">${esc(next.warn)}</p>` : ""}
        ${found.profiles.length > 1 ? `<label class="f" for="gp-profile"><span>Account</span><select id="gp-profile" data-gp="profile">${found.profiles.map((x, i) => `<option value="${i}" ${i === found.pick ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</select></label>` : ""}
        <table class="gp-table"><tbody>${Object.entries(sum).map(([id, x]) => { const rule = data().pools[id];
          return `<tr><th scope="row">${esc(label(id))}<small>${rollCount(x.total)}</small></th><td class="gp-n">Pity ${x.pity}<small>${!rule ? "" : rule.resets ? "Set your Fate Point by hand" : x.sure ? "Next is guaranteed" : "Not guaranteed"}</small></td></tr>`; }).join("")}</tbody></table>
        <p class="alert">The latest one is from ${when(last)}. ${found.source === "the game" ? "New ones can take an hour to show up." : "If you've rolled since then, update the source first, or correct the pity by hand after importing."}</p>
        ${p.unknown ? `<p class="alert">${num(p.unknown)} items are newer than this planner. Check the pity numbers.</p>` : ""}
        <div class="gp-row"><button class="btn" data-gp="use">Use this</button><button class="btn ghost" data-gp="discard">Cancel</button></div>`
      : `<h3>From StarDB</h3>
        <form id="gp-stardb" class="gp-get"><label class="f" for="gp-uid"><span>Your UID</span><input id="gp-uid" type="text" inputmode="numeric" autocomplete="off" maxlength="10" value="${esc(getUid(game().id))}"></label>
          <button class="btn" type="submit" ${busy ? "disabled" : ""}>Import from StarDB</button></form>
        <p class="hint">Sends the UID to stardb.gg and reads the public history there. If yours isn't there yet, <a href="${esc(cfg.stardb.page)}" target="_blank" rel="noopener">add it on StarDB</a> first. StarDB shows histories to anyone who has the UID.</p>
        ${LOCAL ? `<h3>From the game, on Windows</h3>
        <p class="hint">Reads ${esc(cfg.official.reach)} straight from HoYoverse and adds it to a history you've already imported. For older ${esc(data().rolls)}, import from StarDB or a file first.</p>
        <details id="gp-link" ${linkOpen ? "open" : ""}><summary>Show the steps</summary><ol class="gp-steps">
          <li>On this PC, open the game and go to ${esc(cfg.official.open)}. Wait until the list shows.</li>
          <li>Open PowerShell from the Start menu, paste this and press Enter. It reads the game's log and its browser cache to find your history link, copies it, and changes nothing.
            <pre id="gp-command" tabindex="0" aria-label="Command">${esc(command(cfg.official))}</pre>
            <button class="btn ghost" data-gp="copy">Copy the command</button></li>
          <li><form id="gp-game" class="gp-get"><label class="f" for="gp-pasted"><span>Paste what it copied</span><textarea id="gp-pasted" rows="2" autocomplete="off" spellcheck="false" required></textarea></label>
            <button class="btn" type="submit" ${busy ? "disabled" : ""}>Read my ${esc(data().rolls)}</button></form></li></ol>
          <p class="alert">The link holds a temporary key to your ${esc(data().roll)} records. The planner sends it only to HoYoverse, uses it once and doesn't save it. Don't share it with anyone or post it in a chat.</p>
          <p class="hint">HoYoverse hasn't approved this. Its terms broadly restrict copying data from its services without permission, though they don't mention ${esc(data().roll)} trackers. Whether to use it is up to you.</p></details>` : ""}
        <h3>From a file</h3>
        <label class="f" for="gp-file"><span>${cfg.paimon ? "Paimon.moe export, or UIGF" : `UIGF${cfg.shared.game === "hkrpg" ? " or SRGF" : ""}, from a history tool`}</span><input id="gp-file" type="file" accept=".json,application/json" data-gp="file"></label>
        <p class="hint">${cfg.paimon ? 'On <a href="https://paimon.moe/settings" target="_blank" rel="noopener">Paimon.moe\'s settings</a>, export your data and pick the downloaded <code>paimon-moe-local-data.json</code>. ' : ""}Files are read in this browser and aren't sent anywhere.</p>`}
      <p class="hint" id="gp-import-msg" role="status">${esc(importNote)}</p>`;
  }

  function renderHistory() {
    const h = mine().history, root = $("#gp-history"), d = data();
    root.hidden = !h;
    if (!h) return;
    const word = { won: "won", lost: "lost", guaranteed: "guaranteed" };
    root.innerHTML = `<h2>Your ${esc(d.roll)} history</h2>
      ${Object.entries(h.pools).map(([id, x]) => {
        const rule = d.pools[id], won = x.fives.filter((f) => f.result === "won").length, lost = x.fives.filter((f) => f.result === "lost").length;
        const sound = x.fives.filter((f) => !f.off), off = x.fives.filter((f) => f.off);
        const mean = sound.length ? sound.reduce((n, f) => n + f.pity, 0) / sound.length : 0;
        const stat = (k, v) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`;
        return `<h3>${esc(rule?.label || d.history.extra[id])}</h3><dl class="gp-stats">${stat(d.rolls[0].toUpperCase() + d.rolls.slice(1), num(x.total))}${stat(`${top()}s`, num(x.fives.length))}
          ${mean ? stat("Average pity", mean.toFixed(1)) : ""}${rule && won + lost ? stat(`${rule.contest} won`, `${won} of ${won + lost}`) : ""}</dl>
          ${off.length ? `<p class="hint">Your history is missing ${esc(d.rolls)}, or has some twice, before ${off.map((f) => `${esc(f.name)} on ${date(f.time)}, ${new Date(f.time).getFullYear()}`).join("; ")}. The average leaves ${off.length === 1 ? "that one" : "those"} out.</p>` : ""}
          ${x.fives.length ? `<details class="gp-fives"><summary>${esc(top())}s, newest first</summary><ol>${x.fives.slice().reverse().map((f) =>
            `<li><span>${esc(f.name)}<small>${date(f.time)}, ${new Date(f.time).getFullYear()}</small></span><span class="gp-n">${f.off ? "?" : f.pity}${f.result ? `<small class="${f.result === "lost" ? "gp-short" : ""}">${word[f.result]}</small>` : ""}</span></li>`).join("")}</ol></details>` : ""}`;
      }).join("")}
      <p class="hint">From ${esc(names(sourcesOf(h)))}, imported ${date(h.at)}. Your oldest ${esc(d.rolls)} may not be in it. <button class="gp-link" data-gp="forget">Delete this history</button></p>`;
  }

  function render() {
    if (!data()) {
      root.innerHTML = `<div class="gacha"><section class="panel"><h2>Gacha planner</h2>
        <p class="hint">The gacha planner isn't set up for ${esc(game().name)} yet.</p></section></div>`;
      return;
    }
    root.innerHTML = `<div class="gacha">
      <div class="gp-top"><h2>Gacha planner</h2><button class="btn" id="gp-import-open" data-gp="import" aria-controls="gp-import">Import my ${esc(data().rolls)}</button><label class="f" for="gp-server"><span>Server</span><select id="gp-server" data-gp="server">${Object.entries(SERVERS).map(([k, v]) =>
        `<option value="${k}" ${k === server() ? "selected" : ""}>${esc(v.label)}</option>`).join("")}</select></label></div>
      <section class="panel" id="gp-import" hidden></section>
      <div class="gp-grid">
        <div class="gp-col"><section class="panel" id="gp-banners"></section><section class="panel" id="gp-inputs"></section></div>
        <div class="gp-col"><section class="panel" id="gp-plan" aria-live="off"></section><section class="panel" id="gp-rolls"></section><section class="panel" id="gp-history" hidden></section></div>
      </div></div>`;
    if (shown !== game().id) { shown = game().id; found = null; importOpen = false; importNote = ""; busy = 0; linkOpen = false; }
    renderImport(); renderBanners(); renderInputs(); renderResults(); renderHistory();
  }
  let shown = null;

  /** What the saved history becomes with a found one added: { pools, kept, added, warn }. */
  function joined(p) {
    const h = mine().history, here = names(sourcesOf(h)), rolled = data().rolls;
    if (!h) return { pools: p.pools };
    if (!h.pulls) return { pools: p.pools, warn: `Your saved history is from an older version of the planner, so this replaces it. To keep older ${rolled}, cancel and import from ${here} again first.` };
    const all = join(unpack(h.pulls), p.pools);
    if ((h.uid && p.uid && h.uid !== p.uid) || all.other) return { pools: p.pools, warn: `This looks like a different account from the history you have from ${here}. Using it replaces that history.` };
    const label = (id) => data().pools[id]?.label || data().history.extra[id];
    return { pools: all.pools, kept: true, added: all.added,
      warn: all.gaps.length ? `Some ${rolled} may be missing between the two histories in ${names(all.gaps.map(label))}, so check the pity and the guarantee there.` : "" };
  }

  /** Runs a reader and shows what it found. Ignores it if the game or import changed meanwhile. */
  let turn = 0;
  async function bring(work, note) {
    const mineTurn = ++turn, id = game().id;
    busy = 1; importNote = note; renderImport();
    let next = null, message = "";
    try { next = await work(); } catch (err) { message = err.message || "The import failed."; }
    if (mineTurn !== turn || id !== game().id) return;
    busy = 0; importNote = message;
    if (next && !next.profiles.some((p) => Object.values(p.pools).some((x) => x.length))) importNote = next.source === "StarDB" ? `StarDB has no ${data().rolls} for this UID. Check the number, or add your history on StarDB first.` : `The game shows no ${data().rolls} in its history.`;
    else if (next) found = { ...next, pick: 0 };
    renderImport();
    $(found ? '[data-gp="use"]' : linkOpen ? "#gp-pasted" : "#gp-uid")?.focus();
  }

  function useFound() {
    const s = mine(), p = found.profiles[found.pick], next = joined(p), pools = summarize(next, data().history, data().pools);
    for (const [id, rule] of Object.entries(data().pools)) {
      if (!pools[id]) continue;
      s.pity[id] = Math.min(pools[id].pity, rule.hard - 1);
      if (!rule.resets) s.sure[id] = pools[id].sure;
    }
    s.history = { sources: [...new Set([...(next.kept ? sourcesOf(s.history) : []), found.source])], at: Date.now(), pools,
      uid: p.uid || (next.kept && s.history.uid) || "", pulls: pack(next.pools) };
    found = null; importOpen = false; linkOpen = false; importNote = "";
    save(); render(); $("#gp-import-open").focus();
  }

  /* ---------- events ---------- */

  const whole = (el) => Math.min(Number(el.max) || 9999999, Math.max(0, Math.floor(Number(el.value) || 0)));

  root.addEventListener("click", (e) => {
    const t = e.target.closest("[data-gp]"), a = t?.dataset.gp, id = t?.dataset.id;
    if (a === "import") { importOpen = !importOpen; found = null; importNote = ""; renderImport(); if (importOpen) $("#gp-uid").focus(); return; }
    if (a === "use") { useFound(); return; }
    if (a === "discard") { found = null; renderImport(); $("#gp-uid").focus(); return; }
    if (a === "copy") {
      navigator.clipboard.writeText($("#gp-command").textContent).then(() => { t.textContent = "Copied"; }, () => { getSelection().selectAllChildren($("#gp-command")); t.textContent = "Press Ctrl+C to copy"; });
      return;
    }
    if (a === "forget") { delete mine().history; save(); renderHistory(); $("#gp-import-open").focus(); return; }
    if (!["toggle", "up", "down", "uncustom"].includes(a)) return;
    const rows = plan(banners()), i = rows.findIndex((r) => r.id === id);
    if (a === "toggle") setPlan(i < 0 ? [...rows, { id, copies: 1 }] : rows.filter((r) => r.id !== id));
    else if (a === "uncustom") { mine().custom = mine().custom.filter((c) => c.id !== id); setPlan(rows.filter((r) => r.id !== id)); }
    else { const j = a === "up" ? i - 1 : i + 1; [rows[i], rows[j]] = [rows[j], rows[i]]; setPlan(rows); }
    save();
    if (a === "toggle" || a === "uncustom") {
      const from = t.id;
      renderBanners();
      if (from) document.getElementById(from)?.focus();
    }
    renderResults();
  });

  root.addEventListener("change", (e) => {
    const t = e.target, a = t.dataset?.gp, id = t.dataset?.id, s = mine();
    if (!a) return;
    if (a === "file") { const file = t.files[0]; if (file) bring(async () => readFile(await file.text(), data().history), "Reading the file…"); return; }
    if (a === "profile") { found.pick = Number(t.value); renderImport(); $("#gp-profile").focus(); return; }
    if (a === "server") { store.server = t.value; save(); render(); $("#gp-server").focus(); return; }
    if (a === "wallet" || a === "pity") s[a][id] = t.value = whole(t);
    else if (a === "amount") s[id] = t.value = whole(t);
    else if (a === "sure" || a === "recurring" || a === "oneOff") s[a][id] = t.checked;
    else if (a === "measured") s.measured = t.checked;
    else if (a === "copies") setPlan(plan(banners()).map((r) => (r.id === id ? { ...r, copies: Number(t.value) } : r)));
    else return;
    save(); renderResults();
  });

  root.addEventListener("toggle", (e) => { if (e.target.id === "gp-link") linkOpen = e.target.open; }, true);

  root.addEventListener("submit", (e) => {
    if (e.target.id === "gp-game") {
      e.preventDefault();
      const text = $("#gp-pasted").value, cfg = data().history, id = game().id;
      const progress = (pool, n) => {
        if (id !== game().id || !busy) return;
        importNote = `Reading ${data().pools[pool]?.label || cfg.extra[pool]}: ${num(n)} so far…`;
        const line = $("#gp-import-msg");
        if (line) line.textContent = importNote;
      };
      bring(() => fetchOfficial(text, cfg, progress), "Asking HoYoverse…"); // redraws the form, so the link is gone from the page
      return;
    }
    if (e.target.id === "gp-stardb") {
      e.preventDefault();
      const uid = $("#gp-uid").value.trim();
      setUid(game().id, uid);
      bring(() => fetchStarDb(uid, data().history), "Asking StarDB…");
      return;
    }
    if (e.target.id !== "gp-custom-form") return;
    e.preventDefault();
    const c = { name: $("#gp-c-name").value.trim(), pool: $("#gp-c-pool").value, start: $("#gp-c-start").value, end: $("#gp-c-end").value };
    const problem = !c.name ? "Give the banner a name." : c.end <= c.start ? "The closing date has to be after the opening date."
      : moment(`${c.end}T11:59`, server()) <= Date.now() ? "That banner has already closed." : "";
    if (problem) { $("#gp-custom-msg").textContent = problem; return; }
    mine().custom.push({ id: `own-${Date.now().toString(36)}`, ...c });
    save(); renderBanners(); renderResults();
    $("#gp-custom-msg").textContent = `Added ${c.name}. Press + on its card to plan for it.`;
  });

  return { render };
}
