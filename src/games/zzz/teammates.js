// Who an agent is measured with when the player hasn't put them in a squad: their
// usual teammates. Few agents are worth much alone, and what some of them bring only
// shows in the squad's damage. No page code here.
import { agentOf, ready } from "./formulas.js";
import { W_ENGINES } from "./gear-names.js";
import { CHARACTERS } from "./people.js";
import { listed } from "./squads.js";

/**
 * Main damage dealer first. For agents who aren't here, the first squad in squads.js counts.
 * Picked by hand from the teammates that https://www.zzz-build.com/best-teams names for
 * each agent, read 2026-12-27, without the ones the formulas don't have yet. Remielle's
 * are who Prydwen's guide measures them with.
 */
const USUAL = {
  "anby": "grace anby rina", "anton": "anton koleda rina", "astra-yao": "cissia seed astra-yao", "banyue": "banyue dialyn lucia",
  "ben": "orphie-magus dialyn ben", "billy": "billy anby nicole", "caesar": "ye-shunguang caesar zhao", "cissia": "cissia seed astra-yao",
  "claret": "claret norma rina", "corin": "corin dialyn sunna", "ellen": "ellen dialyn astra-yao", "evelyn": "evelyn norma astra-yao",
  "grace": "grace velina yuzuha", "harumasa": "harumasa dialyn sunna", "hugo": "hugo lighter norma", "koleda": "anton koleda rina",
  "lighter": "evelyn lighter astra-yao", "lucy": "ye-shunguang lucy zhao", "lycaon": "yidhari lycaon lucia", "manato": "manato dialyn lucia",
  "nicole": "zhu-yuan dialyn nicole", "norma": "claret norma rina", "orphie-magus": "orphie-magus soldier-0-anby trigger", "pan-yinhu": "yixuan pan-yinhu lucia",
  "piper": "piper velina yuzuha", "pulchra": "starlight-billy pulchra lucia", "pyrois": "pyrois dialyn sunna", "qingyi": "cissia qingyi astra-yao",
  "remielle": "promeia remielle velina", "rina": "claret norma rina", "roxy": "claret roxy rina", "seed": "seed cissia astra-yao",
  "seth": "jane burnice seth", "soldier-0-anby": "soldier-0-anby orphie-magus trigger", "soldier-11": "soldier-11 norma astra-yao", "soukaku": "miyabi soukaku yuzuha",
  "trigger": "soldier-0-anby orphie-magus trigger", "vivian": "promeia remielle vivian", "yanagi": "yanagi remielle velina", "yidhari": "yidhari lycaon lucia",
  "zhu-yuan": "zhu-yuan dialyn nicole",
};
/** An agent's usual squad, themselves included, as ids. */
export const usual = (id) => USUAL[id]?.split(" ") || listed(id) || [id];

/** Own W-Engines whose picture doesn't have the agent's number. */
const OWN = { pyrois: "14155" };
const ownEngine = (c) => OWN[c.id] || Object.keys(W_ENGINES).find((id) => W_ENGINES[id].pic === `Weapon_S_${c.avatar}`);
/** A squad member as saved. Without saved gear they hold their own W-Engine at phase 1, if there is one. */
export function dressed(m) {
  const id = !m.gear && ownEngine(m);
  return id ? { ...m, gear: { weapon: { id: Number(id), name: W_ENGINES[id].name, rank: 1, level: 60 }, relics: [] } } : m;
}
/** What to tell the player about teammates without saved gear. */
export const DRESSED = "Teammates you haven't imported count at level 60 and M0, with plain Drive Discs and their own W-Engine at P1 if they have one.";

/**
 * The usual squad around an agent, for a fight without a picked one: { member, others }.
 * `memberOf(id, slot)` gives someone as saved. Once formulas.load() is done it leaves
 * out the ones the formulas don't have.
 */
export function teammates(id, memberOf) {
  const ids = usual(id), all = ids.map((x, slot) => (x === id ? memberOf(x, slot) : dressed(memberOf(x, slot))));
  return { member: all[ids.indexOf(id)], others: all.filter((m) => m.id !== id && (!ready() || agentOf(m.avatar))) };
}
