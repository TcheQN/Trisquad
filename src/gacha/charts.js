// Column charts for the pull history. One series each, so one color and no legend.

/**
 * Pulls per month, or per quarter when there are more than 36 months.
 * Returns { every, bars: [{ label, short, n, tops }] }, with empty months kept.
 */
export function byMonth(pulls) {
  if (!pulls.length) return { every: "month", bars: [] };
  const at = (ms) => { const d = new Date(ms); return d.getFullYear() * 12 + d.getMonth(); };
  const first = at(pulls[0].time), last = at(pulls[pulls.length - 1].time), size = last - first >= 36 ? 3 : 1;
  const from = Math.floor(first / size), bars = [];
  for (let i = from; i <= Math.floor(last / size); i++) {
    const m = i * size, year = Math.floor(m / 12), day = new Date(year, m % 12, 1);
    bars.push({ label: size === 3 ? `${day.toLocaleDateString("en", { month: "short" })} to ${new Date(year, m % 12 + 2, 1).toLocaleDateString("en", { month: "short", year: "numeric" })}` : day.toLocaleDateString("en", { month: "long", year: "numeric" }),
      short: m % 12 === 0 || i === from ? String(year) : "", n: 0, tops: 0 });
  }
  for (const p of pulls) { const b = bars[Math.floor(at(p.time) / size) - from]; b.n++; if (p.five) b.tops++; }
  // A partial first year would crowd the next year's label.
  const second = bars.findIndex((b, i) => i && b.short);
  if (second > 0 && second < bars.length / 8) bars[0].short = "";
  return { every: size === 3 ? "quarter" : "month", bars };
}

/** How many top items took 1 to 10 rolls, 11 to 20 and so on, up to the hard pity. */
export function byPity(fives, hard) {
  const bars = Array.from({ length: Math.ceil(hard / 10) }, (_, i) => ({ label: `${i * 10 + 1} to ${(i + 1) * 10} rolls`, short: `${i * 10 + 1}–${(i + 1) * 10}`, n: 0 }));
  for (const f of fives) if (!f.off) bars[Math.min(bars.length - 1, Math.ceil(f.pity / 10) - 1)].n++;
  return bars;
}

/** A round number at or above `n` that splits into two whole halves. */
function ceiling(n) {
  for (let unit = 1; ; unit *= 10) for (const k of [2, 4, 6, 10]) if (k * unit >= n) return k * unit;
}

/**
 * `bars`: [{ label, short, n, tip }]. `tip` is the text shown for a column.
 * The table under the chart holds the same numbers. `head` names its columns.
 */
export function columns(id, title, bars, head, esc) {
  const top = ceiling(Math.max(1, ...bars.map((b) => b.n)));
  const best = bars.reduce((a, b) => (b.n > a.n ? b : a), bars[0]);
  return `<figure class="gp-chart" id="${id}">
    <figcaption>${esc(title)}</figcaption>
    <div class="gp-plot" tabindex="0" role="img" aria-label="${esc(`${title}. Highest: ${best.tip}. Use the arrow keys to read each column.`)}">
      ${[top, top / 2, 0].map((v, i) => `<span class="gp-line" style="top:${i * 50}%"><i>${v.toLocaleString("en-US")}</i></span>`).join("")}
      <div class="gp-cols">${bars.map((b) => `<span class="gp-c" data-tip="${esc(b.tip)}"><i style="height:${(b.n / top * 100).toFixed(2)}%"></i></span>`).join("")}</div>
      <output class="gp-tip" hidden></output></div>
    <div class="gp-x" aria-hidden="true">${bars.map((b) => `<span>${b.short ? `<i>${esc(b.short)}</i>` : ""}</span>`).join("")}</div>
    <details class="gp-data"><summary>Show as a table</summary><div><table class="gp-table"><thead><tr>${head.map((h) => `<th scope="col">${esc(h)}</th>`).join("")}</tr></thead>
      <tbody>${bars.filter((b) => b.cells).map((b) => `<tr>${b.cells.map((c, i) => (i ? `<td>${esc(c)}</td>` : `<th scope="row">${esc(c)}</th>`)).join("")}</tr>`).join("")}</tbody></table></div></details></figure>`;
}

/** Shows a column's numbers on hover, touch and with the arrow keys. */
export function watch(root) {
  const show = (plot, i) => {
    const all = [...plot.querySelectorAll(".gp-c")], tip = plot.querySelector(".gp-tip"), bar = all[i];
    all.forEach((c) => c.classList.toggle("on", c === bar));
    tip.hidden = !bar;
    if (!bar) { delete plot.dataset.at; return; }
    plot.dataset.at = i;
    tip.textContent = bar.dataset.tip;
    const x = bar.offsetLeft + bar.offsetWidth / 2, half = tip.offsetWidth / 2;
    tip.style.left = `${Math.max(half, Math.min(plot.clientWidth - half, x))}px`;
  };
  const plotOf = (e) => e.target.closest?.(".gp-plot");
  const point = (e) => {
    const plot = plotOf(e);
    if (!plot) return;
    const cols = plot.querySelector(".gp-cols"), box = cols.getBoundingClientRect(), n = cols.children.length;
    show(plot, Math.max(0, Math.min(n - 1, Math.floor((e.clientX - box.left) / box.width * n))));
  };
  root.addEventListener("pointermove", point);
  root.addEventListener("pointerdown", point);
  root.addEventListener("pointerout", (e) => { const plot = plotOf(e); if (plot && !plot.contains(e.relatedTarget) && document.activeElement !== plot) show(plot, -1); });
  root.addEventListener("focusout", (e) => { const plot = plotOf(e); if (plot) show(plot, -1); });
  root.addEventListener("keydown", (e) => {
    const plot = plotOf(e), last = plot && plot.querySelectorAll(".gp-c").length - 1, at = plot && Number(plot.dataset.at ?? (e.key === "ArrowLeft" ? last + 1 : -1));
    const next = plot && { ArrowRight: Math.min(last, at + 1), ArrowLeft: Math.max(0, at - 1), Home: 0, End: last, Escape: -1 }[e.key];
    if (next === undefined || next === null) return;
    e.preventDefault(); show(plot, next);
  });
}
