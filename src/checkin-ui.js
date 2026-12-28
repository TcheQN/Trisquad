// The daily check-in box below the side menu.
import { CHECKINS, isDone, mark, nextCheckin } from "./checkin.js";

/** `state.checkin` holds the last day each game was done. `icon(id)` is a game's picture. */
export function createCheckin({ root, state, esc, save, icon }) {
  let shown = "";
  function render() {
    const now = Date.now(), done = CHECKINS.filter((c) => isDone(state.checkin, c.id, now)).length;
    const reset = new Date(nextCheckin(now)).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    const html = `<h2>Daily check-in <small>${done} of ${CHECKINS.length}</small></h2>
      <ul>${CHECKINS.map((c) => {
        const on = isDone(state.checkin, c.id, now);
        return `<li class="${on ? "on" : ""}"><a href="${esc(c.url)}" target="_blank" rel="noopener" data-checkin="${c.id}"><img src="${esc(icon(c.id))}" alt="" width="28" height="28"><span>${esc(c.name)}<small>${on ? "Done today" : "Check in ↗"}</small></span></a>
          <button data-tick="${c.id}" aria-pressed="${on}" aria-label="${esc(c.name)} done today" title="${on ? "Untick" : "Tick without opening"}">${on ? "✓" : ""}</button></li>`;
      }).join("")}</ul>
      <p>Opening a page ticks it. Untick it if you didn't check in. New day at ${esc(reset)}.</p>`;
    if (html === shown) return;
    const at = document.activeElement, kind = root.contains(at) && (at.dataset.tick ? "tick" : at.dataset.checkin && "checkin"), id = kind && at.dataset[kind];
    root.innerHTML = shown = html;
    if (id) root.querySelector(`[data-${kind}="${id}"]`).focus();
  }
  const set = (id, done) => { state.checkin = mark(state.checkin, id, done, Date.now()); save(); render(); };
  const opened = (e) => {
    const a = e.target.closest("[data-checkin]");
    // After the click, so the browser follows the link before the box is drawn again.
    if (a && e.button < 2) setTimeout(() => set(a.dataset.checkin, true));
  };
  root.addEventListener("click", (e) => {
    const b = e.target.closest("[data-tick]");
    if (b) set(b.dataset.tick, b.getAttribute("aria-pressed") !== "true"); else opened(e);
  });
  root.addEventListener("auxclick", opened); // The middle button opens links too.
  // A new day can start while the planner is open.
  setInterval(render, 60000);
  document.addEventListener("visibilitychange", render);
  root.hidden = false;
  return { render };
}
