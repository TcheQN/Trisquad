// The "What's new" page. The entries are in changelog.js.
import { CHANGES } from "./changelog.js";

export function createPage({ root, esc }) {
  const day = (d) => new Date(`${d}T12:00:00`).toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" });
  const rich = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
  return { render() {
    root.innerHTML = `<section class="panel changes" aria-labelledby="h-new"><h2 id="h-new">What's new</h2>
      ${CHANGES.map((c) => `<article><time datetime="${esc(c.date)}">${esc(day(c.date))}</time><div><h3>${esc(c.title)}</h3><ul>${c.items.map((i) => `<li>${rich(i)}</li>`).join("")}</ul></div></article>`).join("")}</section>`;
  } };
}
