// Every light cone a character could wear, against the one they have on.
// src/weapons-ui.js shows the result and documents its shape. No page code here.
import * as formulas from "./formulas.js";

/**
 * Where a light cone comes from, by its number. Herta's Store sells all of
 * 24xxx, and 22xxx were event rewards. Other 4-star ones come from warps, the
 * battle pass or a store, so whether the player has one can't be known here.
 */
export const sourceOf = ({ id, rarity }) => (/^24/.test(id) ? "store" : rarity === 3 ? "common" : /^22/.test(id) ? "event" : rarity === 4 ? "four" : "warp");


const SOURCE = { store: "Herta's Store", common: "3-star, a common reward", event: "Was a free event reward", four: "4-star", warp: "5-star, from warps" };
const GROUP = { store: "free", common: "free", event: "check", four: "check", warp: "pull" };
const list = (names) => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`);

/** See src/weapons-ui.js for `fight`, `owned` and the result. */
export async function compare({ fight, owned = new Map(), pause = async () => {} }) {
  const { member, others, target, targetName, team, bonuses } = fight;
  if (!member.gear?.relics?.length) return { reason: `${member.name} has no relics saved, so there is nothing to work out damage from. Import your characters first.` };
  await formulas.load();
  await pause();
  const bench = formulas.upgradeBench(member, others, target, team, bonuses);
  if (!bench) return { reason: "The damage formulas don't cover this character yet." };
  if (!bench.own && !bench.through.length) return { reason: `${member.name} helps others more than they deal damage. Put them in the squad with a damage dealer who has relics saved, and this shows what each light cone adds to that damage.` };

  const me = bench.input, all = formulas.cones(), info = all.find((c) => c.id === me.cone), worn = member.gear.cone;
  const wearing = { cone: me.cone, rank: me.rank, coneLevel: 80 }, base = bench.score(wearing), had = bench.stats(wearing);
  if (!(base > 0)) return { reason: `${member.name} does no damage in this fight, so light cones can't be compared.` };
  const change = (cone, rank, idle = false) => bench.score({ cone, rank, coneLevel: 80, idle }) / base - 1;
  const rows = [];
  let runs = 0;
  for (const c of all) {
    if (c.path !== bench.path) continue;
    const have = owned.get(c.id), source = sourceOf(c);
    if (c.id === me.cone && !(have?.rank > me.rank)) continue;
    const rank = have?.rank || 1, row = { id: c.id, name: c.name, rarity: c.rarity, rank, group: have ? "owned" : GROUP[source], source: SOURCE[source], change: change(c.id, rank), idle: change(c.id, rank, true) };
    if (have?.level) row.level = have.level;
    if (have?.owner) row.owner = have.owner;
    if (rank < 5 && source !== "warp") row.top = { rank: 5, change: change(c.id, 5) };
    const now = bench.stats({ cone: c.id, rank, coneLevel: 80 }), speed = now.speed - had.speed, energy = now.energy - had.energy;
    row.notes = [Math.abs(speed) > 0.05 && `SPD ${speed > 0 ? "+" : "−"}${Math.abs(speed).toFixed(1)}`, Math.abs(energy) > 0.0005 && `Energy Regen ${energy > 0 ? "+" : "−"}${(Math.abs(energy) * 100).toFixed(1)}%`].filter(Boolean);
    rows.push(row);
    if (++runs % 4 === 0) await pause();
  }
  const mates = others.filter((m) => !bench.through.includes(m)).map((m) => m.name);
  return {
    equipped: info ? { id: info.id, name: worn.name || info.name, rarity: info.rarity, rank: me.rank, level: worn.level || 80, next: me.rank < 5 ? { rank: me.rank + 1, change: change(me.cone, me.rank + 1) } : null } : null,
    basis: `${bench.own ? `${member.name}'s damage` : `The damage of ${list(bench.through.map((m) => m.name))}, because ${member.name} mainly helps others,`} in one rotation against ${targetName}${mates.length ? `, with ${list(mates)}` : others.length ? "" : ", without teammates"}.`,
    assumes: [
      "Every light cone counts at level 80, yours too, with the relics worn now.",
      "Situational effects, such as stacks, count as active, the way Fribbels' optimizer sets them. “Effects off” shows the change without them.",
      "The rotation stays the same. More turns or Ultimates from SPD and Energy Regen aren't in the numbers, and neither are healing and shields.",
    ],
    rows: rows.sort((a, b) => b.change - a.change),
  };
}
