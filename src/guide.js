// The "How to use" guide: a card that walks through the real page, points at each
// part and presses the buttons itself. It runs on sample data (see guide-mode.js).
//
// The guide is a modal dialog, so the page behind it can't be clicked by accident.
// To change the guide, edit the steps below. Each step has a title, text (HTML),
// `at` (what to highlight), and optionally `act` (what to demonstrate) and `leave`.
import { DEALERS } from "./guide-sample.js";
import { leaveGuide, startGuide } from "./guide-mode.js";

const $ = (sel) => document.querySelector(sel);
const shown = (sel) => { const el = $(sel); return el && el.getClientRects().length ? el : null; };
const closeDialogs = () => document.querySelectorAll("dialog[open]:not(#guide)").forEach((d) => d.close());
const toSquad = () => $('#topmenu [data-id="squad"]').click();
const OWN = "Everything here is sample data. Your own characters and plans aren't shown or changed.";

/** A damage dealer in the sample squad, for the relic search. */
function dealer() {
  try {
    const used = Object.values(JSON.parse(localStorage.getItem("squad-planner:v1")).squads).flat();
    return DEALERS.find((id) => used.includes(id)) || DEALERS[0];
  } catch { return DEALERS[0]; }
}

/** Opens the characters tab of the inventory page. */
async function people(h) {
  await h.click('#topmenu [data-id="inventory"]'); await h.until(() => shown(".inventory .inv-tabs") || shown(".inventory [data-inv=back]"));
  if (shown(".inventory [data-inv=back]")) await h.click(".inventory [data-inv=back]");
  await h.click('.inventory [data-inv="tab"][data-id="characters"]');
}

const SQUAD = [
  { title: "Plan a squad in a few minutes", text: `<p>This guide uses the real planner with a made-up player, and presses the buttons for you.</p><p class="gd-own">${OWN}</p>` },
  { title: "Bring in your characters", at: ".inventory .imports", or: ".inventory", leave: toSquad, act: people,
    text: "<p>Your characters are on the <b>Inventory</b> page. <b>Import from HoYoLAB</b> brings in everyone with their light cones and relics. The window that opens explains each step.</p><p>A <b>UID</b> import is quicker, but brings only the characters in your public showcase. You can also tick <b>Show characters I don't have</b> and add them by hand.</p>" },
  { title: "Pick an endgame mode", at: "#modes", act: (h) => h.click('#modes [data-id="pure-fiction"][data-action="mode"]'),
    text: "<p>Each card shows the current cycle and the time left. Tick its box when you finish one, and its reminders stop. A HoYoLAB import ticks finished modes for you.</p>" },
  { title: "Check the enemies", at: "#encounter",
    text: "<p>Choose the stage at the top. Colored elements are the enemy's weaknesses. If one is wrong, press the element to correct it.</p><p>The stage's buffs and rules are at the bottom.</p>" },
  { title: "See what other players use", at: "#teams",
    text: "<p>These are the squads players used most on this stage. Faded characters aren't in your roster. <b>Use</b> copies a squad into yours.</p>" },
  { title: "Let the planner suggest a squad", at: "#squad", act: async (h) => { await h.click('[data-action="suggest"]'); await h.until(() => shown("#squad .alert")); },
    text: "<p><b>Suggest a squad</b> picks from the characters you own and says why. Press a slot to change someone.</p>" },
  { title: "Read the damage estimate", at: "#sim .dmg", or: "#sim", act: (h) => h.until(() => shown("#sim .dmg")),
    text: "<p>The estimate shows one rotation for each character, with their gear and the squad's buffs. Use it to compare squads or gear. It isn't the exact number you'll see in game.</p>" },
  { title: "Add the mode's bonuses", at: "#sim .bonus", or: "#sim", act: async (h) => {
    if (!$("#sim .bonus")) await h.choose("#add-bonus");
    if ($('#sim .bonus input[type="checkbox"]:not(:checked)')) await h.click('#sim .bonus input[type="checkbox"]:not(:checked)');
  }, text: "<p>Many cycles boost some kinds of damage. Choose one under <b>Add a bonus</b> and set its conditions. It says who it counts for, and the table shows how much damage it adds.</p>" },
  { title: "Find better relics", at: "#best", act: async (h) => {
    if (!$("#character").open) { await people(h); await h.click(`#inv-list [data-id="${dealer()}"]`); await h.click(".sw-top [data-ro=open]"); h.top(); }
    await h.click("[data-best=find]"); await h.until(() => shown("#best .best-gain, #best .applies"), 20000);
  }, leave: () => { closeDialogs(); $(".inventory [data-inv=back]")?.click(); }, text: "<p>Press a character in the inventory to see their gear, and then <b>Full details and upgrades</b>. For damage dealers, <b>Find the best relics</b> searches the relics you have for the mix with the most damage. <b>Suggest upgrades</b> compares levels, skills and light cones.</p>" },
  { title: "See everything you own", at: ".inventory .inv-tabs", or: ".inventory", act: async (h) => { await h.click('#topmenu [data-id="inventory"]'); await h.until(() => shown(".inventory .inv-tabs")); await h.click('.inventory [data-inv="tab"][data-id="gear"]'); }, leave: toSquad,
    text: "<p>The <b>Inventory</b> page lists your characters, light cones and relics, worn and spare. Filter relics by set, slot and stats, and choose the order.</p><p>Press a character there to try other relics on them.</p>" },
  { title: "Add relics nobody wears", at: "#relics .hoyo", or: "#relics", leave: toSquad, act: async (h) => { if (shown("#relics")) return; await h.click('#topmenu [data-id="inventory"]'); await h.click('.inventory [data-inv="tab"][data-id="gear"]'); },
    text: "<p>HoYoLAB lists only worn relics. Take screenshots of the others yourself, and the planner reads them on your own computer. You check each one before it's saved. For a whole bag, import the .json a scanner made.</p>" },
  { title: "Set your server and UIDs", at: "#settings .setgrid", act: async (h) => {
    if (!$("#settings").open) { await h.click('#topmenu [data-action="settings"]'); h.top(); }
    await h.click('#settings [data-set="page"][data-id="uids"]');
  }, leave: closeDialogs, text: "<p>The server under <b>General</b> sets when cycles end for you. Save your UIDs under <b>My UIDs and imports</b>, then <b>Import everything</b> brings in your Star Rail showcase and your pull histories at once.</p><p>They're saved only in this browser, and sent to Enka.Network or StarDB to look up your data.</p>" },
  { title: "You're ready", text: "<p>Start by importing your characters. <b>How to use</b> in the menu opens this guide again.</p><p>The squad planner and the gacha planner cover all three games.</p>", next: "gacha", nextLabel: "See the gacha planner" },
];

const GACHA = [
  { title: "Plan your pulls", text: `<p>The gacha planner shows how many pulls you'll have when a banner closes, and your chance of getting what you want.</p><p class="gd-own">${OWN}</p>` },
  { title: "Import your history", at: "#gp-import", act: async (h) => { if ($("#gp-import").hidden) await h.click("#gp-import-open"); },
    leave: () => { if (!$("#gp-import").hidden) $("#gp-import-open").click(); },
    text: () => `<p>This is optional. It fills in your pity and guarantees, and shows your statistics with graphs. Use your UID if your history is on StarDB, or a file from another tracker.</p>${$("#gp-link") ? "<p>On Windows you can also read it from the game. Follow the steps shown there.</p>" : ""}` },
  { title: "Enter what you have", at: "#gp-inputs",
    text: "<p>Type your savings and your pity. Below that, tick the rewards you still expect to collect. The totals change as you type.</p>" },
  { title: "Choose your banners", at: "#gp-banners .gp-card", or: "#gp-banners", act: async (h) => { if ($('#gp-banners [data-gp="toggle"][aria-pressed="false"]') && !$("#gp-plan .gp-plan")) await h.click('#gp-banners [data-gp="toggle"]'); },
    text: "<p>Press <b>+</b> on anything you want. Banners marked <b>Dates not official</b> use community dates. If one is missing, add it at the end of the list.</p>" },
  { title: "See your chances", at: "#gp-plan",
    text: "<p>This is your chance of getting it with the pulls you'll have by then, and how many more would make it nine times in ten.</p><p>You can plan several banners. Pulls are spent from top to bottom, so put what you want most first.</p>" },
  { title: "See your pulls over time", at: "#gp-rolls", text: "<p>Your total on the day each banner closes, if you spend nothing before it. <b>Where they come from</b> lists each source of pulls.</p>" },
  { title: "Switch between games", at: "#games", text: "<p>Each game keeps its own savings and plan. <b>How to use</b> in the menu opens this guide again.</p>", next: "squad", nextLabel: "See the squad planner" },
];

const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const calm = matchMedia("(prefers-reduced-motion: reduce)");

/** Starts the guide for `page`, "squad" or "gacha". */
export function runGuide({ page, gameId }) {
  const steps = page === "gacha" ? GACHA : SQUAD;
  const box = document.createElement("dialog");
  box.id = "guide"; box.setAttribute("aria-labelledby", "gd-title");
  box.innerHTML = `<div class="gd-ring"></div><div class="gd-hand" hidden><svg viewBox="0 0 24 24" width="34" height="34" aria-hidden="true"><path d="M5 2l14 11-6.500 1L16 21l-3 1.500L9.500 15 5 19z"/></svg></div>
    <section class="gd-card"><div aria-live="polite"><p class="gd-count"></p><h2 id="gd-title"></h2><div class="gd-text"></div></div>
      <footer><button class="link" data-gd="leave">Leave guide</button><span></span><button class="btn ghost" data-gd="back">Back</button><button class="btn ghost" data-gd="other"></button><button class="btn" data-gd="next"></button></footer></section>`;
  document.body.append(box);
  const part = (sel) => box.querySelector(sel), ring = part(".gd-ring"), hand = part(".gd-hand"), card = part(".gd-card");
  let at = 0, fast = false, work = Promise.resolve(), moving = false, leaving = false, last = "";

  const target = () => { const s = steps[at]; return (s.at && shown(s.at)) || (s.or && shown(s.or)) || null; };

  /** Puts the guide back above a dialog the demonstration opened. */
  function top() { if (box.open) box.close(); box.showModal(); part('[data-gd="next"]').focus(); }

  function scrollTo(el) {
    const r = el.getBoundingClientRect(), room = innerWidth < 760 ? innerHeight - card.offsetHeight - 24 : innerHeight * 0.9;
    el.scrollIntoView({ block: innerWidth < 760 || r.height > room ? "start" : "center", behavior: "instant" });
  }

  /** Keeps the highlight and the card in place while the page scrolls or changes. */
  function place() {
    const el = target(), vw = document.documentElement.clientWidth, vh = innerHeight, w = card.offsetWidth, h = card.offsetHeight;
    const r = el?.getBoundingClientRect(), key = [at, r?.left, r?.top, r?.width, r?.height, vw, vh, h].join();
    if (key === last) return;
    last = key;
    if (!r) { ring.style.cssText = `left:${vw / 2}px;top:-20px;width:0;height:0`; card.style.cssText = `left:${(vw - w) / 2}px;top:${Math.max(12, (vh - h) / 2)}px`; return; }
    const pad = 6, a = { l: Math.max(4, r.left - pad), t: Math.max(4, r.top - pad), r: Math.min(vw - 4, r.right + pad), b: Math.min(vh - 4, r.bottom + pad) };
    ring.style.cssText = `left:${a.l}px;top:${a.t}px;width:${Math.max(0, a.r - a.l)}px;height:${Math.max(0, a.b - a.t)}px`;
    const fit = (v, most) => Math.min(Math.max(12, v), Math.max(12, most - 12)), gap = 14;
    let x = fit((a.l + a.r - w) / 2, vw - w), y;
    if (vw >= 760 && vw - a.r >= w + gap + 12) { x = a.r + gap; y = fit(a.t, vh - h); }
    else if (vw >= 760 && a.l >= w + gap + 12) { x = a.l - gap - w; y = fit(a.t, vh - h); }
    else if (vh - a.b >= h + gap + 12) y = a.b + gap;
    else if (a.t >= h + gap + 12) y = a.t - gap - h;
    // Nothing fits beside it, so cover the end of it that matters less.
    else { x = vw >= 760 ? vw - w - 16 : x; y = a.t > vh - h - 80 ? 12 : vh - h - 12; }
    card.style.cssText = `left:${x}px;top:${y}px`;
  }
  (function follow() { if (leaving) return; place(); requestAnimationFrame(follow); })();

  async function until(ok, ms = 9000) {
    for (const end = Date.now() + ms; !ok() && !fast && Date.now() < end;) await wait(60);
  }
  /** Moves the pointer to a control, if there is time to watch it. */
  async function point(el) {
    const r = el.getBoundingClientRect();
    if (r.top < 0 || r.bottom > innerHeight) scrollTo(el);
    if (fast || calm.matches) return;
    const to = el.getBoundingClientRect();
    if (hand.hidden) { hand.style.transform = `translate(${innerWidth / 2}px, ${innerHeight / 2}px)`; hand.hidden = false; hand.getBoundingClientRect(); }
    hand.style.transform = `translate(${to.left + Math.min(to.width / 2, 120)}px, ${to.top + to.height / 2}px)`;
    await until(() => false, 750);
    hand.classList.add("press"); await until(() => false, 220); hand.classList.remove("press");
  }
  async function click(sel) {
    await until(() => shown(sel), 3000);
    const el = $(sel);
    if (!el) return;
    await point(el);
    $(sel)?.click(); // The page may have redrawn it meanwhile.
  }
  /** Picks the first real option of a list. */
  async function choose(sel) {
    const el = shown(sel);
    if (!el || ![...el.options].some((o) => o.value && !o.disabled)) return;
    await point(el);
    const now = $(sel);
    now.value = [...now.options].find((o) => o.value && !o.disabled).value;
    now.dispatchEvent(new Event("change", { bubbles: true }));
  }

  function show(i) {
    at = i; fast = false;
    const s = steps[i], end = i === steps.length - 1, next = part('[data-gd="next"]'), other = part('[data-gd="other"]');
    ring.classList.add("glide"); setTimeout(() => ring.classList.remove("glide"), 300);
    part(".gd-count").textContent = `Step ${i + 1} of ${steps.length} · Sample data`;
    part("#gd-title").textContent = s.title;
    part('[data-gd="back"]').hidden = !i || end; part('[data-gd="leave"]').hidden = end;
    other.hidden = !end; other.textContent = s.nextLabel || "";
    next.textContent = end ? "Use my own data" : i ? "Next" : "Start";
    const text = () => { part(".gd-text").innerHTML = typeof s.text === "function" ? s.text() : s.text; };
    text(); next.focus();
    const el = target();
    if (el) scrollTo(el); else if (!s.at) scrollTo(document.body);
    work = (async () => {
      if (!s.act) return;
      await until(() => false, 500);
      await s.act({ click, choose, until, top });
      if (typeof s.text === "function") text();
      const now = target();
      if (now) scrollTo(now);
      await until(() => false, 500);
    })().catch((err) => console.error(err)).finally(() => { hand.hidden = true; });
  }

  async function go(by) {
    if (moving) return;
    moving = true; fast = true;
    await work; // Finishes the demonstration at once, so the next step has what it needs.
    steps[at].leave?.();
    moving = false;
    show(at + by);
  }
  const leave = () => { if (!leaving) { leaving = true; leaveGuide(); } };

  box.addEventListener("click", (e) => {
    const a = e.target.closest("[data-gd]")?.dataset.gd;
    if (a === "leave") leave();
    else if (a === "back") go(-1);
    else if (a === "other") startGuide(steps[at].next, gameId);
    else if (a === "next") { if (at === steps.length - 1) leave(); else go(1); }
  });
  box.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight" && at < steps.length - 1) go(1);
    else if (e.key === "ArrowLeft" && at) go(-1);
  });
  // Escape leaves. top() also closes the dialog for a moment, but opens it again before this runs.
  box.addEventListener("close", () => { if (!box.open) leave(); });
  top(); show(0);
}
