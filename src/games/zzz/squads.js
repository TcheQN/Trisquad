// Squads that suit each stage, best first, with the main damage dealer's name first.
// Picked by hand from the ones listed at the address below, read 2026-12-27. How
// many players use each one isn't copied, so there is no share.
import { currentModes } from "./cycles.js";

const CHECKED = "2026-12-27", SOURCE = { name: "ZZZ Build", url: "https://www.zzz-build.com/best-teams" };
/** By mode and the cycle's first day, oldest first. Add a cycle once it is live and players' squads are listed. */
const SQUADS = {
  "shiyu-defense": { "2026-12-25": {
    "room-1": ["sunbringer trigger robin", "sunbringer norma robin", "sunbringer roxy robin", "claret sunbringer robin", "claret norma rina", "claret roxy rina"],
    "room-2": ["phoenix remielle velina", "velina remielle burnice", "aria nangong-yu sunna", "jane remielle velina", "ye-shunguang sunna zhao", "yixuan dialyn lucia", "yixuan ju-fufu lucia"],
    "room-3": ["ye-shunguang dialyn sunna", "ye-shunguang sunna zhao", "promeia remielle velina", "miyabi nangong-yu yuzuha", "severian dialyn sunna", "severian dialyn astra-yao", "promeia vivian yuzuha"],
  } },
  "deadly-assault": { "2026-12-18": {
    "trial-1": ["sunbringer trigger robin", "sunbringer norma robin", "sunbringer ju-fufu robin", "claret sunbringer robin", "claret norma robin"],
    "trial-2": ["ye-shunguang dialyn sunna", "ye-shunguang sunna zhao", "starlight-billy dialyn lucia", "severian dialyn sunna", "nekomata dialyn sunna", "yixuan dialyn lucia", "sigrid dialyn sunna"],
    "trial-3": ["phoenix remielle velina", "aria remielle velina", "velina remielle burnice", "jane remielle velina", "alice remielle velina", "miyabi nangong-yu yuzuha", "velina burnice yuzuha"],
    adversity: [],
  } },
};
/** The squads written down for one cycle, by its first day. */
export const listedFor = (modeId, start) => SQUADS[modeId]?.[start];
/** Same shape as ../hsr/squads.js, with `source`. A squad is [ids, null, null], because no share or result is known. */
export async function fetchSquads(modeId) {
  const [start, stages] = Object.entries(SQUADS[modeId]).at(-1), { cycle } = currentModes(start).find((m) => m.id === modeId);
  return { checked: Date.now(), cycle, start, collected: CHECKED, source: SOURCE, stages: Object.fromEntries(Object.entries(stages).map(([id, list]) => [id, list.map((t) => [t.split(" "), null, null])])) };
}
/** The first listed squad with this agent in it, as ids. Used for their usual teammates. */
export const listed = (id) => Object.values(SQUADS).flatMap((cycles) => Object.values(Object.values(cycles).at(-1)).flat()).map((t) => t.split(" ")).find((t) => t.includes(id));
