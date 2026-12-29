// The "What's new" page: one patch note for each day, with that day's updates in it. The entries are in changelog.js.
import { CHANGES } from "./changelog.js";

/** The updates of each day, newest day first: [{ date, updates }]. */
export function byDay(changes) {
  const days = new Map();
  for (const c of changes) days.set(c.date, [...(days.get(c.date) || []), c]);
  return [...days].map(([date, updates]) => ({ date, updates }));
}

export function createPage({ root, esc }) {
  const day = (d) => new Date(`${d}T12:00:00`).toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" });
  const rich = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
  return { render() {
    root.innerHTML = `<section class="panel changes" aria-labelledby="h-new"><h2 id="h-new">What's new</h2>
      ${byDay(CHANGES).map(({ date, updates }) => `<article><h3><time datetime="${esc(date)}">${esc(day(date))}</time></h3>
        <div>${updates.map((c) => `<h4>${esc(c.title)}</h4><ul>${c.items.map((i) => `<li>${rich(i)}</li>`).join("")}</ul>`).join("")}</div></article>`).join("")}</section>`;
  } };
}
