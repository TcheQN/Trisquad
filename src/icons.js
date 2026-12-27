// Pictures with fallbacks. `sources` is a list of addresses to try in order.
// When none loads, the picture turns into the first letters of its name.
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/** `alt` is read aloud. Leave it empty when the name is written next to the picture. */
export function img(sources, { alt = "", cls = "", size = 24, name = alt } = {}) {
  const [first, ...rest] = (sources || []).filter(Boolean);
  if (!first) return blank(name, cls);
  return `<img class="${cls}" src="${esc(first)}" data-next="${esc(rest.join("|"))}" data-name="${esc(name)}" alt="${esc(alt)}" width="${size}" height="${size}" loading="lazy" decoding="async" referrerpolicy="no-referrer">`;
}
const letters = (name) => String(name || "?").split(/\s+/).map((w) => w[0]).join("").slice(0, 2);
const blank = (name, cls) => `<span class="${cls} noimg" aria-hidden="true">${esc(letters(name))}</span>`;

// Errors on images don't bubble, so this listens on the way down.
if (typeof document !== "undefined") document.addEventListener("error", (e) => {
  const el = e.target;
  if (el.tagName !== "IMG" || el.dataset.next === undefined) return;
  const [next, ...rest] = el.dataset.next.split("|").filter(Boolean);
  if (next) { el.dataset.next = rest.join("|"); el.src = next; return; }
  el.outerHTML = blank(el.dataset.name, el.className);
}, true);
