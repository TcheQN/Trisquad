// Roster import from Enka.Network's public character showcase. Enka sends no CORS
// headers, so the planner's own server forwards the request at /api/genshin/uid/<uid>.
import { characterOf, gearFromEnka, missing } from "./gear.js";

const ELEMENT = { Fire: "Pyro", Water: "Hydro", Wind: "Anemo", Electric: "Electro", Grass: "Dendro", Ice: "Cryo", Rock: "Geo" };

async function read(url) {
  const res = await fetch(url);
  if (res.status === 400) throw new Error("That UID format is not valid.");
  if (res.status === 404) throw new Error((res.headers.get("content-type") || "").includes("json") ? "No player found for that UID." : "Import needs the planner's own server. Start it with start.bat, or with server.py.");
  if (res.status === 424) throw new Error("The game servers are in maintenance. Try again later.");
  if (res.status === 429) throw new Error("Rate limited. Wait a minute and try again.");
  if (!res.ok) throw new Error(`The import service returned status ${res.status}.`);
  return res.json();
}

/** Every character of a showcase answer: { player, found, unmapped, missing }, see addRoster in app.js. */
export function readShowcase(data) {
  const found = [], unmapped = [];
  for (const a of data?.avatarInfoList || []) {
    const character = characterOf(a.avatarId, { element: ELEMENT[a.element], skills: Object.keys(a.skillLevelMap || {}).map(Number) });
    if (!character) { unmapped.push(a.avatarId); continue; }
    found.push({ character, level: Number(a.propMap?.["4001"]?.val) || 90, eidolon: a.talentIdList?.length || 0, stats: {}, gear: gearFromEnka(a, character), avatar: a.avatarId });
  }
  return { player: data?.playerInfo?.nickname || "", found, unmapped, missing: missing(unmapped) };
}

export async function importRoster(uid) {
  if (!/^\d{9,10}$/.test(String(uid).trim())) throw new Error("A UID is 9 or 10 digits.");
  const r = readShowcase(await read(`/api/genshin/uid/${String(uid).trim()}`));
  if (!r.found.length && !r.unmapped.length) throw new Error("This showcase has no characters. Add some in game and turn on Show Character Details, or import from HoYoLAB.");
  return r;
}
