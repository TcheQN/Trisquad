// "Import from HoYoLAB", in its own window and in Settings. Nothing changes until the user confirms.
import { bookmarklet, script } from "./hoyolab-capture.js";
import { BOOKMARK, HOME, SITES, pageUrl } from "./hoyolab-pages.js";

const HOYO_ORIGIN = "https://act.hoyolab.com";
const WAIT = "#hoyolab-import";
const names = (list) => new Intl.ListFormat("en").format(list);

/** `ctx`: { read(text), apply(result) } from the endgame panel, and changed() after an import. */
export function createImport({ read, apply, changed = () => {} }) {
  const box = document.querySelector("#hoyolab");
  box.innerHTML = '<header><h2 id="h-hoyo">Import from HoYoLAB</h2><button class="link" data-hy="close">Close</button></header>';
  // One set of controls. It sits in the window, or in Settings while that page is open.
  const body = document.createElement("div");
  box.append(body);
  body.innerHTML = `
    <p class="note">Brings in all your characters with stats, skill levels, light cones and relics, plus your endgame stars and squads. For Genshin it reads characters, Constellations, weapons and endgame results. For Zenless it reads agents, Mindscapes, W-Engines, Drive Discs, skills, endgame results and events. You sign in on HoYoLAB itself, so this planner never sees your login.</p>
    <ol class="hy-steps">
      <li><b>Once:</b> drag this to your bookmarks bar. <a class="btn ghost" id="hy-mark" href="#">Trisquad import</a>
        <p class="hint">Ctrl+Shift+B shows the bar.${/Firefox\//.test(navigator.userAgent) ? " You can also right-click it and choose Bookmark Link." : ""} <b>Already have a bookmark from before?</b> Delete it and drag this one instead, because the old one can't read everything.</p></li>
      <li>Open your battle records on HoYoLAB, and sign in there if it asks: <a class="btn" href="${HOME.hsr}" target="_blank" rel="noopener">Star Rail</a> <a class="btn" href="${HOME.genshin}" target="_blank" rel="noopener">Genshin</a> <a class="btn" href="${HOME.zzz}" target="_blank" rel="noopener">Zenless</a> If the page was already open, reload it.</li>
      <li>Press the bookmark. A small box shows each page to open, with links. Press <b>Next</b> until all are ticked. For Genshin, also press <b>Read characters' artifacts</b>, and for Zenless <b>Read agents' gear</b>. Each game is a separate trip.</li>
      <li>Press <b>Send to planner</b>. Your data opens here, ready to confirm. It is copied too, so if nothing arrives, press this: <button class="btn ghost" data-hy="paste">Paste</button></li></ol>
    <p id="hy-msg" role="status"></p>
    <footer><button class="btn" data-hy="import" disabled>Import</button></footer>
    <details><summary>Links to each page</summary>
      <p class="hint">The bookmark opens these for you. They show the records of whoever is signed in.</p>
      ${SITES.map((s) => `<p><b>${s.name}</b></p><ul class="hy-links">${s.pages.map((p) => `<li><a href="${pageUrl(p)}" target="_blank" rel="noopener">${p.name}</a></li>`).join("")}</ul>`).join("")}</details>
    <details><summary>Paste or open a file yourself</summary>
      <textarea id="hy-paste" rows="3" aria-label="Copied HoYoLAB data" placeholder="Click here and press Ctrl+V"></textarea>
      <p class="hint">Or <label for="hy-file">open a saved file:</label> <input type="file" id="hy-file" accept=".json,.txt,application/json,text/plain"></p></details>
    <details><summary>If the bookmark doesn't work</summary>
      <p>If no box appears, <button class="link" data-hy="script">copy the script</button> and run it in the page's console (F12). Or copy one answer yourself:</p><ol>
      <li>On the battle records page, press F12, open <b>Network</b> and filter for <code>avatar/info</code>.</li>
      <li>Open your character list. If nothing shows, refresh once.</li>
      <li>Right-click the row and copy its <b>response</b>. Never copy the request, its headers or cURL, because those contain your login.</li></ol></details>`;
  const planner = location.origin + location.pathname;
  const $ = (sel) => body.querySelector(sel);
  const button = $("[data-hy=import]"), msg = $("#hy-msg");
  let ready = null, turn = 0;
  $("#hy-mark").href = bookmarklet(planner);

  const say = (text, tone = "") => { msg.textContent = text; msg.className = tone; };
  function reset() {
    ready = null; turn++; button.disabled = true; button.textContent = "Import";
    $("#hy-paste").value = ""; $("#hy-file").value = ""; say("");
  }

  /** Why a copy has nothing in it. `made` is the number of the bookmark it came from, 0 for a saved answer. */
  const nothing = (made) => (made && made < BOOKMARK
    ? 'Nothing to import: this came from your old bookmark, and it hadn\'t read any page. Delete the old one, called "Squad Planner import", and drag "Trisquad import" from step 1 to your bookmarks bar. Then reload the HoYoLAB page and press the new one.'
    : made ? "Nothing to import: the bookmark hadn't read any page yet. On HoYoLAB, press Next in its box until the pages are ticked, then send or copy again."
    : "There is nothing to import in that data. Open your character list on HoYoLAB first, then copy its response again.");

  async function check(text) {
    const mine = ++turn;
    ready = null; button.disabled = true; button.textContent = "Import"; say("Reading your data…");
    try {
      const r = await read(text);
      if (mine !== turn) return;
      const parts = [r.found.length && `${r.found.length} character${r.found.length === 1 ? "" : "s"}`, r.modes.length && `${r.modes.length} endgame result${r.modes.length === 1 ? "" : "s"}`, r.events?.length && `${r.events.length} event${r.events.length === 1 ? "" : "s"}`].filter(Boolean);
      if (!parts.length) { say(nothing(r.bookmark), "warn"); return; }
      ready = r; button.disabled = false; button.textContent = `Import ${names(parts)}`;
      say(`Found ${names(parts)}. Your roster changes only when you press the button.${r.bookmark && r.bookmark < BOOKMARK ? " This came from an older bookmark. Replace it with the one above." : ""}`, "applies");
    } catch (err) { if (mine === turn) say(err.message || "That could not be read.", "warn"); }
  }

  // The data can be several MB, so it is read from the clipboard and not put in the box.
  $("#hy-paste").addEventListener("paste", (e) => {
    const text = e.clipboardData?.getData("text/plain");
    if (!text) return;
    e.preventDefault(); e.target.value = `${text.trim().slice(0, 80)}…`; check(text);
  });
  $("#hy-paste").addEventListener("change", (e) => { if (!ready && e.target.value.trim() && !e.target.value.endsWith("…")) check(e.target.value); });
  $("#hy-file").addEventListener("change", (e) => { if (e.target.files[0]) e.target.files[0].text().then(check); });
  $("#hy-mark").addEventListener("click", (e) => { e.preventDefault(); say("Drag that button to your bookmarks bar. It works on the HoYoLAB page, not here."); });
  box.querySelector("[data-hy=close]").addEventListener("click", () => box.close());
  body.addEventListener("click", (e) => {
    const a = e.target.closest("[data-hy]")?.dataset.hy;
    if (a === "script") navigator.clipboard.writeText(script(planner)).then(() => say("Script copied."), () => say("The browser blocked the copy."));
    else if (a === "paste") paste();
    else if (a === "import" && ready) { const text = apply(ready); reset(); say(text, "applies"); changed(); }
  });
  /** Reads what the bookmark copied. Browsers allow this only right after a click, and may ask first. */
  async function paste() {
    let text = "";
    // Firefox and Safari show their own small button that has to be pressed too.
    const asking = setTimeout(() => say("Press the small Paste button your browser shows."), 400);
    try { text = await navigator.clipboard.readText(); } catch { /* said below */ }
    clearTimeout(asking);
    if (text) return check(text);
    $("#hy-paste").closest("details").open = true; $("#hy-paste").focus();
    say("The browser didn't hand over what you copied. Click the box below and press Ctrl+V.", "warn");
  }
  const open = () => { reset(); box.append(body); if (!box.open) box.showModal(); };

  // The bookmark opened this window. Tell HoYoLAB it is ready until the data comes.
  let arrived = false;
  const late = () => say("Nothing arrived by itself, because this browser keeps the two tabs apart. The bookmark copied your data too, so press Paste above.", "warn");
  addEventListener("message", (e) => {
    if (e.origin !== HOYO_ORIGIN || !window.opener || e.source !== window.opener || e.data?.kind !== "squad-planner-data" || typeof e.data.text !== "string") return;
    if (!arrived) { arrived = true; check(e.data.text); }
  });
  function wait() {
    if (location.hash !== WAIT) return;
    history.replaceState(null, "", planner);
    arrived = false; open();
    if (!window.opener) { late(); return; }
    say("Waiting for your HoYoLAB data…");
    let left = 16;
    const call = () => { if (arrived) return; if (!left--) { late(); return; } try { window.opener.postMessage("squad-planner-ready", HOYO_ORIGIN); } catch { /* tried again */ } setTimeout(call, 500); };
    call();
  }
  // Pressing Send again can reuse this tab without loading it again.
  addEventListener("hashchange", wait);
  wait();
  return { open, paste, placeIn(el) { if (!el.contains(body)) { reset(); el.append(body); } } };
}
