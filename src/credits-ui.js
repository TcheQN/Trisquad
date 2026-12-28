// The "Tools used" page. The lists are in credits.js.
import { GUIDES, INCLUDED, SERVICES } from "./credits.js";

export function createPage({ root, esc }) {
  const link = (text, url) => `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(text)}</a>`;
  const tool = (t) => `<li><b>${link(t.name, t.url)}</b>${t.by ? ` by ${esc(t.by)}` : ""}${t.licence ? ` <small>${esc(t.licence)} licence</small>` : ""}<br>${esc(t.use)}${(t.more || []).map(([text, url]) => ` ${link(`See ${text}`, url)}.`).join("")}</li>`;
  const part = (title, text, items) => `<article><div><h3>${esc(title)}</h3><p class="hint">${esc(text)}</p></div><ul>${items.join("")}</ul></article>`;
  return { render() {
    root.innerHTML = `<section class="panel changes credits" aria-labelledby="h-credits"><h2 id="h-credits">Tools used</h2>
      <p>Trisquad stands on the work of these projects and websites. Thank you to everyone who makes them. None of them made or endorses Trisquad.</p>
      ${part("Built into Trisquad", "Open source code and lists that are part of the planner.", INCLUDED.map(tool))}
      ${part("Data, pictures and imports", "Where the planner gets what it shows.", SERVICES.map(tool))}
      ${Object.entries(GUIDES).map(([game, sites]) => part(`${game} guides`, "Pages read for dates, bosses, squads, bonuses and income.", sites.map(([name, pages]) => `<li><b>${esc(name)}</b>: ${pages.map(([topic, url]) => link(topic, url)).join(", ")}</li>`))).join("")}
      <article><h3>The games</h3><p>Honkai: Star Rail, Genshin Impact and Zenless Zone Zero, with their names, texts and art, belong to HoYoverse. Trisquad is a fan project and isn't affiliated with HoYoverse.</p></article></section>`;
  } };
}
