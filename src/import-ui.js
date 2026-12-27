// The "Import from HoYoLAB" window. Nothing changes until the user confirms.
import { bookmarklet, script } from "./hoyolab-capture.js";

const HOYOLAB = "https://act.hoyolab.com/app/community-game-records-sea/rpg/index.html?gid=6#/hsr";

const HOYO_ORIGIN = "https://act.hoyolab.com";
const WAIT = "#hoyolab-import";

/** `ctx`: { read(text), apply(result) } from the endgame panel. */
export function createImport({ read, apply }) {
  const box = document.querySelector("#hoyolab");
  box.innerHTML = `
    <header><h2 id="h-hoyo">Import from HoYoLAB</h2><button class="link" data-hy="close">Close</button></header>
    <p class="note">Brings in all your characters with stats, light cones and relics, plus your endgame stars and squads. You sign in on HoYoLAB itself, so this planner never sees your login.</p>
    <h3>1. Copy your data</h3>
    <p><a href="${HOYOLAB}" target="_blank" rel="noopener">Open your HoYoLAB battle records</a> and sign in there. Then use one of these:</p>
    <details open><summary>With a bookmark (easiest)</summary><ol>
      <li>Drag this to your bookmarks bar, once: <a class="btn ghost" id="hy-mark" href="#">Squad Planner import</a><br>Ctrl+Shift+B shows the bar.</li>
      <li>On the battle records page, click the bookmark. A small box appears.</li>
      <li>Open your character list and each endgame mode. They tick off as they load.</li>
      <li>Press <b>Send to planner</b>. This page opens with your data, ready to confirm.</li></ol>
      <p class="hint">If the box does not appear, <button class="link" data-hy="script">copy the script</button> and run it in the page's console (F12).</p></details>
    <details><summary>With F12, if the bookmark does not work</summary><ol>
      <li>On the battle records page, press F12, open <b>Network</b> and filter for <code>avatar/info</code>.</li>
      <li>Open your character list. If nothing shows, refresh once.</li>
      <li>Right-click the row and copy its <b>response</b>. Never copy the request, its headers or cURL, because those contain your login.</li></ol></details>
    <h3>2. Or paste it here</h3>
    <textarea id="hy-paste" rows="3" aria-label="Copied HoYoLAB data" placeholder="Click here and press Ctrl+V"></textarea>
    <p class="hint">Or <label for="hy-file">open a saved file:</label> <input type="file" id="hy-file" accept=".json,.txt,application/json,text/plain"></p>
    <p id="hy-msg" role="status"></p>
    <footer><button class="btn" data-hy="import" disabled>Import</button></footer>`;
  const planner = location.origin + location.pathname;
  const $ = (sel) => box.querySelector(sel);
  const button = $("[data-hy=import]"), msg = $("#hy-msg");
  let ready = null, turn = 0;
  $("#hy-mark").href = bookmarklet(planner);

  const say = (text, tone = "") => { msg.textContent = text; msg.className = tone; };
  function reset() {
    ready = null; turn++; button.disabled = true; button.textContent = "Import";
    $("#hy-paste").value = ""; $("#hy-file").value = ""; say("");
  }

  async function check(text) {
    const mine = ++turn;
    ready = null; button.disabled = true; button.textContent = "Import"; say("Reading your data…");
    try {
      const r = await read(text);
      if (mine !== turn) return;
      const parts = [r.found.length && `${r.found.length} character${r.found.length === 1 ? "" : "s"}`, r.modes.length && `${r.modes.length} endgame result${r.modes.length === 1 ? "" : "s"}`].filter(Boolean);
      if (!parts.length) { say("There is nothing to import in that data. Open your character list on HoYoLAB first, then copy again.", "warn"); return; }
      ready = r; button.disabled = false; button.textContent = `Import ${parts.join(" and ")}`;
      say(`Found ${parts.join(" and ")}. Your roster changes only when you press the button.`, "applies");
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
  box.addEventListener("click", (e) => {
    const a = e.target.closest("[data-hy]")?.dataset.hy;
    if (a === "close") box.close();
    else if (a === "script") navigator.clipboard.writeText(script(planner)).then(() => say("Script copied."), () => say("The browser blocked the copy."));
    else if (a === "import" && ready) { const text = apply(ready); reset(); say(text, "applies"); }
  });
  const open = () => { reset(); if (!box.open) box.showModal(); };

  // The bookmark opened this window. Tell HoYoLAB it is ready, then wait for the data.
  if (location.hash === WAIT) {
    history.replaceState(null, "", planner);
    open();
    if (window.opener) {
      say("Waiting for your HoYoLAB data…");
      addEventListener("message", (e) => {
        if (e.origin === HOYO_ORIGIN && e.source === window.opener && e.data?.kind === "squad-planner-data" && typeof e.data.text === "string") check(e.data.text);
      });
      window.opener.postMessage("squad-planner-ready", HOYO_ORIGIN);
    } else say("The browser separated this page from HoYoLAB. Use Copy instead there, then paste here.", "warn");
  }
  return { open };
}
