// The gacha planner page: banners, savings, income and the odds of a plan.
// Each game's banners and rules live in their own file and are listed here.
import { bannerQuestion, compareQuestion, related } from "../ask-ai.js";
import { askAi } from "../ask-ai-ui.js";
import { createBattlePass } from "../battle-pass-ui.js";
import { SERVERS, guessServer, serverOfUid, timeLeft } from "../endgame.js";
import { img } from "../icons.js";
import { HOME } from "../hoyolab-pages.js";
import { getUid, setUid } from "../uids.js";
import { byMonth, byPity, columns, watch } from "./charts.js";
import { endgame, readRecords } from "./endgame.js";
import { withEvents } from "./events.js";
import { gainFor, gainText, noGain } from "./gains.js";
import { command, isCopied, readCopied, script } from "./game-link.js";
import { fetchStarDb, readFile, summarize } from "./history.js";
import { earnings, inTimeOrder, income, leftovers, moment, mustPrecede, rate, remaining, rolls, simulate } from "./math.js";
import { inHistory, inRoster, owned } from "./owned.js";
import { picture } from "./pictures.js";
import { DATA, guarantee, history, joined, keep, names, poolLabel, save, saved, sourcesOf, store } from "./saved.js";

// The script for reading pulls from the game needs Windows. Elsewhere its steps start folded.
const WINDOWS = /Windows/.test(navigator.userAgent);

/** What the squad planner saved, read only. */
function squadData() {
  try { return JSON.parse(localStorage.getItem("squad-planner:v1")) || {}; } catch { return {}; }
}
/** The squad planner's server choice, as a first guess. */
const squadServer = () => squadData().server || serverOfUid(getUid("hsr"));

export function createPage({ root, game, esc }) {
  const battlePass = createBattlePass({ root: () => root.querySelector("#gp-pass"), game, esc, saved: squadData });
  let live = null;
  /** The game's banners and rules, with the player's own events when they were imported. */
  function data() {
    const id = game().id;
    if (live?.id !== id) {
      live = { id, data: withEvents(DATA[id], squadData().hoyo?.[id]?.events, server(), HOME[id]) };
      // The page draws in one go, so this is read once each time.
      queueMicrotask(() => { live = null; });
    }
    return live.data;
  }
  const top = () => data().top || "5-star";
  const mine = () => saved(game().id);
  const server = () => store.server || squadServer() || guessServer(-new Date().getTimezoneOffset() / 60);
  const $ = (sel) => root.querySelector(sel);
  const num = (n) => Math.round(n).toLocaleString("en-US");
  const rollCount = (n, more = "") => `${num(n)} ${more}${n === 1 ? data().roll : data().rolls}`;
  /** What an import found, waiting for the user to accept it. */
  let found = null, importOpen = false, importNote = "", busy = 0, linkOpen = WINDOWS;
  /** The date picked for the breakdown, and the banner type picked for the history. Null means the usual one. */
  let upTo = null, pool = null;
  const when = (ms) => new Date(ms).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
  const date = (ms) => new Date(ms).toLocaleDateString(undefined, { month: "short", day: "numeric" });
  /** With the year when it isn't this one. */
  const dated = (ms) => (new Date(ms).getFullYear() === new Date().getFullYear() ? date(ms) : `${date(ms)}, ${new Date(ms).getFullYear()}`);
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

  /** Each endgame mode with what it pays. Star Rail's results come from the squad planner, read only. */
  function modes() {
    const done = squadData().done || {}, now = Date.now();
    return endgame(data().income.modes, mine().modes, readRecords(game().id, game().modes, done, server(), now), now, server());
  }
  const incomeBy = (t) => income(data(), mine(), Date.now(), t, server(), modes());
  const rollsBy = (t) => rolls(data(), mine().wallet, incomeBy(t));
  /** The last date the planner knows. Banners with no end date are counted up to it. */
  const horizon = (list) => Math.max(Date.now(), ...list.map((b) => b.end || 0));

  /** Copies the player has of a banner item: { n, from, history, roster, known }. */
  function have(item) {
    const id = game().id, p = data().pools[item.pool];
    if (!sources) {
      sources = { roster: squadData().roster || {}, history: history(id) };
      // The page draws in one go, so this is read once each time.
      queueMicrotask(() => { sources = null; });
    }
    const h = inHistory(sources.history, item), r = inRoster(sources.roster, id, game().characters, item, !!p.copy);
    return { ...owned({ history: h, roster: r, own: mine().owned[item.id], max: p.max }), history: h, roster: r, known: h !== null || r !== null };
  }
  let sources = null;
  const levelOf = (item, n) => { const p = data().pools[item.pool]; return `${p.level}${n - 1 + p.from}`; };

  /** Whether the next top item of a type is guaranteed and why, or a checkbox when the history can't tell. */
  function sureHtml(id, box, label) {
    const { on, last, own } = guarantee(game().id, id), rule = data().pools[id], five = esc(top());
    if (!last) return check(box, label, on, `data-gp="sure" data-id="${id}" aria-label="${esc(`${rule.label}: ${label}`)}"`);
    const got = `${dated(last.time)} (${esc(last.name)})`;
    const why = own ? ", set by you." : on ? `, because you lost the last ${esc(rule.contest)} on ${got}.` : `, because your last ${five} was a featured one, on ${got}.`;
    return `<p class="gp-guar ${on ? "gp-ok" : ""}"><b>${on ? "Guaranteed" : "Not guaranteed"}</b>${why}
      <button class="gp-link" id="${box}" data-gp="flip" data-id="${id}" aria-label="${esc(`${rule.label}: ${own ? "use what my history says" : `correct this to ${on ? "not guaranteed" : "guaranteed"}`}`)}">${own ? "Use my history" : "Correct this"}</button></p>`;
  }

  /* ---------- estimated gains ---------- */

  let gains = Promise.resolve(), gainsFor = "";
  const gainsKnown = new Map();
  const NO_GAIN = "No estimate of the damage gain yet.";
  function gainHtml(level, x) {
    const link = ([name, url], text = name) => `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(text)}</a>`;
    if (!x || x.reason) return [esc(x?.reason || NO_GAIN), ...(x?.sources || []).map((s) => link(s, `Compare on ${s[0]}`))].join(" ");
    const list = [...x.others.map((o) => `Over ${o.over}: ${gainText({ ...o, over: "" })}`), ...x.notes];
    return `<b class="${noGain(x) ? "none" : ""}">${esc(`${level}: ${gainText(x)}`)}</b>${x.others.length ? ", depending on what it replaces" : ""}
      <details><summary>What this assumes</summary>${list.map((s) => `<p>${esc(s)}</p>`).join("")}${x.sources.length ? `<p>Source: ${x.sources.map((s) => link(s)).join(", ")}</p>` : ""}</details>`;
  }
  /** Fills the places left for gains, one at a time, since the damage engine takes a moment. */
  function fillGains(box) {
    const g = game(), items = new Map(banners().flatMap((b) => b.items.map((i) => [i.id, { ...i, wearer: b.items[0].pic }])));
    // They change only with the characters the squad planner has saved.
    const now = JSON.stringify(squadData().roster || {});
    if (now !== gainsFor) { gainsFor = now; gainsKnown.clear(); }
    for (const el of $(box).querySelectorAll("[data-gain]")) {
      const { gain: id, owned: n, goal, level } = el.dataset, item = items.get(id), key = [g.id, id, n, goal].join();
      if (gainsKnown.has(key)) { el.innerHTML = gainHtml(level, gainsKnown.get(key)); continue; }
      gains = gains.then(async () => {
        if (!el.isConnected) return;
        const x = await measure(g, item, Number(n), Number(goal), key, now);
        if (el.isConnected) el.innerHTML = gainHtml(level, x);
      });
    }
  }
  /** Works out one gain and keeps it. `now` is the saved characters it was asked for. */
  async function measure(g, item, n, goal, key = [g.id, item.id, n, goal].join(), now = gainsFor) {
    if (gainsKnown.has(key)) return gainsKnown.get(key);
    let x = null;
    try { x = await gainFor({ game: g, item, wearer: item.wearer, isCharacter: !!DATA[g.id].pools[item.pool].copy, owned: n, goal }); } catch { /* shown as no estimate */ }
    if (now === gainsFor) gainsKnown.set(key, x);
    return x;
  }
  /** A place for one item's gain. A character's first copy has nothing to be compared with. */
  const gainSlot = (i, n, goal) => (goal > n && (n || !data().pools[i.pool].copy) ? `<div class="gp-gain" data-gain="${esc(i.id)}" data-owned="${n}" data-goal="${goal}" data-level="${levelOf(i, goal)}">Working out the damage gain…</div>` : "");

  /* ---------- rendering ---------- */

  /** Marks an item that has had a banner before. It comes from published banner lists, not the player's history. */
  const rerunTag = (i) => (i.rerun ? `<span class="gp-tag again">Rerun, first in ${esc(i.rerun)}</span>` : "");

  /** What the player has of one banner item, which they can correct. */
  function haveRow(i, only) {
    const x = have(i), d = data(), p = d.pools[i.pool], id = `gp-h-${i.id}`;
    const from = { roster: "From your imported characters", history: `From your ${d.roll} history`, you: "Set by you" }[x.from]
      || (x.known ? `Not in your ${[x.roster !== null && "imported characters", x.history !== null && `${d.roll} history`].filter(Boolean).join(" or ")}` : "");
    const none = x.from === "you" ? "None" : x.known ? "None found" : "Not set";
    return `<div class="gp-have ${x.n ? "yes" : ""}"><label for="${esc(id)}">${only ? "You have" : p.copy ? "Character" : esc(i.name)}${only || p.copy ? "" : ` ${rerunTag(i)}`}</label>
      <select id="${esc(id)}" data-gp="have" data-id="${esc(i.id)}" aria-label="${esc(`What you have of ${i.name}`)}">${Array.from({ length: p.max + 1 }, (_, n) => `<option value="${n}" ${n === x.n ? "selected" : ""}>${n ? levelOf(i, n) : none}</option>`).join("")}</select>
      ${from ? `<small>${esc(from)}</small>` : ""}${x.n < p.max ? gainSlot(i, x.n, x.n + 1) : ""}</div>`;
  }

  function bannerCard(b) {
    const now = Date.now(), live = b.start <= now;
    const planned = new Set(mine().plan.map((p) => p.id));
    const about = b.estimated ? "about " : "";
    const time = !live ? `Opens ${about}${b.estimated ? date(b.start) : when(b.start)}, closes ${about}${b.estimated ? date(b.end) : when(b.end)}`
      : b.end === null ? "Open, no end date" : `Closes ${when(b.end)}, ${timeLeft(b.end - now)} left`;
    const art = b.items.map((i, n) => img(picture(game().id, { id: i.pic, name: i.name }, true), { cls: n ? "gp-arm" : "gp-art", size: n ? 60 : 124, name: i.name.replace(" •", "") })).join("");
    return `<article class="gp-card ${live ? "live" : ""}">
      <div class="gp-pics">${art}</div>
      <header><h4>${esc(b.items[0].name)}</h4>${rerunTag(b.items[0])}${b.estimated ? '<span class="gp-tag">Dates not official</span>' : ""}
        ${b.custom ? `<button class="gp-link" data-gp="uncustom" data-id="${esc(b.id)}" aria-label="Delete ${esc(b.items[0].name)}">Delete</button>` : ""}</header>
      <p class="gp-sub">${esc([b.items[0].about, b.version].filter(Boolean).join(" · "))}</p>
      <p class="gp-time">${esc(time)}</p>
      ${b.note ? `<p class="gp-sub">${esc(b.note)}</p>` : ""}
      <div class="gp-haves">${b.items.length > 1 ? '<p class="gp-sub">You have</p>' : ""}${b.items.map((i) => haveRow(i, b.items.length === 1)).join("")}</div>
      <div class="gp-adds">${b.items.map((i) => {
        const p = data().pools[i.pool], on = planned.has(i.id), n = have(i).n, next = n + 1;
        if (n >= p.max && !on) return `<span class="gp-sub">${esc(p.copy ? "Character" : i.name)}: nothing left to get</span>`;
        const goal = on ? Math.max(n, mine().plan.find((x) => x.id === i.id).copies) : next;
        const label = p.copy && goal > 1 ? `${p.copy} ${goal - 1 + p.from}` : goal > 1 ? `${i.name} ${levelOf(i, goal)}` : b.items.length > 1 && i === b.items[0] ? "Character" : i.name;
        return `<button class="btn ${on ? "" : "ghost"}" id="gp-add-${esc(i.id)}" data-gp="toggle" data-id="${esc(i.id)}" aria-pressed="${on}" aria-label="${esc(`${on ? "Remove" : "Plan"} ${i.name}${goal > 1 ? ` ${levelOf(i, goal)}` : ""}`)}">${on ? "✓" : "+"} ${esc(label)}</button>`;
      }).join("")}<button class="btn ghost" data-gp="ask" data-id="${esc(b.id)}" aria-label="${esc(`Ask AI if ${b.items[0].name} is worth it`)}">Ask AI</button></div></article>`;
  }

  /* ---------- asking an AI ---------- */

  /** Opens a short question about one banner: what the player has, their rolls and the chance. */
  function ask(b) {
    const g = game(), d = data(), s = mine(), now = Date.now(), all = banners(), [main] = b.items, ownedNow = b.items.map(have), known = ownedNow.some((x) => x.known);
    const roster = squadData().roster || {}, imported = Object.keys(roster).some((k) => k.startsWith(`${g.id}:`));
    const saving = rolls(d, s.wallet), by = b.end === null ? null : rollsBy(b.end), open = b.start <= now, wants = b.items.map((i, k) => ({ i, n: ownedNow[k].n })).filter(({ i, n }) => n < d.pools[i.pool].max);
    const about = b.estimated ? "about " : "", level = (i, n) => (d.pools[i.pool].copy && !n ? i.name : `${i.name} ${levelOf(i, n + 1)}`);
    const pityText = (id) => { const p = d.pools[id]; return `${p.label} pity: ${s.pity[id] || 0} of ${p.hard}, ${guarantee(g.id, id).on ? "and the next one is guaranteed to be the featured one" : p.resets ? "without a Fate Point" : `not guaranteed (${p.contest})`}`; };
    /** The chance of getting these one after the other, with nothing spent on other banners. */
    const chance = (list, cap) => { const r = simulate(list.map(({ i }) => ({ pool: i.pool, copies: 1, cap, banner: b.id })), poolsNow()); return percent(r.all, cap >= r.targets.at(-1).worst); };
    const chances = [...wants.map((x) => [x]), ...(wants.length > 1 ? [wants] : [])].map((list) => ({ what: names(list.map(({ i, n }) => level(i, n))), now: open && chance(list, saving), later: by !== null && (by > saving || !open) && chance(list, by) }));
    const text = (gainOf) => bannerQuestion({
      game: g, imported, chances, who: related({ item: main, about: main.about, roster, game: g, teams: squadData().teams }),
      b: { opens: open ? "" : `${about}${dated(b.start)}`, closes: b.end === null ? "" : `${about}${dated(b.end)}`, note: b.note },
      items: b.items.map((i, k) => ({ name: i.name, label: k ? d.pools[i.pool].label : "", has: ownedNow[k].n ? levelOf(i, ownedNow[k].n) : known || ownedNow[k].from === "you" ? "" : null, gain: gainOf(i, ownedNow[k].n) })),
      rolls: { word: d.rolls, now: num(saving), later: by !== null && by > saving ? num(by) : null },
      pity: [...new Set(b.items.map((i) => i.pool))].map(pityText),
      plan: mine().plan.map((p) => all.flatMap((x) => x.items).find((i) => i.id === p.id)?.name).filter((n) => n && !b.items.some((i) => i.name === n)),
      next: all.filter((x) => x.start > Math.max(now, b.start) && !x.group).slice(0, 4).map((x) => `${x.items[0].name} (${x.estimated ? "about " : ""}${date(x.start)})`),
    });
    const gainOf = (i, n) => { const x = gainsKnown.get([g.id, i.id, n, n + 1].join()); return x && !x.reason ? gainText(x) : ""; };
    // The page is already working these out for the cards, one at a time.
    const waiting = b.items.some((i, k) => gainSlot(i, ownedNow[k].n, ownedNow[k].n + 1) && ownedNow[k].n < d.pools[i.pool].max && !gainsKnown.has([g.id, i.id, ownedNow[k].n, ownedNow[k].n + 1].join()));
    const tip = [!imported && "import your characters in the squad planner", !saving && `enter your ${d.money} and pity under What you have`].filter(Boolean);
    const single = () => ({ text: text(gainOf), better: waiting ? gains.then(() => text(gainOf)) : null });

    // Comparing two: any item of the listed banners, each with the copy to go for.
    const items = all.flatMap((x) => x.items.map((i) => ({ ...i, banner: x, wearer: x.items[0].pic, n: have(i).n }))).filter((i) => i.n < d.pools[i.pool].max);
    const first = items.find((i) => i.banner.id === b.id), second = items.find((i) => i.banner.id !== b.id && mine().plan.some((p) => p.id === i.id)) || items.find((i) => i.banner.id !== b.id) || items.find((i) => i !== first);
    let on = false;
    const pair = first && second ? [{ id: first.id, goal: first.n + 1 }, { id: second.id, goal: second.n + 1 }] : null;
    const itemOf = (p) => items.find((i) => i.id === p.id), goalName = (i, goal) => (d.pools[i.pool].copy && goal === 1 ? i.name : `${i.name} ${levelOf(i, goal)}`);
    const picks = () => (!pair ? "" : `${check("ask-two", "Compare two options", on, 'data-pick="on"')}
      ${on ? pair.map((p, k) => { const i = itemOf(p), other = pair[1 - k].id, word = k ? "Or" : "Roll for";
        return `<div class="ask-pair"><label class="f" for="ask-i${k}"><span>${word}</span><select id="ask-i${k}" data-pick="item" data-k="${k}">${all.map((x) => { const list = items.filter((y) => y.banner.id === x.id && y.id !== other); return list.length ? `<optgroup label="${esc(`${x.items[0].name}${x.start > now ? `, ${x.estimated ? "about " : ""}${date(x.start)}` : ""}`)}">${list.map((y) => `<option value="${esc(y.id)}" ${y.id === p.id ? "selected" : ""}>${esc(y.name)}</option>`).join("")}</optgroup>` : ""; }).join("")}</select></label>
          <label class="f" for="ask-g${k}"><span>Up to</span><select id="ask-g${k}" data-pick="goal" data-k="${k}">${Array.from({ length: d.pools[i.pool].max - i.n }, (_, j) => i.n + 1 + j).map((g) => `<option value="${g}" ${g === p.goal ? "selected" : ""}>${esc(levelOf(i, g))}</option>`).join("")}</select></label></div>`; }).join("") : ""}`);
    const pick = (el) => {
      const p = pair[el.dataset.k];
      if (el.dataset.pick === "on") on = el.checked;
      else if (el.dataset.pick === "goal") p.goal = Number(el.value);
      else { p.id = el.value; p.goal = itemOf(p).n + 1; }
    };
    function compared() {
      const two = pair.map((p) => ({ ...p, i: itemOf(p) })), target = ({ i, goal }, cap) => ({ pool: i.pool, copies: goal - i.n, cap, banner: i.banner.id });
      const odds = (list) => { const r = simulate(list, poolsNow()); return percent(r.all, list.every((t, k) => t.cap >= r.targets[k].worst)); };
      const options = two.map((t) => {
        const { i, goal } = t, x = i.banner, live = x.start <= now, cap = x.end === null ? null : rollsBy(x.end), p = d.pools[i.pool], lead = x.items[0], isWeapon = !p.copy, h = have(i);
        const who = related({ item: lead, about: lead.about, roster, game: g, teams: squadData().teams }), soon = x.estimated ? "about " : "", hero = isWeapon && have(lead);
        return { name: goalName(i, goal), isWeapon, who, facts: isWeapon ? p.label : [who.element, who.type].filter(Boolean).join(" "), note: x.note, opens: live ? "" : `${soon}${dated(x.start)}`, closes: x.end === null ? "" : `${soon}${dated(x.end)}`,
          has: h.n ? levelOf(i, h.n) : h.known || h.from === "you" ? "" : null, forWhom: hero ? `${lead.name}, ${hero.n ? `who I have at ${levelOf(lead, hero.n)}` : hero.known || hero.from === "you" ? "who I don't have" : "and I'm not sure I have them"}` : "",
          pity: pityText(i.pool), now: live && odds([target(t, saving)]), later: cap !== null && (cap > saving || !live) && odds([target(t, cap)]), t };
      });
      // Both, in the order their dates allow, with everything saved by each closing date.
      const order = inTimeOrder(two.map((t) => ({ ...t, start: t.i.banner.start, end: t.i.banner.end })));
      const both = order.some((t) => t.end === null) ? "" : `${odds(order.map((t) => target(t, rollsBy(t.end))))} by the time they close, going for ${goalName(order[0].i, order[0].goal)} first`;
      const say = (gainFrom) => compareQuestion({ game: g, imported, both, rolls: { word: d.rolls, now: num(saving) },
        plan: mine().plan.filter((p) => !two.some((t) => t.id === p.id)).map((p) => all.flatMap((x) => x.items).find((i) => i.id === p.id)?.name).filter(Boolean),
        options: options.map(({ t, ...o }) => { const x = gainFrom(t); return { ...o, gain: x && !x.reason ? gainText(x) : "" }; }) });
      const key = ({ i, goal }) => [g.id, i.id, i.n, goal].join(), missing = two.filter((t) => !gainsKnown.has(key(t)) && (t.i.n || !d.pools[t.i.pool].copy));
      const known = () => say((t) => gainsKnown.get(key(t)));
      // These go before the cards still waiting on the page.
      return { text: known(), better: missing.length ? (async () => { for (const t of missing) await measure(g, t.i, t.i.n, t.goal); return known(); })() : null };
    }
    askAi({ esc, title: "Ask AI if it's worth it", tip: tip.length ? `For a better answer, ${tip.join(", and ")} first.` : "", make: () => (on ? compared() : single()), picks, pick });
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
      ${history(game().id) ? "" : `<p class="hint">Import your ${esc(data().rolls)} to see which ones you already have, or set it on each banner.</p>`}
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
      <p class="hint">Banner list from ${esc(data().asOf)}. Times are in your time zone.${history(game().id) ? ` A ${esc(data().roll)} history can miss older ${esc(data().rolls)} and free copies, so correct what you have if it's wrong.` : ""}</p>`;
    fillGains("#gp-banners");
  }

  const number = (id, label, value, attrs, max) =>
    `<label class="f" for="${id}"><span>${esc(label)}</span><input id="${id}" type="number" inputmode="numeric" min="0" ${max ? `max="${max}"` : ""} step="1" value="${value}" ${attrs}></label>`;
  const check = (id, label, on, attrs) =>
    `<label class="f chk" for="${id}"><input id="${id}" type="checkbox" ${on ? "checked" : ""} ${attrs}><span>${esc(label)}</span></label>`;

  /** One endgame mode: where the current cycle stands, and what to expect of the next ones. */
  function modeRow(m) {
    const d = data(), { id, name } = m.mode, r = m.record, box = (key, label, value, max, after) =>
      `<label for="gp-m-${id}-${key}"><span>${esc(label)}</span> <input id="gp-m-${id}-${key}" type="number" inputmode="numeric" min="0" max="${max}" step="1" value="${value}" data-gp="mode" data-id="${id}" data-key="${key}" aria-label="${esc(`${name}: ${label}`)}"> ${esc(after)}</label>`;
    const known = m.earned !== null, extra = known && m.mode.pays && r.extra > 0 ? ", plus an extra star that the planner takes for the Prismatic Star" : "";
    const state = known ? `<b>${num(m.earned)} ${esc(d.money)} earned, ${num(m.left)} left.</b> ${m.mode.pays ? `${r.stars} of ${m.mode.stars} stars${extra}${r.at ? `, imported ${date(r.at)}` : ""}.` : r.at ? `Imported ${date(r.at)}.` : ""}${m.mode.pays && r.done && r.stars < m.mode.stars && !m.ownLeft ? " You marked it done." : ""}`
      : r?.done ? "<b>Done.</b> Marked in the squad planner."
        : r?.at ? `Your record from ${date(r.at)} doesn't settle what this paid, so set what's left yourself.` : m.mode.pays || (m.mode.record && game().modes?.some((x) => x.id === m.mode.record)) ? "No battle record imported for this cycle." : "";
    return `<div class="gp-mode"><h4>${esc(name)}</h4><p class="gp-sub">${m.mode.days ? `${m.closes > Date.now() ? `Closes ${when(m.closes)}. ` : "Closed now. "}The next one opens about ${date(m.next)}.` : `Resets ${when(m.next)}, then ${m.mode.monthly ? "monthly" : `every ${m.mode.every} days`}.`}${m.mode.note ? ` ${esc(m.mode.note)}` : ""}</p>${state ? `<p>${state}</p>` : ""}
      <div class="gp-left">${box("left", "Left this cycle", m.left, m.full, `of ${num(m.full)} ${d.money}`)}
        ${m.mode.pays ? box("stars", "Next cycles", m.stars, m.mode.stars, `of ${m.mode.stars} stars, ${num(m.per)} ${d.money}`) : box("per", "Next cycles", m.per, m.mode.jade, `of ${num(m.mode.jade)} ${d.money}`)}
        ${m.mode.starward ? `<label for="gp-m-${id}-starward"><input id="gp-m-${id}-starward" type="checkbox" ${m.starward ? "checked" : ""} data-gp="mode" data-id="${id}" data-key="starward"> Prismatic Star too, +${m.mode.starward}</label>` : ""}</div></div>`;
  }

  function renderInputs() {
    const d = data(), s = mine(), inc = d.income;
    const amount = (x) => [x.jade && `${num(x.jade)} ${d.money}`, x.passes && `${num(x.passes)} ${d.pass[x.passes === 1 ? 0 : 1]}`].filter(Boolean).join(" and ");
    const live = Date.now() < moment(inc.versionEnd, server());
    $("#gp-inputs").innerHTML = `<h2>What you have</h2>
      <div class="gp-fields">${d.wallet.map((w) => number(`gp-w-${w.id}`, w.label, s.wallet[w.id] || 0, `data-gp="wallet" data-id="${w.id}"`)).join("")}</div>
      <h3>Pity</h3>
      <p class="hint">Rolls since your last ${esc(top())}, from ${esc(d.where)}.${history(game().id) ? "" : ` Tick guaranteed if that ${esc(top())} wasn't the featured one.`}</p>
      ${Object.entries(d.pools).map(([id, p]) => `<div class="gp-pity">
        ${number(`gp-p-${id}`, `${p.label} pity`, s.pity[id] || 0, `data-gp="pity" data-id="${id}"`, p.hard - 1)}
        <div data-guar="${id}">${sureHtml(id, `gp-g-${id}`, p.sureLabel || "Next is guaranteed")}</div></div>`).join("")}
      <h2>What you'll earn</h2>
      ${inc.recurring.map((r) => check(`gp-r-${r.id}`, `${r.label}: ${amount(r)} a ${r.every}`, s.recurring[r.id] ?? r.on, `data-gp="recurring" data-id="${r.id}"`)).join("")}
      <h3>Endgame modes</h3>
      <p class="hint">${game().id === "hsr" ? "What's left comes from the battle records you import from HoYoLAB, so import again after you play. Next cycles start from your best result."
        : game().modes?.some((x) => inc.modes.some((m) => m.record === x.id)) ? "What's left comes from the battle records you import from HoYoLAB, so import again after you play. Records show what you've earned, not what you've claimed. If you haven't claimed some in game yet, add it to Left this cycle." : "The planner can't read your results for this game yet, so set what's left yourself."}</p>
      ${modes().map(modeRow).join("")}
      ${inc.noModes ? `<p class="hint">${esc(inc.noModes)}</p>` : ""}
      ${live ? `<h3>Still to collect in ${esc(inc.version)}</h3><p class="hint">Tick what you haven't collected yet. If you've collected part of it, set how much is left.</p>${d.events ? `<p class="hint">${d.events.open ? "Events are ticked for you, with what's left in each" : "You've collected everything from the listed events"}, as HoYoLAB showed on ${date(d.events.at)}. ${d.events.open && d.events.done ? `${d.events.done} more ${d.events.done === 1 ? "is" : "are"} fully collected. ` : ""}Import again after you play. An event that isn't listed there yet isn't counted.</p>` : ""}
        ${inc.oneOff.filter((o) => !o.until || moment(o.until, server()) > Date.now()).map((o) => {
          const on = s.oneOff[o.id] ?? o.on, left = remaining(o, s.left);
          return `<div class="gp-one">${check(`gp-o-${o.id}`, `${o.label}: ${amount(o)}${o.live ? " left" : ""}${o.live && o.until ? `, until ${date(moment(o.until, server()))}` : ""}`, on, `data-gp="oneOff" data-id="${o.id}"`)}
            <div class="gp-left" id="gp-l-${o.id}" ${on ? "" : "hidden"}>${[["jade", d.money], ["passes", d.pass[1]]].filter(([k]) => o[k]).map(([k, unit]) =>
              `<label for="gp-l-${o.id}-${k}"><input id="gp-l-${o.id}-${k}" type="number" inputmode="numeric" min="0" max="${o[k]}" step="1" value="${left[k]}" data-gp="left" data-id="${o.id}" data-unit="${k}" aria-label="${esc(`${o.label}: ${unit} left`)}"> of ${num(o[k])} ${esc(unit)} left</label>`).join("")}</div></div>`;
        }).join("")}` : ""}
      <h3>Later versions</h3>
      <div class="gp-fields">${number("gp-laterJade", `Event ${d.money} per version`, s.laterJade ?? inc.later.jade, 'data-gp="amount" data-id="laterJade"')}
        ${number("gp-laterPasses", `Free ${d.pass[1]} per version`, s.laterPasses ?? inc.later.passes, 'data-gp="amount" data-id="laterPasses"')}</div>
      <p class="hint">These two are guesses based on ${esc(inc.version)}.</p>`;
  }

  /** Where the rolls for one date come from, with the source of each amount. */
  function breakdown(rows, ends, list) {
    const d = data(), s = mine(), now = Date.now();
    if (!ends.length) return "";
    const until = ends.includes(upTo) ? upTo : ends.includes(rows[0]?.end) ? rows[0].end : ends[ends.length - 1];
    const have = d.wallet.map((w) => ({ group: "Saved", label: w.label, own: true, have: s.wallet[w.id] || 0, jade: w.jade ? s.wallet[w.id] || 0 : 0, passes: w.jade ? 0 : Math.floor((s.wallet[w.id] || 0) / w.per), how: w.per > 1 ? `${num(s.wallet[w.id] || 0)}, at ${w.per} each` : "" })).filter((w) => w.have);
    const all = [...have, ...earnings(d, s, now, until, server(), modes())], total = rollsBy(until);
    const worth = (x) => x.passes + x.jade / d.jadePerRoll;
    const one = (n) => (n > 0 && n < 0.05 ? "<0.1" : n.toLocaleString("en-US", { maximumFractionDigits: 1 }));
    const from = (x) => {
      if (x.own) return x.group === "Saved" ? "" : "Your number";
      if (x.guess) return `A guess based on ${esc(d.income.version)}, no source`;
      const [name, url] = d.sources[x.src];
      return `Source: <a href="${esc(url)}" target="_blank" rel="noopener">${esc(name)}</a>`;
    };
    const row = (x) => `<tr><th scope="row">${esc(x.label)}<small>${[x.how && esc(x.how), from(x), x.note && !x.own && esc(x.note)].filter(Boolean).join(" · ")}</small></th>
      <td class="gp-n">${x.jade ? `${num(x.jade)}` : ""}</td><td class="gp-n">${one(worth(x))}</td></tr>`;
    return `<div class="gp-break"><h3>Where they come from</h3>
      <label class="f" for="gp-until"><span>Counted up to</span><select id="gp-until" data-gp="until">${ends.map((t) => `<option value="${t}" ${t === until ? "selected" : ""}>${list.some((b) => b.end === t && b.estimated) ? "About " : ""}${date(t)}, ${esc(list.filter((b) => b.end === t).map((b) => b.items[0].name).join(", "))}</option>`).join("")}</select></label>
      <table class="gp-table"><thead><tr><th scope="col">From</th><th scope="col" class="gp-n">${esc(d.money[0].toUpperCase() + d.money.slice(1))}</th><th scope="col" class="gp-n">${esc(d.rolls[0].toUpperCase() + d.rolls.slice(1))}</th></tr></thead>
      ${[...new Set(all.map((x) => x.group))].map((g) => { const part = all.filter((x) => x.group === g);
        return `<tbody><tr class="gp-group-row"><th scope="rowgroup">${esc(g)}</th><td class="gp-n">${num(part.reduce((n, x) => n + x.jade, 0))}</td><td class="gp-n">${one(part.reduce((n, x) => n + worth(x), 0))}</td></tr>${part.map(row).join("")}</tbody>`; }).join("")}
      <tfoot><tr><th scope="row">Total<small>Rounded down to whole ${esc(d.rolls)}</small></th><td class="gp-n">${num(all.reduce((n, x) => n + x.jade, 0))}</td><td class="gp-n">${num(total)}</td></tr></tfoot></table>
      <p class="hint">${d.jadePerRoll} ${esc(d.money)} make one ${esc(d.roll)}. Change what counts under What you'll earn. The sources are player guides, not HoYoverse, read on ${esc(d.asOf)}.</p></div>`;
  }

  /** What's left after getting a plan row. The last row also shows the banners after it. */
  function leftTable(t, r, cap, i, isLast, list) {
    const d = data(), end = t.end ?? horizon(list);
    const dates = isLast ? [...new Set(list.map((b) => b.end).filter((x) => x !== null && x > end))].sort((a, b) => a - b) : [];
    const { close, later } = leftovers(r, cap, dates.map(rollsBy));
    const cell = (n) => (n < 0 ? `<td class="gp-n gp-short">${num(-n)} short<small>${num(-n * d.jadePerRoll)}</small></td>` : `<td class="gp-n">${num(n)}<small>${num(n * d.jadePerRoll)}</small></td>`);
    const row = (label, small, cells) => `<tr><th scope="row">${esc(label)}<small>${esc(small)}</small></th>${cells.map(cell).join("")}</tr>`;
    const about = (x) => `${list.some((b) => b.end === x && b.estimated) ? "About " : ""}${date(x)}`;
    return `<table class="gp-table gp-after"><caption>${esc(d.rolls[0].toUpperCase() + d.rolls.slice(1))} left after getting ${esc(t.name)}${t.copies > 1 ? ` ${levelOf(t, t.copies)}` : ""}${i ? " and everything above" : ""}, with their worth in ${esc(d.money)}</caption>
      <thead><tr><th scope="col">By</th><th scope="col" class="gp-n">Typical</th><th scope="col" class="gp-n">Unlucky</th><th scope="col" class="gp-n">Worst case</th></tr></thead>
      <tbody>${row(about(end), "this banner closes", close)}${dates.map((x, k) => row(about(x), `${list.filter((b) => b.end === x).map((b) => b.items[0].name).join(", ")} close${list.filter((b) => b.end === x).length === 1 ? "s" : ""}`, later[k])).join("")}</tbody></table>
      ${isLast ? `<p class="hint">Half the time you do at least as well as Typical, and nine times in ten at least as well as Unlucky. "Short" means you'd run out before getting it${dates.length ? ", so later dates count only what you earn after" : ""}. It includes what you'll earn by each date.</p>` : ""}`;
  }

  /** Where the odds of a plan row start, with a way to correct it. `before` is an earlier row of the same type. */
  function pityRow(t, before) {
    const d = data(), s = mine(), rule = d.pools[t.pool], five = top(), label = rule.label.startsWith("W-") ? rule.label : rule.label.toLowerCase(), an = five.startsWith("S") ? "an" : "a";
    if (before) return `<p>Starts from 0 pity, because you'll just have got ${esc(before.name)}.</p>`;
    const pity = Math.min(s.pity[t.pool] || 0, rule.hard - 1), h = history(game().id), x = h?.pools[t.pool], { on: sure, last: read } = guarantee(game().id, t.pool);
    const latest = h ? Math.max(...Object.values(h.pools).map((p) => p.last || 0)) : 0;
    const matches = x && Math.min(x.pity, rule.hard - 1) === pity;
    const from = matches ? `From ${names(h.sources)}, where your last ${label} ${d.roll} is from ${date(x.last)}. If you've rolled on this type since, correct it here.`
      : pity ? "Set by you." : "Not imported or set yet. Enter what the game shows, or your odds will be too low.";
    const old = matches && Date.now() - latest > 7 * 86400000;
    // A different top item on this very banner may have given a Fate Point.
    const last = rule.resets && !sure && x ? x.fives[x.fives.length - 1] : null, missed = last && last.time >= t.start && last.id !== t.pic && last.name !== t.name ? last : null;
    const soft = rule.soft - pity, percentOf = (rate(rule, pity) * 100).toFixed(1);
    return `<div class="gp-start"><div class="gp-row"><label for="gp-pp-${esc(t.id)}">Your ${esc(label)} pity</label><input id="gp-pp-${esc(t.id)}" type="number" inputmode="numeric" min="0" max="${rule.hard - 1}" step="1" value="${pity}" data-gp="pity" data-id="${t.pool}">
        ${read ? "" : `<label class="gp-sure" for="gp-ps-${esc(t.id)}"><input id="gp-ps-${esc(t.id)}" type="checkbox" ${sure ? "checked" : ""} data-gp="sure" data-id="${t.pool}"> ${esc(rule.sureLabel ? `${rule.sureLabel} for ${t.name}` : `My next ${five} is guaranteed to be featured`)}</label>`}</div>
      ${read ? sureHtml(t.pool, `gp-ps-${esc(t.id)}`) : ""}
      ${sure ? `<p class="gp-ok"><b>Your next ${esc(five)} here is guaranteed to be ${esc(t.name)}.</b></p>` : ""}
      <p class="${old ? "gp-short" : "gp-sub"}">${esc(from)}${old ? ` That history ends on ${date(latest)}, so it may be out of date.` : ""}</p>
      ${missed ? `<p class="gp-short">You got ${esc(missed.name)} from this banner on ${date(missed.time)}. If your Epitomized Path was set to ${esc(t.name)} then, you have a Fate Point and the next ${esc(five)} is ${esc(t.name)}. Tick the box if so.</p>` : ""}
      <p>${soft > 1 ? `Soft pity starts at ${d.roll} ${rule.soft}, <b>${soft} from now</b>.` : "<b>You're in soft pity</b>, so each miss raises your odds."} Hard pity is ${d.roll} ${rule.hard}, <b>${rule.hard - pity} from now</b> at most. Your next ${d.roll} has a ${percentOf}% chance of ${an} ${esc(five)}.</p></div>`;
  }

  /** Each banner type with the player's pity, guarantee and odds, for simulate(). */
  const poolsNow = () => Object.fromEntries(Object.entries(data().pools).map(([id, rule]) => [id,
    { rule, share: mine().measured && rule.measured ? rule.measured : rule.share, pity: mine().pity[id] || 0, guaranteed: guarantee(game().id, id).on }]));

  function renderResults() {
    const d = data(), s = mine(), list = banners(), rows = plan(list), last = horizon(list);
    const saving = rolls(d, s.wallet);
    const capOf = (t) => rollsBy(t.end ?? last);
    // A goal is a total, so only the copies still missing cost rolls.
    for (const t of rows) { t.has = have(t).n; t.need = Math.max(0, t.copies - t.has); }
    const todo = rows.filter((t) => t.need), caps = todo.map(capOf);
    const res = simulate(todo.map((t, i) => ({ pool: t.pool, copies: t.need, cap: caps[i], banner: t.banner.id })), poolsNow());
    const focus = document.activeElement?.id;

    $("#gp-plan").innerHTML = `<h2>Your plan</h2>
      ${rows.length ? `<p class="gp-lead">${!todo.length ? "You already have everything in your plan." : `${todo.length === 1 ? "Chance of getting it" : `Chance of getting all ${todo.length}`}: <b>${percent(res.all, res.targets.every((r, i) => caps[i] >= r.worst))}</b>`}</p>
      <ol class="gp-plan">${rows.map((t, at) => {
        const i = todo.indexOf(t), r = res.targets[i], p = d.pools[t.pool], goal = Math.max(t.has, t.copies);
        const up = at > 0 && !mustPrecede(rows[at - 1], t), down = at < rows.length - 1 && !mustPrecede(t, rows[at + 1]);
        const by = t.end === null ? `by ${date(last)}, the last date listed` : `by ${t.banner.estimated ? "about " : ""}${date(t.end)}`;
        const short = r ? r.p90 - caps[i] : 0, title = `${t.name}${goal > 1 ? ` ${levelOf(t, goal)}` : ""}`;
        return `<li><header><h4>${img(picture(game().id, { id: t.pic, name: t.name }), { cls: "gp-face", size: 36, name: t.name.replace(" •", "") })}${esc(title)}</h4>${!r ? `<b class="gp-chance good">You have it</b></header>
          <p>You have ${levelOf(t, t.has)}. Pick a higher goal to plan for more copies, or remove it.</p>` : `<b class="gp-chance ${r.chance >= 0.8 ? "good" : r.chance >= 0.5 ? "" : "low"}">${percent(r.chance, caps[i] >= r.worst)}</b></header>
          <div class="gp-bar" aria-hidden="true"><i style="width:${(r.chance * 100).toFixed(1)}%"></i></div>
          ${pityRow(t, todo.slice(0, i).findLast((y) => y.pool === t.pool))}
          <p>You'll have <b>${rollCount(caps[i])}</b> in total ${by}. ${i ? "Everything down to here" : "This"} takes ${num(r.p50)} or fewer half the time, and ${num(r.p90)} or fewer nine times in ten.</p>
          <p class="${short > 0 ? "gp-short" : "gp-ok"}">${short > 0 ? `${rollCount(short, "more ")} (${num(short * d.jadePerRoll)} ${d.money}) would ${i ? "get you everything down to here" : "get you this"} nine times in ten.` : "Your rolls cover at least nine times in ten."}</p>
          ${t.has ? `<p>You have ${levelOf(t, t.has)}, so this counts ${t.need} more ${t.need === 1 ? "copy" : "copies"}.</p>` : ""}${gainSlot(t, t.has, goal)}
          ${leftTable(t, r, caps[i], i, i === todo.length - 1, list)}`}
          <div class="gp-row"><label for="gp-n-${esc(t.id)}">Goal</label><select id="gp-n-${esc(t.id)}" data-gp="copies" data-id="${esc(t.id)}">${Array.from({ length: p.max }, (_, n) => n + 1).filter((n) => n >= t.has).map((n) =>
            `<option value="${n}" ${n === goal ? "selected" : ""}>${levelOf(t, n)} (${n === t.has ? "you have it" : `${n - t.has} ${t.has ? "more " : ""}${n - t.has === 1 ? "copy" : "copies"}`})</option>`).join("")}</select>
            <button class="gp-link" id="gp-up-${esc(t.id)}" data-gp="up" data-id="${esc(t.id)}" ${up ? "" : "disabled"} aria-label="Roll for ${esc(t.name)} earlier">Earlier</button>
            <button class="gp-link" id="gp-down-${esc(t.id)}" data-gp="down" data-id="${esc(t.id)}" ${down ? "" : "disabled"} aria-label="Roll for ${esc(t.name)} later">Later</button>
            <button class="gp-link" data-gp="toggle" data-id="${esc(t.id)}" aria-label="Remove ${esc(t.name)} from the plan">Remove</button></div></li>`;
      }).join("")}</ol>
      <p class="hint">The plan spends rolls from top to bottom and stops at each one once you have it. Goals count from what you have, set on each banner. ${esc(d.refund)} you get back while rolling isn't counted, so real results are slightly better.</p>`
      : '<p class="hint">Press + on a banner to plan for it. You\'ll see your chance of getting it and how many rolls to save.</p>'}
      ${d.measured ? check("gp-measured", d.measured, s.measured, 'data-gp="measured"') : ""}`;

    const ends = [...new Map(list.filter((b) => b.end !== null).map((b) => [b.end, b])).keys()].sort((a, b) => a - b);
    const most = Math.max(1, rollsBy(last), saving);
    const line = (label, names, n, extra) => `<tr><th scope="row">${esc(label)}${names ? `<small>${esc(names)}</small>` : ""}</th>
      <td><div class="gp-bar" aria-hidden="true"><i style="width:${(n / most * 100).toFixed(1)}%"></i></div></td><td class="gp-n">${num(n)}<small>${extra}</small></td></tr>`;
    $("#gp-rolls").innerHTML = `<h2>Projected rolls</h2>
      <table class="gp-table"><tbody>${line("Now", "", saving, "saved")}
      ${ends.map((t) => {
        const closing = list.filter((b) => b.end === t), n = rollsBy(t);
        return line(`${closing.some((b) => b.estimated) ? "About " : ""}${date(t)}`, `${closing.map((b) => b.items[0].name).join(", ")} close${closing.length === 1 ? "s" : ""}`, n, `+${num(n - saving)}`);
      }).join("")}</tbody></table>
      <p class="hint">Totals if you spend nothing before that date.</p>
      ${breakdown(todo, ends, list)}`;
    fillGains("#gp-plan");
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
    const p = found?.profiles[found.pick], next = p && joined(game().id, p), sum = p && summarize(next, cfg, data().pools);
    const label = (id) => poolLabel(game().id, id);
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
      : `<h3>From the game, on Windows</h3>
        <p class="hint">Reads ${esc(cfg.official.reach)} from HoYoverse and adds what's new to your saved history. You don't need another site.</p>
        <details id="gp-link" ${linkOpen ? "open" : ""}><summary>Show the steps</summary><ol class="gp-steps">
          <li>On your PC, open the game and go to ${esc(cfg.official.open)}. When the list shows, turn a page and leave it open.</li>
          <li>Open PowerShell from the Start menu, paste this line and press Enter. ${mine().history?.pulls ? "It only reads what's new since your saved history." : "The first time can take a minute or two."}
            <pre id="gp-command" tabindex="0" aria-label="Line for PowerShell">${esc(command(cfg, history(game().id)?.pulls))}</pre>
            <button class="btn" data-gp="copy">Copy the line</button></li>
          <li><form id="gp-game" class="gp-get"><label class="f" for="gp-pasted"><span>When it says Copied, paste here</span><textarea id="gp-pasted" rows="2" autocomplete="off" spellcheck="false"></textarea></label>
            <button class="btn ghost" type="submit" ${busy ? "disabled" : ""}>Read my ${esc(data().rolls)}</button></form></li></ol>
          <p class="hint">The line runs a script from this site. It reads the game's log and its browser cache to find your history link. It asks HoYoverse for your ${esc(data().rolls)} with that link, then copies the finished list. It changes nothing in the game. The link holds a temporary key to your records, which goes only to HoYoverse and isn't in what you paste.</p>
          <details id="gp-script"><summary>See the whole script</summary><pre tabindex="0" aria-label="Script">${esc(script(cfg))}</pre></details>
          <p class="hint">HoYoverse hasn't approved this. Its terms broadly restrict copying data from its services without permission, though they don't mention ${esc(data().roll)} trackers. Whether to use it is up to you.</p></details>
        <h3>From StarDB</h3>
        <form id="gp-stardb" class="gp-get"><label class="f" for="gp-uid"><span>Your UID</span><input id="gp-uid" type="text" inputmode="numeric" autocomplete="off" maxlength="10" value="${esc(getUid(game().id))}"></label>
          <button class="btn ghost" type="submit" ${busy ? "disabled" : ""}>Import from StarDB</button></form>
        <p class="hint">Use this for ${esc(data().rolls)} the game no longer shows. It sends the UID to stardb.gg and reads the public history there. If yours isn't there yet, <a href="${esc(cfg.stardb.page)}" target="_blank" rel="noopener">add it on StarDB</a> first. StarDB shows histories to anyone who has the UID.</p>
        <h3>From a file</h3>
        <label class="f" for="gp-file"><span>${cfg.paimon ? "Paimon.moe export, or UIGF" : `UIGF${cfg.shared.game === "hkrpg" ? " or SRGF" : ""}, from a history tool`}</span><input id="gp-file" type="file" accept=".json,application/json" data-gp="file"></label>
        <p class="hint">${cfg.paimon ? 'On <a href="https://paimon.moe/settings" target="_blank" rel="noopener">Paimon.moe\'s settings</a>, export your data and pick the downloaded <code>paimon-moe-local-data.json</code>. ' : ""}Files are read in this browser and aren't sent anywhere.</p>`}
      <p class="hint" id="gp-import-msg" role="status">${esc(importNote)}</p>`;
  }

  function renderHistory() {
    const h = history(game().id), root = $("#gp-history"), d = data();
    root.hidden = !h;
    if (!h) return;
    const ids = Object.keys(h.pools), word = { won: "won", lost: "lost", guaranteed: "guaranteed" };
    if (!ids.includes(pool)) pool = ids.find((id) => d.pools[id]) || ids[0];
    const x = h.pools[pool], rule = d.pools[pool], hard = rule?.hard || 90, year = (t) => new Date(t).getFullYear();
    const Rolls = d.rolls[0].toUpperCase() + d.rolls.slice(1), won = x.fives.filter((f) => f.result === "won").length, lost = x.fives.filter((f) => f.result === "lost").length;
    const sound = x.fives.filter((f) => !f.off), off = x.fives.filter((f) => f.off);
    const mean = sound.length ? sound.reduce((n, f) => n + f.pity, 0) / sound.length : 0;
    const stat = (k, v) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`;
    const months = h.pulls && byMonth(h.pulls[pool]), tops = (n) => `${n} ${top()}${n === 1 ? "" : "s"}`;
    const wasOpen = new Set([...root.querySelectorAll("details[open]")].map((e) => e.dataset.keep));
    root.innerHTML = `<h2>Your ${esc(d.roll)} history</h2>
      ${ids.length > 1 ? `<label class="f gp-pool" for="gp-pool"><span>Banner type</span><select id="gp-pool" data-gp="pool">${ids.map((id) => `<option value="${id}" ${id === pool ? "selected" : ""}>${esc(poolLabel(game().id, id))}</option>`).join("")}</select></label>` : ""}
      <dl class="gp-stats">${stat(Rolls, num(x.total))}${stat(`${top()}s`, num(x.fives.length))}
        ${mean ? stat("Average pity", mean.toFixed(1)) : ""}${rule && won + lost ? stat(`${rule.contest} won, ${Math.round(won / (won + lost) * 100)}%`, `${won} of ${won + lost}`) : ""}</dl>
      ${months ? columns("gp-by-month", `${Rolls} per ${months.every}`, months.bars.map((b) => ({ ...b, tip: `${b.label}: ${rollCount(b.n)}, ${tops(b.tops)}`, cells: b.n ? [b.label, num(b.n), num(b.tops)] : null })), [months.every === "month" ? "Month" : "Quarter", Rolls, `${top()}s`], esc)
        : `<p class="hint">Import again to see ${esc(d.rolls)} per month.</p>`}
      ${sound.length ? columns("gp-by-pity", `How many ${d.rolls} each ${top()} took`, byPity(x.fives, hard).map((b) => ({ ...b, tip: `${b.label.replace("rolls", d.rolls)}: ${tops(b.n)}`, cells: [b.label.replace(" rolls", ""), num(b.n)] })), [Rolls, `${top()}s`], esc) : ""}
      ${off.length ? `<p class="hint">Your history is missing ${esc(d.rolls)}, or has some twice, before ${off.map((f) => `${esc(f.name)} on ${date(f.time)}, ${year(f.time)}`).join("; ")}. The average and the graph leave ${off.length === 1 ? "that one" : "those"} out.</p>` : ""}
      ${x.fives.length ? `<details class="gp-fives" data-keep="fives" open><summary>${esc(top())}s, newest first</summary><ol>${x.fives.slice().reverse().map((f) =>
        `<li>${img(picture(game().id, f), { cls: "gp-face", size: 36, name: f.name })}<span>${esc(f.name)}<small>${date(f.time)}, ${year(f.time)}</small></span>
          <span class="gp-bar" aria-hidden="true"><i style="width:${f.off ? 0 : Math.min(100, f.pity / hard * 100).toFixed(1)}%"></i></span>
          <span class="gp-n">${f.off ? "?" : f.pity}${f.result ? `<small class="${f.result === "lost" ? "gp-short" : ""}">${word[f.result]}</small>` : ""}</span></li>`).join("")}</ol></details>` : ""}
      <p class="hint">From ${esc(names(h.sources))}, imported ${date(h.at)}. Your oldest ${esc(d.rolls)} may not be in it. <button class="gp-link" data-gp="forget">Delete this history</button></p>`;
    const list = $("#gp-history .gp-fives");
    if (list && root.dataset.drawn && !wasOpen.has("fives")) list.open = false;
    root.dataset.drawn = "1";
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
        <div class="gp-col"><section class="panel" id="gp-plan" aria-live="off"></section><section class="panel" id="gp-rolls"></section><section class="panel" id="gp-pass"></section><section class="panel" id="gp-history" hidden></section></div>
      </div></div>`;
    if (shown !== game().id) { shown = game().id; found = null; importOpen = false; importNote = ""; busy = 0; linkOpen = WINDOWS; upTo = pool = null; }
    renderImport(); renderBanners(); renderInputs(); renderResults(); renderHistory(); battlePass.render();
  }
  let shown = null;

  /** Runs a reader and shows what it found. Ignores it if the game or import changed meanwhile. */
  let turn = 0;
  async function bring(work, note) {
    const mineTurn = ++turn, id = game().id;
    busy = 1; importNote = note; renderImport();
    let next = null, message = "";
    try { next = await work(); } catch (err) { message = err.message || "The import failed."; }
    if (mineTurn !== turn || id !== game().id) return;
    busy = 0; importNote = message;
    if (next && !next.profiles.some((p) => Object.values(p.pools).some((x) => x.length))) importNote = next.source === "StarDB" ? `StarDB has no ${data().rolls} for this UID. Check the number, or add your history on StarDB first.` : "This history is empty.";
    else if (next) found = { ...next, pick: 0 };
    renderImport();
    $(found ? '[data-gp="use"]' : linkOpen ? "#gp-pasted" : "#gp-uid")?.focus();
  }

  function useFound() {
    keep(game().id, found.source, found.profiles[found.pick]);
    found = null; importOpen = false; importNote = "";
    render(); $("#gp-import-open").focus();
  }

  /** Redraws one guarantee under What you have. */
  function showSure(id) {
    $(`[data-guar="${id}"]`).innerHTML = sureHtml(id, `gp-g-${id}`, data().pools[id].sureLabel || "Next is guaranteed");
  }

  /* ---------- events ---------- */

  watch(root);
  // Settings can import too.
  addEventListener("gacha-history", () => { if (root.querySelector("#gp-history")) render(); });

  const whole = (el) => Math.min(Number(el.max) || 9999999, Math.max(0, Math.floor(Number(el.value) || 0)));

  root.addEventListener("click", (e) => {
    const t = e.target.closest("[data-gp]"), a = t?.dataset.gp, id = t?.dataset.id;
    if (a === "import") { importOpen = !importOpen; found = null; importNote = ""; renderImport(); if (importOpen) $(linkOpen ? '[data-gp="copy"]' : "#gp-uid").focus(); return; }
    if (a === "use") { useFound(); return; }
    if (a === "discard") { found = null; renderImport(); $(linkOpen ? '[data-gp="copy"]' : "#gp-uid").focus(); return; }
    if (a === "copy") {
      navigator.clipboard.writeText($("#gp-command").textContent).then(() => { t.textContent = "Copied"; }, () => { getSelection().selectAllChildren($("#gp-command")); t.textContent = "Press Ctrl+C to copy"; });
      return;
    }
    if (a === "ask") { const b = banners().find((x) => x.id === id); if (b) ask(b); return; }
    if (a === "flip") {
      const x = guarantee(game().id, id);
      if (x.own) delete mine().sure[id]; else mine().sure[id] = !x.on;
      save(); renderResults(); showSure(id);
      document.getElementById(t.id)?.focus();
      return;
    }
    if (a === "forget") {
      // The checkboxes that come back start from what the history said.
      for (const k in data().pools) mine().sure[k] = guarantee(game().id, k).on;
      delete mine().history; save(); renderBanners(); renderInputs(); renderResults(); renderHistory(); $("#gp-import-open").focus(); return; }
    if (!["toggle", "up", "down", "uncustom"].includes(a)) return;
    const rows = plan(banners()), i = rows.findIndex((r) => r.id === id);
    if (a === "toggle") setPlan(i < 0 ? [...rows, { id, copies: have(banners().flatMap((b) => b.items).find((x) => x.id === id)).n + 1 }] : rows.filter((r) => r.id !== id));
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
    if (a === "file") { const file = t.files[0]; if (file) bring(async () => { const text = await file.text(); return (isCopied(text) ? readCopied : readFile)(text, data().history); }, "Reading the file…"); return; }
    if (a === "until") { upTo = Number(t.value); renderResults(); return; }
    if (a === "pool") { pool = t.value; renderHistory(); $("#gp-pool").focus(); return; }
    if (a === "profile") { found.pick = Number(t.value); renderImport(); $("#gp-profile").focus(); return; }
    if (a === "server") { store.server = t.value; save(); render(); $("#gp-server").focus(); return; }
    if (a === "wallet" || a === "pity") {
      s[a][id] = t.value = whole(t);
      // Pity shows both in the plan and under What you have.
      if (a === "pity") for (const el of root.querySelectorAll(`[data-gp="pity"][data-id="${id}"]`)) el.value = t.value;
    }
    else if (a === "amount") s[id] = t.value = whole(t);
    else if (a === "sure" || a === "recurring" || a === "oneOff") { s[a][id] = t.checked; if (a === "sure") for (const el of root.querySelectorAll(`[data-gp="sure"][data-id="${id}"]`)) el.checked = t.checked; if (a === "oneOff") $(`#gp-l-${id}`).hidden = !t.checked; }
    else if (a === "left") {
      // An emptied box goes back to the full amount.
      const n = t.value === "" ? Number(t.max) : whole(t);
      t.value = n;
      if (n < Number(t.max)) (s.left[id] ||= {})[t.dataset.unit] = n; else if (s.left[id]) delete s.left[id][t.dataset.unit];
    }
    else if (a === "mode") {
      const key = t.dataset.key, m = modes().find((x) => x.mode.id === id), own = (s.modes[id] ||= {});
      if (key === "starward") own.starward = t.checked;
      else if (t.value === "") delete own[key]; // back to the planner's number
      else own[key] = key === "left" ? [m.start, whole(t)] : whole(t);
      save(); renderInputs(); renderResults(); document.getElementById(t.id)?.focus();
      return;
    }
    else if (a === "have") {
      const item = banners().flatMap((b) => b.items).find((x) => x.id === id), n = Number(t.value);
      delete s.owned[id];
      const x = have(item);
      if (n !== x.n) s.owned[id] = { n, history: x.history, roster: x.roster };
      save(); renderBanners(); renderResults(); document.getElementById(t.id)?.focus();
      return;
    }
    else if (a === "measured") s.measured = t.checked;
    else if (a === "copies") setPlan(plan(banners()).map((r) => (r.id === id ? { ...r, copies: Number(t.value) } : r)));
    else return;
    save(); if (a === "copies") renderBanners(); renderResults();
  });

  root.addEventListener("toggle", (e) => { if (e.target.id === "gp-link") linkOpen = e.target.open; }, true);

  // Pasting is enough, without pressing the button.
  root.addEventListener("paste", (e) => { if (e.target.id === "gp-pasted" && !busy) setTimeout(() => $("#gp-game")?.requestSubmit()); });

  root.addEventListener("submit", (e) => {
    if (e.target.id === "gp-game") {
      e.preventDefault();
      const text = $("#gp-pasted").value, cfg = data().history;
      bring(async () => readCopied(text, cfg), "Reading…");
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
