// The picture behind a character card, with the options Enka.Network has on its
// cards: your own picture (picked, dropped or pasted), moving, zooming, flipping,
// colors taken from the picture, a caption and an art credit.
import { artStore, drag, place, readPicture, tones, ZOOM } from "./card-art.js";

const START = { art: { x: 0.36, y: 0.32, zoom: 0.95, flip: false }, own: { x: 0.5, y: 0.4, zoom: 1, flip: false } };
// Where splash art starts on a card too narrow for the name beside it.
const NARROW = { x: 0.5, y: 0.4, zoom: 1.15, flip: false };
const fresh = () => ({ mode: "art", art: { ...START.art }, own: { ...START.own }, file: null, adaptive: true, caption: "", credit: "" });
const alike = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const MODES = [["art", "Character art"], ["own", "My picture"], ["plain", "No picture"]];

/** `ctx`: { esc, temporary }. `temporary` keeps the guide away from saved pictures. */
export function createCardArt({ esc, temporary = false }) {
  const store = artStore(temporary), box = document.querySelector("#character");
  let key = null, sources = [], now = fresh(), edit = false, turn = 0, url = null, watch = null;
  const $ = (s) => box.querySelector(s), hero = () => $(".hero"), pic = () => $(".hero-pic"), at = () => now[now.mode], loose = () => now.mode === "art";
  const size = () => ({ width: pic().naturalWidth, height: pic().naturalHeight });

  /** The card's top part. `info` is its text, `plain` the small picture used without a background. */
  function html(cardKey, rarity, art, info, plain) {
    key = cardKey; sources = art; now = { ...fresh(), ...store.get(key) }; edit = false; turn++;
    return `<header class="chead hero r${rarity}" data-mode="${now.mode}"><div class="hero-back" aria-hidden="true"><img class="hero-pic" alt="" crossorigin="anonymous" referrerpolicy="no-referrer" draggable="false" hidden></div>
      <div class="hero-plain">${plain}</div><div class="hero-info">${info}<p class="hero-caption"></p></div><small class="hero-credit"></small>
      <div class="hero-btns"><button class="btn ghost" data-art="edit" aria-expanded="false" aria-controls="art-edit">Background</button><button class="btn ghost" data-ro="close">Close</button></div></header>
      <section id="art-edit" aria-label="Card background" hidden></section>`;
  }

  /** Call after the card's HTML is in the page. */
  function mount() {
    watch?.disconnect(); watch = new ResizeObserver(() => settle()); watch.observe(hero());
    const img = pic(), mine = turn;
    img.addEventListener("load", () => { img.hidden = false; if (now.mode === "art" && alike(now.art, START.art) && hero().clientWidth < 520) now.art = { ...NARROW }; settle(); tint(); });
    img.addEventListener("error", () => { const next = now.mode === "art" && img.rest?.shift(); if (next) img.src = next; else { img.hidden = true; hero().dataset.mode = "plain"; tint(); } });
    // Dragging works only while the options are open, so the page still scrolls by touch.
    let from = null;
    hero().addEventListener("pointerdown", (e) => { if (!edit || now.mode === "plain" || e.button || e.target.closest("button")) return; from = [e.clientX, e.clientY]; hero().setPointerCapture(e.pointerId); hero().classList.add("moving"); e.preventDefault(); });
    hero().addEventListener("pointermove", (e) => { if (!from) return; move(e.clientX - from[0], e.clientY - from[1]); from = [e.clientX, e.clientY]; });
    for (const end of ["pointerup", "pointercancel"]) hero().addEventListener(end, () => { from = null; hero().classList.remove("moving"); });
    hero().addEventListener("wheel", (e) => { if (edit && now.mode !== "plain") { e.preventDefault(); zoom(e.deltaY < 0 ? 1.06 : 1 / 1.06); } }, { passive: false });
    show();
    // Saved pictures load once when the planner opens. A card opened sooner catches up here.
    store.ready.then(() => { if (mine === turn && !edit && store.get(key)) { now = { ...fresh(), ...store.get(key) }; show(); } });
  }

  function show() {
    const img = pic(); hero().dataset.mode = now.mode;
    $(".hero-caption").textContent = now.caption; $(".hero-credit").textContent = now.credit ? `Art: ${now.credit}` : "";
    if (url) URL.revokeObjectURL(url); url = null;
    img.hidden = true; img.removeAttribute("src");
    if (now.mode === "own" && now.file) { url = URL.createObjectURL(now.file); img.src = url; }
    else if (now.mode === "art") { img.rest = sources.filter(Boolean); const first = img.rest.shift(); if (first) img.src = first; else hero().dataset.mode = "plain"; }
    tint();
  }
  /** Puts the picture where the choices say. */
  function settle() {
    const img = pic(); if (!img || img.hidden || !at()) return;
    const p = place(size(), hero().getBoundingClientRect(), at(), loose());
    Object.assign(at(), p.at);
    img.style.cssText = `width:${p.width}px;height:${p.height}px;left:${p.left}px;top:${p.top}px;${at().flip ? "transform:scaleX(-1)" : ""}`;
  }
  function move(dx, dy) { if (pic().hidden) return; Object.assign(at(), drag(size(), hero().getBoundingClientRect(), at(), dx, dy, loose())); settle(); }
  function zoom(by) { at().zoom = Math.min(ZOOM.max, Math.max(ZOOM.min, at().zoom * by)); settle(); }

  /** Colors the card from its picture. */
  function tint() {
    const img = pic(); let c = null;
    if (now.adaptive && now.mode !== "plain" && img && !img.hidden) {
      const s = document.createElement("canvas"), g = s.getContext("2d", { willReadFrequently: true }); s.width = s.height = 36;
      try { g.drawImage(img, 0, 0, 36, 36); c = tones(g.getImageData(0, 0, 36, 36).data, 36, 36); } catch { /* a picture that can't be read keeps the usual colors */ }
    }
    box.classList.toggle("tinted", !!c);
    (c || ["", "", ""]).forEach((v, i) => (c ? box.style.setProperty(`--art${i + 1}`, `rgb(${v.join()})`) : box.style.removeProperty(`--art${i + 1}`)));
  }

  /* ---------- options ---------- */

  const say = (text, tone = "hint") => { const p = $("#art-msg"); if (p) { p.textContent = text; p.className = tone; } };
  function draw() {
    const own = now.mode === "own", none = now.mode === "plain", b = (a, text, label = "") => `<button class="btn ghost" data-art="${a}" ${label ? `aria-label="${label}" title="${label}"` : ""}>${text}</button>`;
    $("#art-edit").innerHTML = `<div class="tabs" role="group" aria-label="Background">${MODES.map(([k, n]) => `<button data-art="mode" data-id="${k}" class="${k === now.mode ? "on" : ""}" aria-pressed="${k === now.mode}">${n}</button>`).join("")}</div>
      ${own ? `<div class="art-row"><label class="btn ghost" for="art-file">${now.file ? "Change picture" : "Choose a picture"}</label><input type="file" id="art-file" class="sr" accept="image/png,image/jpeg,image/webp,image/gif,image/bmp">
        ${now.file ? b("remove", "Remove picture") : ""}<span class="hint">Or drop one here, or paste it with Ctrl+V.</span></div>` : ""}
      ${none || (own && !now.file) ? "" : `<div class="art-row">${b("in", "+", "Zoom in")}${b("out", "−", "Zoom out")}${b("left", "←", "Move left")}${b("right", "→", "Move right")}${b("up", "↑", "Move up")}${b("down", "↓", "Move down")}${b("flip", "Flip")}${b("reset", "Reset position")}<span class="hint">Or drag the picture, and scroll on it to zoom.</span></div>`}
      ${none ? "" : `<label class="f chk" for="art-adaptive"><input type="checkbox" id="art-adaptive" ${now.adaptive ? "checked" : ""}><span>Color the card to match the picture</span></label>`}
      <div class="fields"><label class="f" for="art-caption"><span>Caption</span><input id="art-caption" maxlength="80" autocomplete="off" value="${esc(now.caption)}"></label>
        <label class="f" for="art-credit"><span>Art credit</span><input id="art-credit" maxlength="80" autocomplete="off" placeholder="Artist or link" value="${esc(now.credit)}"></label></div>
      <p id="art-msg" class="hint" role="status">Your picture stays in this browser and isn't sent anywhere.</p>
      <div class="art-row"><button class="btn" data-art="save">Save</button>${b("cancel", "Cancel")}</div>`;
  }
  function toggle(on) {
    edit = on; $("#art-edit").hidden = !on; hero().classList.toggle("editing", on);
    $("[data-art=edit]").setAttribute("aria-expanded", String(on)); $("[data-art=edit]").hidden = on;
    if (on) { draw(); box.scrollTop = 0; $("#art-edit button.on")?.focus(); } else $("[data-art=edit]").focus();
  }
  function cancel() { now = { ...fresh(), ...store.get(key) }; toggle(false); show(); }
  async function take(file) {
    const mine = turn;
    say("Reading the picture…");
    try {
      const ready = await readPicture(file);
      if (mine !== turn || !edit) return;
      now.file = ready; now.mode = "own"; now.own = { ...START.own }; draw(); show();
    } catch (err) { if (mine === turn) say(err.message, "warn"); }
  }
  async function keep() {
    if (now.mode === "own" && !now.file) { say("Choose a picture first, or pick Character art.", "warn"); return; }
    const usual = fresh(), mine = turn;
    if (alike(now.art, NARROW)) now.art = usual.art;
    const same = !now.file && alike(now, usual);
    try {
      const kept = await store.set(key, same ? null : structuredClone(now));
      if (mine !== turn) return;
      if (kept) toggle(false); else say("Saved until you close this page. This browser doesn't let the planner keep pictures.", "warn");
    } catch (err) { if (mine === turn) say(err.message, "warn"); }
  }

  const STEP = { left: [-24, 0], right: [24, 0], up: [0, -24], down: [0, 24] };
  box.addEventListener("click", (e) => {
    const t = e.target.closest("[data-art]"), a = t?.dataset.art;
    if (!a) return;
    if (a === "edit") { now = structuredClone(now); toggle(true); }
    else if (a === "mode") { now.mode = t.dataset.id; draw(); show(); $("#art-edit button.on").focus(); }
    else if (a === "in") zoom(1.12); else if (a === "out") zoom(1 / 1.12);
    else if (STEP[a]) move(...STEP[a]);
    else if (a === "flip") { at().flip = !at().flip; settle(); }
    else if (a === "reset") { now[now.mode] = { ...(now.mode === "art" && hero().clientWidth < 520 ? NARROW : START[now.mode]) }; settle(); }
    else if (a === "remove") { now.file = null; draw(); show(); }
    else if (a === "save") keep(); else if (a === "cancel") cancel();
  });
  box.addEventListener("input", (e) => {
    if (e.target.id === "art-caption") { now.caption = e.target.value; $(".hero-caption").textContent = now.caption; }
    else if (e.target.id === "art-credit") { now.credit = e.target.value; $(".hero-credit").textContent = now.credit ? `Art: ${now.credit}` : ""; }
  });
  box.addEventListener("change", (e) => {
    if (e.target.id === "art-adaptive") { now.adaptive = e.target.checked; tint(); }
    else if (e.target.id === "art-file" && e.target.files[0]) take(e.target.files[0]);
  });
  const fileIn = (data) => [...(data?.files || [])].find((f) => f.type.startsWith("image/"));
  document.addEventListener("paste", (e) => { const f = edit && box.open && fileIn(e.clipboardData); if (f) { e.preventDefault(); take(f); } });
  box.addEventListener("dragover", (e) => { if (e.dataTransfer?.types.includes("Files")) { e.preventDefault(); e.dataTransfer.dropEffect = edit ? "copy" : "none"; } });
  // Dropping a file without the options open must not make the browser leave the page.
  box.addEventListener("drop", (e) => { if (!e.dataTransfer?.types.includes("Files")) return; e.preventDefault(); if (!edit) return; const f = fileIn(e.dataTransfer); if (f) take(f); else say("That isn't a picture.", "warn"); });
  box.addEventListener("close", () => { turn++; edit = false; watch?.disconnect(); if (url) URL.revokeObjectURL(url); url = null; });

  return { html, mount };
}
