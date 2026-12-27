// Zenless Zone Zero's battle records from HoYoLAB, copied by the bookmark in
// ../../hoyolab-capture.js. It brings every agent with level and Mindscape, and
// W-Engine, Drive Discs and skills for the agents whose own page was opened.
import { gearFromHoyolab, levelsRaised } from "./gear.js";
import { CHARACTERS } from "./people.js";

const SERVER = { prod_gf_us: "america", prod_gf_eu: "europe", prod_gf_jp: "asia", prod_gf_sg: "tw" };
const list = (d) => d?.avatar_list || d?.data?.avatar_list;

/** Whether copied data is this game's: from the bookmark, or one answer pasted by hand. Star Rail's agents have a `base_type`. */
export const isOurs = (data) => (data?.kind === "squad-planner-hoyolab" ? data.game === "zzz" : !!list(data)?.some?.((a) => a.avatar_profession));

/** `data` is parsed already. Answers like Genshin's in ../genshin/records.js. There are no endgame results. */
export function importRecords(data) {
  const raw = data.kind !== "squad-planner-hoyolab", d = raw ? { avatars: list(data), details: list(data).filter((a) => a.skills) } : data;
  const people = new Map((d.avatars || []).map((a) => [Number(a.id), a])), details = new Map((d.details || []).map((a) => [Number(a.id), a]));
  for (const [id, a] of details) people.set(id, { ...people.get(id), ...a });
  const found = [], unmapped = [], raised = levelsRaised([...details.values()]);
  for (const [id, a] of people) {
    const character = CHARACTERS.find((c) => c.avatar === id), more = details.get(id);
    if (!character) { unmapped.push(id); continue; }
    found.push({ character, level: Number(a.level) || 1, eidolon: Number(a.rank) || 0, stats: {}, avatar: id, gear: more ? gearFromHoyolab(more, raised) : null });
  }
  const n = unmapped.length;
  return { game: "zzz", server: SERVER[d.server] || null, modes: [], found, unmapped, bookmark: raw ? 0 : Number(d.bookmark) || 1,
    missing: n ? `The planner doesn't know ${n === 1 ? "the agent with number" : "the agents with numbers"} ${unmapped.join(", ")} yet, probably because ${n === 1 ? "it's" : "they're"} newer than this version.` : "" };
}
