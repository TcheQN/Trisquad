// What the HoYoLAB import has brought in, and what is missing, for the HoYoLAB tab in Settings.
import { BOOKMARK, GENSHIN_PAGES, PAGES, ZENLESS_PAGES, pageUrl } from "./hoyolab-pages.js";

const names = (list) => (list.length > 5 ? `${list.slice(0, 4).join(", ")} and ${list.length - 4} more` : list.join(", ").replace(/, ([^,]*)$/, " and $1"));

/**
 * One row for each thing HoYoLAB can give: { id, name, tone, text, at, link?, linkText? }.
 * `tone` is "ok", "part" (something to get) or "none" (not imported).
 * `people`: [{ name, gear }] from the Star Rail roster. `modes`: [{ id, result }] with
 * the live cycle's result, if any. `last`: the date of the last import. `saved`: { avatars, bookmark, modes }.
 */
export function hoyolabStatus({ people, modes, last, saved = {} }) {
  // Only HoYoLAB gives a character's final stats, so they mark who came from there.
  const here = people.filter((p) => p.gear?.sheet), other = people.filter((p) => !p.gear?.sheet), n = here.length;
  const at = n ? saved.avatars || last || null : null, page = PAGES[0], link = pageUrl(page), all = (k) => (k === n ? `All ${n}` : `${k} of ${n}`);
  const rows = [], row = (id, name, tone, text, more = {}) => rows.push({ id, name, tone, text, at, ...more });
  const never = { link, linkText: "Open your characters" };
  if (!n) for (const [id, name] of [["characters", "Characters, levels and eidolons"], ["skills", "Skill levels"], ["cones", "Light cones"], ["relics", "Relics"]]) row(id, name, "none", "Not imported yet.", id === "characters" ? never : {});
  else {
    row("characters", "Characters, levels and eidolons", other.length ? "part" : "ok", `${n} character${n === 1 ? "" : "s"}, with final stats.${other.length ? ` ${names(other.map((p) => p.name))} came from somewhere else, so there are no final stats for them. Import again if they're new.` : ""}`, other.length ? never : {});
    const skilled = here.filter((p) => p.gear.traces).length;
    row("skills", "Skill levels", skilled === n ? "ok" : skilled ? "part" : "none", skilled === n ? `${all(n)} characters.` : `${skilled ? all(skilled) : "None"} so far. Older bookmarks didn't read these. Replace the bookmark below, then import again.`, skilled === n ? {} : never);
    const bare = here.filter((p) => !p.gear.cone);
    row("cones", "Light cones", "ok", bare.length ? `${all(n - bare.length)} characters. ${names(bare.map((p) => p.name))} had none on.` : `${all(n)} characters.`);
    const short = here.filter((p) => (p.gear.relics?.length || 0) < 6);
    row("relics", "Relics", "ok", short.length ? `${all(n - short.length)} characters wear a full set of six. ${names(short.map((p) => p.name))} had empty slots.` : `${all(n)} characters, six each.`);
  }
  for (const m of modes) {
    const p = PAGES.find((x) => x.mode === m.id), r = m.result, got = r?.max > 0;
    if (!p) continue;
    rows.push({ id: m.id, name: p.name, at: got ? r.at || last : null, tone: got ? "ok" : "none",
      text: got ? `${r.stars} of ${r.max} stars${r.extra ? `, plus ${r.extra} extra` : ""}${r.teams ? ", with the squads you used" : r.stars ? "" : ". HoYoLAB had no result for this cycle yet"}.`
        : "Not imported for the current cycle.", ...(got && r.stars >= r.max ? {} : { link: pageUrl(p), linkText: got ? "Open to update" : `Open ${p.name}` }) });
  }
  return rows;
}

/** The same rows for Genshin. Its characters come with weapons, and with artifacts once the bookmark has read them one by one. */
export function genshinStatus({ people, modes, last, saved = {} }) {
  const at = saved.avatars || null, n = at ? people.length : 0, link = pageUrl(GENSHIN_PAGES[0]), linkText = "Open your characters", full = people.filter((p) => p.gear?.relics).length;
  const rows = [
    { id: "characters", name: "Characters, Constellations and weapons", tone: n ? "ok" : "none", text: n ? `${n} character${n === 1 ? "" : "s"}.` : "Not imported yet.", at, ...(n ? {} : { link, linkText }) },
    { id: "artifacts", name: "Artifacts and talents", tone: full && full === people.length ? "ok" : full ? "part" : "none", text: full ? `${full === people.length ? `All ${full}` : `${full} of ${people.length}`} characters.${full === people.length ? "" : " Press Read characters' artifacts in the bookmark's box to get more."}` : "Not imported yet. Press Read characters' artifacts in the bookmark's box.", at: full ? at : null, ...(n && full < n ? { link, linkText } : {}) },
  ];
  for (const m of modes) {
    const p = GENSHIN_PAGES.find((x) => x.mode === m.id), r = m.result, got = r?.max > 0;
    const did = !got ? "" : m.id === "imaginarium-theater" ? `Act ${r.stars} of ${r.max}${r.extra ? `, plus ${r.extra} Arcana Challenge${r.extra === 1 ? "" : "s"}` : ""}` : m.id === "stygian-onslaught" ? (r.stars ? `Difficulty ${r.stars} of ${r.max}, solo` : "No solo clear yet") : `${r.stars} of ${r.max} stars`;
    const paid = got && (Number.isFinite(r.earned) ? `${r.earned} of ${r.of} primogems earned` : "The stars don't show how many primogems that paid");
    rows.push({ id: m.id, name: p.name, at: got ? r.at || last : null, tone: got ? "ok" : "none", text: got ? `${did}. ${paid}.` : "Not imported for the current cycle.", ...(got && r.earned >= r.of ? {} : { link: pageUrl(p), linkText: got ? "Open to update" : `Open ${p.name}` }) });
  }
  return rows;
}

/** The same rows for Zenless. */
export function zenlessStatus({ people, modes = [], last, saved = {} }) {
  const at = saved.avatars || null, n = at ? people.length : 0, link = pageUrl(ZENLESS_PAGES[0]), geared = at ? people.filter((p) => p.gear).length : 0, all = n > 0 && geared === n;
  const results = modes.map((m) => {
    const p = ZENLESS_PAGES.find((x) => x.mode === m.id), r = m.result, got = r?.max > 0, points = got && r.score ? `${r.score.toLocaleString("en-US")} points` : "";
    const did = !got ? "" : m.id === "shiyu-defense" ? (r.rating ? `Fifth Frontier: ${r.rating}, ${points}` : "Fifth Frontier not cleared yet") : `${r.stars} of ${r.max} stars${r.extra ? `, plus ${r.extra} in Adversity` : ""}${points && `, ${points}`}`;
    const paid = got && (Number.isFinite(r.earned) ? `${r.earned} of ${r.of} Polychrome earned` : "HoYoLAB doesn't show how much Polychrome that paid");
    return { id: m.id, name: p.name, at: got ? r.at || last : null, tone: got ? "ok" : "none", text: got ? `${did}. ${paid}.` : "Not imported for the current cycle.", ...(got && r.done ? {} : { link: pageUrl(p), linkText: got ? "Open to update" : `Open ${p.name}` }) };
  });
  return [
    { id: "characters", name: "Agents, levels and Mindscapes", tone: n ? "ok" : "none", text: n ? `${n} agent${n === 1 ? "" : "s"}.` : "Not imported yet.", at, ...(n ? {} : { link, linkText: "Open your agents" }) },
    { id: "gear", name: "W-Engines, Drive Discs and skills", tone: all ? "ok" : geared ? "part" : "none", text: geared ? `${all ? `All ${n}` : `${geared} of ${n}`} agents.${all ? "" : " Press Read agents' gear in the bookmark's box to get the rest."}` : "Not imported yet. Press Read agents' gear in the bookmark's box.", at: geared ? at : null, ...(all || !n ? {} : { link, linkText: "Open your agents" }) },
    ...results,
    { id: "events", name: "Events", tone: saved.events ? "ok" : "none", text: saved.events ? `${saved.events.list.length} with Polychrome, ${saved.events.list.filter((e) => e.got >= e.total).length} of them fully collected. The gacha planner counts what's left.` : "Not imported yet. They're the last page in the bookmark's box.", at: saved.events?.at || null },
  ];
}

/** Whether the last import may have come from a bookmark that should be replaced. Older versions didn't note which one it was. 0 means none was used. */
export const oldBookmark = (last, saved) => !!last && saved?.bookmark !== 0 && (saved?.bookmark || 1) < BOOKMARK;
