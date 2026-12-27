// Agent import from Enka.Network's public showcase. Enka sends no CORS headers, so
// the planner's own server forwards the request at /api/zzz/uid/<uid>.
import { gearFromEnka } from "./gear.js";
import { CHARACTERS } from "./people.js";

async function read(url) {
  const res = await fetch(url);
  if (res.status === 400) throw new Error("That UID format is not valid.");
  if (res.status === 404) throw new Error((res.headers.get("content-type") || "").includes("json") ? "No player found for that UID." : "Import needs the planner's own server. Start it with start.bat, or with server.py.");
  if (res.status === 424) throw new Error("The game servers are in maintenance. Try again later.");
  if (res.status === 429) throw new Error("Rate limited. Wait a minute and try again.");
  if (!res.ok) throw new Error(`The import service returned status ${res.status}.`);
  return res.json();
}

/** Every agent of a showcase answer: { player, found, unmapped, missing }, see addRoster in app.js. */
export function readShowcase(data) {
  const info = data?.PlayerInfo;
  // A server from before agents could be imported asks Enka for the name alone.
  if (info && !info.ShowcaseDetail) throw new Error("The planner's server sent no agents. If it runs on your computer, close it and start it again.");
  const found = [], unmapped = [];
  for (const a of info?.ShowcaseDetail?.AvatarList || []) {
    const character = CHARACTERS.find((c) => c.avatar === Number(a.Id));
    if (!character) { unmapped.push(a.Id); continue; }
    found.push({ character, level: Number(a.Level) || 1, eidolon: Number(a.TalentLevel) || 0, stats: {}, gear: gearFromEnka(a), avatar: character.avatar });
  }
  const n = unmapped.length;
  return { player: info?.SocialDetail?.ProfileDetail?.Nickname || "", found, unmapped,
    missing: n ? `The planner doesn't know ${n === 1 ? "the agent with number" : "the agents with numbers"} ${unmapped.join(", ")} yet, probably because ${n === 1 ? "it's" : "they're"} newer than this version.` : "" };
}

export async function importRoster(uid) {
  const id = String(uid).trim();
  if (!/^\d{9,10}$/.test(id)) throw new Error("A UID is 9 or 10 digits.");
  const r = readShowcase(await read(`/api/zzz/uid/${id}`));
  if (!r.found.length && !r.unmapped.length) throw new Error("This showcase has no agents. Add some to your in-game profile and make their details public, then try again in a few minutes.");
  return r;
}
