// Squads the guides suggest for each stage, best first. Written by hand, read 2026-12-27:
//   https://genshin-build.com/events/spiral-abyss
//   https://www.icy-veins.com/genshin-impact/stygian-onslaught-best-characters
// Nobody publishes how many players use each one, so there is no share.
import { currentModes } from "./cycles.js";

const CHECKED = "2026-12-27";
const SOURCES = {
  "spiral-abyss": { name: "Genshin-Build", url: "https://genshin-build.com/events/spiral-abyss" },
  "stygian-onslaught": { name: "Icy Veins", url: "https://www.icy-veins.com/genshin-impact/stygian-onslaught-best-characters" },
};
const SQUADS = {
  "spiral-abyss": { "December 2026": {
    "first-half": ["anastasya mitya odette danica", "anastasya vesna odette vodyanitsa"],
    "second-half": ["vesna qiqi traveler-cryo sucrose", "varka durin venti bennett", "wanderer durin nicole faruzan", "xiao durin xianyun faruzan"],
  } },
  "stygian-onslaught": { "Version 7.3": {
    "boss-1": ["sandrone odette danica anastasya", "mitya anastasya odette valeriy", "wriothesley odette anastasya danica", "cyno mitya odette anastasya", "vesna vodyanitsa anastasya odette", "varka prune anastasya odette", "skirk vodyanitsa escoffier citlali"],
    "boss-2": ["anastasya odette danica alyosha", "mitya valeriy anastasya odette", "sandrone odette danica alyosha", "vesna vodyanitsa anastasya odette", "mavuika bennett citlali xilonen", "cyno mitya odette anastasya", "varesa iansan durin chevreuse"],
    "boss-3": ["varka durin nicole prune", "flins ineffa columbina sucrose", "mitya valeriy odette sucrose", "venti durin nicole faruzan", "arlecchino nicole citlali sucrose", "chasca durin nicole citlali", "mavuika nicole citlali sucrose"],
  } },
};
/** Same shape as ../hsr/squads.js, with `source`. A squad is [ids, null, null], because no share or result is known. */
export async function fetchSquads(modeId) {
  const source = SOURCES[modeId], [cycle, stages] = Object.entries(SQUADS[modeId] || {}).at(-1) || [];
  if (!source) throw new Error("There are no listed squads for this mode. It asks for many characters rather than one squad.");
  const start = currentModes(CHECKED).find((m) => m.id === modeId).window.start;
  return { checked: Date.now(), cycle, start, collected: CHECKED, source, stages: Object.fromEntries(Object.entries(stages).map(([id, list]) => [id, list.map((t) => [t.split(" "), null, null])])) };
}
/** The first listed squad with this character in it, as ids. Used for their usual teammates. */
export const listed = (id) => Object.values(SQUADS).flatMap((cycles) => Object.values(cycles).at(-1)).flatMap((stages) => Object.values(stages).flat()).map((t) => t.split(" ")).find((t) => t.includes(id));
