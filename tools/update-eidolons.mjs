// Writes src/games/hsr/eidolons.js: what each Eidolon gives that a damage number
// can't show, found by words in its description. Run it after a new Star Rail version:
//   node tools/update-eidolons.mjs
import { writeFile } from "node:fs/promises";

const SOURCE = "https://raw.githubusercontent.com/Mar-7th/StarRailRes/master/index_min/en/character_ranks.json";
/** One letter for each thing the damage estimate leaves out. The words are in copy-gains.js. */
const MISSED = {
  t: /advances?\b[^.]*\baction|action[^.]*\badvance|delays?\b[^.]*\baction|action[^.]*\bdelay|extra turn|increases?\b[^.]{0,60}\bSPD\b|\bSPD\b[^.]{0,30}\b(?:increases?|reduced|decreases?)|reduces?\b[^.]{0,40}\bSPD\b/i,
  e: /(?:regenerat|restor|recover|gain)\w*\b[^.]{0,60}\bEnergy\b|Energy Regeneration/i,
  p: /(?:recovers?|regenerates?|restores?|gains?|obtains?)\b[^.]{0,40}\bSkill Point/i,
  h: /(?:restor|recover|regenerat)\w*\b[^.]{0,60}\bHP\b|\bheal(?:s|ing)?\b/i,
  s: /\bshields?\b/i,
  k: /killing blow|knocked down|reviv|Crowd Control|dispel|DMG (?:taken|received) by (?:all allies|this unit|the wearer)[^.]*(?:reduce|decrease)|Effect RES/i,
};

const res = await fetch(SOURCE);
if (!res.ok) throw new Error(`${SOURCE} answered ${res.status}`);
const out = {};
for (const x of Object.values(await res.json())) {
  const text = x.desc.replace(/<[^>]+>/g, "");
  (out[x.id.slice(0, -2)] ||= [])[x.rank - 1] = /\bLv\. ?\+\d/.test(text) ? "" : Object.keys(MISSED).filter((k) => MISSED[k].test(text)).join("");
}
const lines = Object.entries(out).filter(([, list]) => list.length === 6).map(([id, list]) => `  ${id}: "${list.join(" ")}",`);
await writeFile(new URL("../src/games/hsr/eidolons.js", import.meta.url), `// Written by tools/update-eidolons.mjs from StarRailRes. Don't edit by hand.
// By the character's number, for E1 to E6 in order: letters for what the damage
// estimate leaves out. MISSED in copy-gains.js has their meaning.
export const EIDOLONS = {
${lines.join("\n")}
};
`);
console.log(`${lines.length} characters`);
