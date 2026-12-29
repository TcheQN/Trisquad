// The "Ask AI" window: a question the player can change, and buttons that copy it and
// open their own AI. The planner has no AI and sends nothing until a button is pressed.
// Claude and ChatGPT read a question from their address, but neither promises to keep
// doing so. That's why it is always copied as well.
import { ASSISTANTS, linkFor } from "./ask-ai.js";

let box = null, turn = 0, current = null;

function make() {
  box = document.createElement("dialog");
  box.id = "ask-ai"; box.setAttribute("aria-labelledby", "h-ask");
  document.body.append(box);
  box.addEventListener("click", (e) => {
    if (e.target === box || e.target.closest("[data-ask=close]")) { box.close(); return; }
    const t = e.target.closest("[data-ask]");
    if (t?.dataset.ask === "copy") say(copy() ? "Copied. Paste it into any AI chat." : "Your browser didn't allow copying. Select the text and copy it yourself.");
    else if (t?.dataset.ask === "open") opened(t);
  });
  box.addEventListener("auxclick", (e) => { const t = e.target.closest("[data-ask=open]"); if (t && e.button === 1) opened(t); });
  box.addEventListener("input", (e) => { if (e.target.id === "ask-text") { e.target.dataset.edited = "1"; links(); } });
  box.addEventListener("change", (e) => {
    if (e.target.dataset.pick === undefined) return;
    const id = e.target.id;
    current.pick(e.target); drawPicks(); fill();
    box.querySelector(`#${id}`)?.focus();
  });
  box.addEventListener("close", () => { turn++; });
}
const field = () => box.querySelector("#ask-text");
const say = (text) => { box.querySelector("#ask-msg").textContent = text; };

/** Copies before the new tab opens. The older way works within the click, so the tab isn't blocked. */
function copy() {
  const el = field(), { activeElement: at } = document;
  el.focus(); el.select();
  let done = false;
  try { done = document.execCommand("copy"); } catch { /* reported by the caller */ }
  el.setSelectionRange(0, 0); el.scrollTop = 0; at?.focus?.();
  return done;
}
function opened(a) {
  const copied = copy(), name = a.dataset.name, filled = !!a.dataset.filled;
  say(filled ? `${name} opens with your question filled in.${copied ? " If the chat is empty, paste it. It's copied too." : " If the chat is empty, copy the text above and paste it."}`
    : copied ? `Copied. Paste it into ${name}.` : `Copy the text above and paste it into ${name}.`);
}
function links() {
  for (const a of box.querySelectorAll("[data-ask=open]")) {
    const { url, filled } = linkFor(ASSISTANTS.find((x) => x.id === a.dataset.id), field().value);
    a.href = url; a.dataset.filled = filled ? "1" : "";
  }
}

const drawPicks = () => { box.querySelector("#ask-picks").innerHTML = current.picks?.() || ""; };
/** Writes the question. A choice made in the window replaces what the player typed, because it asks something else. */
function fill() {
  const mine = ++turn, { text, better } = current.make(), wait = box.querySelector("#ask-wait"), msg = box.querySelector("#ask-msg");
  field().value = text; field().scrollTop = 0; delete field().dataset.edited; msg.textContent = "";
  wait.textContent = better ? "Working out the damage estimates…" : "";
  links();
  better?.catch((err) => { console.error(err); return null; }).then((next) => {
    if (mine !== turn) return;
    wait.textContent = "";
    if (next && !field().dataset.edited) { field().value = next; links(); }
  });
}

/**
 * Opens the window. make() gives { text, better }. `text` is the question. `tip` is advice for a better answer, or "".
 * `better`, optional, is a promise of the question with numbers that take a moment. It
 * replaces the text unless the player has changed it.
 * Choices in the window are optional: picks() gives their HTML, with `data-pick` on each
 * field, and pick(field) takes a changed one before the question is written again.
 */
export function askAi({ esc, title, tip = "", make: write, picks, pick }) {
  if (!box) make();
  current = { make: write, picks, pick };
  box.innerHTML = `<header><h2 id="h-ask">${esc(title)}</h2><button class="x" data-ask="close" aria-label="Close">✕</button></header>
    <p>Take this question to your own AI. You can change it first.</p>
    ${tip ? `<p class="alert">${esc(tip)}</p>` : ""}
    <div id="ask-picks"></div>
    <label for="ask-text" class="sr">Your question</label><textarea id="ask-text" rows="14" spellcheck="false"></textarea>
    <p class="hint" id="ask-wait" role="status"></p>
    <div class="row">${ASSISTANTS.map((a) => `<a class="btn" data-ask="open" data-id="${a.id}" data-name="${esc(a.name)}" target="_blank" rel="noopener noreferrer">Ask ${esc(a.name)} ↗</a>`).join("")}<button class="btn ghost" data-ask="copy">Copy</button></div>
    <p id="ask-msg" role="status"></p>
    <p class="hint">Only this text goes to the AI you pick, when you open it. It has no UID or player name. ChatGPT may answer right away. AI answers can be wrong, so check before you spend.</p>`;
  drawPicks(); fill();
  if (!box.open) box.showModal();
  box.scrollTop = 0;
}
