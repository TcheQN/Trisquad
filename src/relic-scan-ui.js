// The "Add relics from screenshots" window. It reads pictures the user took, one relic each.
// Nothing is saved until the user confirms, and pictures never leave the browser.
import { asText, loadCatalog, parsePanel, relicKey, toScannerFile } from "./games/hsr/relic-scan.js";
import { readPanel } from "./relic-ocr.js";

const stat = (s) => `${s.name} ${s.percent ? `${s.value.toFixed(1)}%` : s.value}`;

/**
 * `save(relics)` receives the confirmed relics and may return a message to show.
 * Each relic: { setId, set, name, slot, rarity, level, main, subs, preview, equipped }, where a stat is { name, percent, value }.
 * Without `save`, the window only offers the file.
 */
export function createRelicScanner({ save } = {}) {
  const box = document.createElement("dialog");
  box.id = "relic-scan";
  box.setAttribute("aria-labelledby", "h-relics");
  box.innerHTML = `
    <header><h2 id="h-relics">Add relics from screenshots</h2><button class="link" data-rs="close">Close</button></header>
    <p class="note">You take the screenshots yourself, and the planner only reads the pictures. It never touches the game, and the pictures stay in this browser.</p>
    <ol>
      <li>Set the game's text to English and open your relics.</li>
      <li>Click a relic so its details show on the right, then press <b>Win + Print Screen</b>. Repeat for each relic.</li>
      <li>Drop the pictures here, or choose them from <b>Pictures › Screenshots</b>. You can also paste one with Ctrl+V.</li>
    </ol>
    <p><label for="rs-file">Choose screenshots:</label> <input type="file" id="rs-file" accept="image/*" multiple></p>
    <p id="rs-msg" role="status"></p>
    <ul id="rs-list"></ul>
    <footer>${save ? '<button class="btn" data-rs="save" disabled>Save relics</button> ' : ""}<button class="btn ghost" data-rs="file" disabled>Download for Fribbels optimizer</button></footer>`;
  document.body.append(box);
  const $ = (sel) => box.querySelector(sel);
  let items = [], nextId = 1, busy = 0, note = "";

  const good = () => items.filter((i) => i.relic && !i.issues.length);
  const say = (text, tone = "") => { $("#rs-msg").textContent = text; $("#rs-msg").className = tone; };

  function status() {
    const ready = good().length, broken = items.filter((i) => i.issues.length).length;
    for (const b of box.querySelectorAll("[data-rs=save],[data-rs=file]")) b.disabled = busy > 0 || !ready;
    const parts = [busy && `Reading ${busy} more…`, ready && `${ready} relic${ready === 1 ? "" : "s"} read.`, broken && `${broken} need${broken === 1 ? "s" : ""} a fix or will be left out.`, note].filter(Boolean);
    say(parts.join(" "), broken ? "warn" : ready ? "applies" : "");
  }

  function draw(item) {
    let li = $(`[data-id="${item.id}"]`);
    if (!li) { li = document.createElement("li"); li.dataset.id = item.id; $("#rs-list").append(li); }
    li.replaceChildren();
    const add = (tag, text, props = {}) => { const el = Object.assign(document.createElement(tag), { textContent: text, ...props }); li.append(el); return el; };
    const r = item.relic;
    if (r && !item.issues.length) {
      add("b", `${r.name} +${r.level}`);
      add("div", `${r.rarity}-star ${r.slot}, ${stat(r.main)}${r.equipped ? ", worn" : ""}`);
      add("div", [...r.subs.map(stat), ...r.preview.map((s) => `${stat(s)} (locked)`)].join(" · "), { className: "hint" });
    } else {
      add("b", r?.name || item.from);
      add("div", item.issues.join(" "), { className: "warn" });
    }
    if (item.editing) {
      const text = add("textarea", "", { rows: 7, value: item.text });
      text.setAttribute("aria-label", "Relic text: name, level, main stat, then substats, one per line");
      text.dataset.edit = item.id;
      add("button", "Check", { className: "btn" }).dataset.rs = "check";
    } else add("button", "Fix", { className: "link" }).dataset.rs = "fix";
    add("button", "Remove", { className: "link" }).dataset.rs = "remove";
  }

  /** Puts a reading in the list, unless the same relic is there already. */
  function put(item, { relic, issues }) {
    item.relic = relic;
    item.issues = issues;
    const twin = relic && !issues.length && good().find((i) => i.id !== item.id && relicKey(i.relic) === relicKey(relic));
    if (twin) { items = items.filter((i) => i.id !== item.id); $(`[data-id="${item.id}"]`)?.remove(); note = `Skipped a second picture of ${relic.name}.`; return; }
    if (!items.includes(item)) items.push(item);
    draw(item);
  }

  async function add(files) {
    const pictures = [...files].filter((f) => f.type.startsWith("image/"));
    note = pictures.length < files.length ? "Some files were not pictures." : "";
    busy += pictures.length;
    status();
    for (const file of pictures) {
      const item = { id: nextId++, from: file.name || "Pasted picture", text: "" };
      try {
        const catalog = await loadCatalog();
        const lines = await readPanel(file);
        const result = parsePanel(lines, catalog);
        item.text = result.relic ? asText(result.relic) : "";
        put(item, result);
      } catch (err) { put(item, { relic: null, issues: [err?.message || "This picture could not be read."] }); }
      busy--;
      status();
    }
  }

  function download() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(toScannerFile(good().map((i) => i.relic)), null, 2)], { type: "application/json" }));
    Object.assign(document.createElement("a"), { href: url, download: "relics.json" }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  $("#rs-file").addEventListener("change", (e) => { add(e.target.files); e.target.value = ""; });
  box.addEventListener("dragover", (e) => e.preventDefault());
  box.addEventListener("drop", (e) => { e.preventDefault(); add(e.dataTransfer.files); });
  box.addEventListener("paste", (e) => { if (e.clipboardData.files.length) { e.preventDefault(); add(e.clipboardData.files); } });
  box.addEventListener("input", (e) => { const i = items.find((x) => x.id === Number(e.target.dataset.edit)); if (i) i.text = e.target.value; });
  box.addEventListener("click", async (e) => {
    const action = e.target.closest("[data-rs]")?.dataset.rs;
    const item = items.find((i) => i.id === Number(e.target.closest("[data-id]")?.dataset.id));
    if (action === "close") box.close();
    else if (action === "remove") { items = items.filter((i) => i !== item); e.target.closest("li").remove(); note = ""; status(); }
    else if (action === "fix") { item.editing = true; item.text ||= "Relic name\n+15\nHP 705\nSPD 2"; draw(item); box.querySelector(`[data-edit="${item.id}"]`).focus(); }
    else if (action === "check") {
      try {
        const equipped = item.relic?.equipped || false;
        const result = parsePanel(item.text.split("\n"), await loadCatalog());
        if (result.relic) result.relic.equipped = equipped;
        item.editing = result.issues.length > 0;
        note = "";
        put(item, result);
      } catch (err) { note = err.message; }
      status();
    } else if (action === "file") download();
    else if (action === "save") {
      const text = await save(good().map((i) => i.relic));
      items = items.filter((i) => i.issues.length);
      $("#rs-list").replaceChildren();
      items.forEach(draw);
      note = "";
      status();
      say(text || "Relics saved.", "applies");
    }
  });
  return { open() { status(); box.showModal(); } };
}
