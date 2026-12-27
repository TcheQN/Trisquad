// Writes the community data's endgame cycles into src/games/hsr/cycles-shipped.js, so
// a published copy has them without a "Check for new data" button.
//   node tools/update-cycles.mjs            (Node 22 or newer; behind a proxy, add NODE_USE_ENV_PROXY=1)
// It includes cycles that start in the next six weeks. The planner shows each one
// only once it has started. Run the tests afterwards.
import { readFileSync, writeFileSync } from "node:fs";
import { serverClock } from "../src/endgame.js";
import { fetchCycles } from "../src/games/hsr/feed.js";

const DAYS = 42, target = new URL("../src/games/hsr/cycles-shipped.js", import.meta.url);
const now = Date.now(), all = new Map();
const { cycles, pending, names } = await fetchCycles(serverClock("america", now), { onProgress: console.log, ahead: DAYS });
for (const c of cycles) all.set(`${c.id}:${c.cycle}:${c.window.start}`, c);
const old = readFileSync(target, "utf8");
writeFileSync(target, `// Written by tools/update-cycles.mjs from public community data. Don't edit by hand:
// stage buffs and special conditions go in data.js, which is merged with this.
export const CHECKED = ${now};
export const SHIPPED = ${JSON.stringify([...all.values()], null, 1)};
`);
for (const c of all.values()) console.log(`${c.name}: ${c.cycle}, ${c.window.start} to ${c.window.end}${old.includes(JSON.stringify(c.cycle)) ? "" : "  (new)"}`);
if (pending) console.log(`\nNewest Anomaly Arbitration in the files: ${pending.cycle}. The files give it no dates, so add it to data.js by hand once it is live:\n${pending.stages.map((s) => `  ${s.name}: ${s.enemies.map((e) => `${e.name} (${e.weaknesses.join(", ")})`).join("; ")}`).join("\n")}`);
if (Object.keys(names).length) console.log(`\n${Object.keys(names).length} names were looked up. Add them to names.js so players don't download the text file:\n${JSON.stringify(names, null, 1)}`);
