// Star Rail's part of ../../battle-pass.js, which documents the shapes.
import { NOTHING } from "../../battle-pass.js";
import { CHARACTERS } from "./people.js";
import { benchOf } from "./copy-gains.js";
import * as formulas from "./formulas.js";
import { sourceOf } from "./weapons.js";

/** The best of `list` by `score`, or null. */
const top = (list, score) => list.reduce((best, x) => { const s = score(x); return !best || s > best.score ? { ...x, score: s } : best; }, null);

async function measure({ id, weapons, bag, roster, pause }) {
  const c = CHARACTERS.find((x) => x.id === id), entry = roster[id];
  if (!entry?.gear?.relics?.length) return { reason: "No relics saved." };
  await formulas.load();
  const { bench, reason } = await benchOf(c, roster, pause);
  if (reason) return { reason };
  const all = formulas.cones().filter((x) => x.path === bench.path), at = (x) => bench.score({ cone: x.id, rank: x.rank, coneLevel: 80 });
  const worn = entry.gear.cone, on = worn && all.find((x) => x.id === String(worn.id)), equipped = worn ? { name: worn.name || on?.name, rank: Number(worn.rank) || 1 } : null;
  // A light cone of another path gives its stats but no effect.
  const wearing = bench.score({ cone: bench.input.cone, rank: bench.input.rank, coneLevel: 80 });
  const spare = top(all.filter((x) => bag[x.id]).map((x) => ({ ...x, rank: bag[x.id] })), at);
  const now = Math.max(wearing, spare?.score || 0);
  if (!(now > 0)) return { reason: "No damage to compare." };
  const rows = [];
  for (const x of all.filter((y) => weapons.includes(y.id))) {
    const have = Math.max(on?.id === x.id ? equipped.rank : 0, Number(bag[x.id]) || 0);
    if (have < 5) rows.push({ id: x.id, name: x.name, rank: have + 1, gain: at({ ...x, rank: have + 1 }) / now - 1 });
  }
  if (!rows.length) return null;
  const free = rows.some((r) => r.gain >= NOTHING) && top(all.filter((x) => ["store", "common"].includes(sourceOf(x)) && x.id !== on?.id).map((x) => ({ ...x, rank: x.rarity === 3 ? 5 : 1 })), at);
  await pause();
  return { equipped: spare && spare.score > wearing ? { name: spare.name, rank: spare.rank } : equipped, rough: false, squad: !bench.own, rows, free: free ? { name: free.name, rank: free.rank, gain: free.score / now - 1 } : null };
}

export const BATTLE_PASS = {
  name: "Nameless Glory", plural: "light cones", level: 30, checked: "2026-12-27",
  sources: [["Icy Veins", "https://www.icy-veins.com/honkai-star-rail/battle-pass"], ["HSR Zone", "https://www.hsrzone.com/light-cones/best-hsr-battle-pass-light-cones/"]],
  // Two for each path, and one for Elation.
  weapons: ["21058", "21033", "21062", "21031", "21060", "21034", "21056", "21032", "21061", "21029", "21053", "21030", "21055", "21028", "21057", "21052", "21065"],
  free: "light cones from Herta's Store at S1, and 3-star ones at S5",
  rankName: (n) => `S${n}`,
  basis: "Damage dealers are measured by their own damage, and supports by the damage of your strongest damage dealer with them. Each fight is one rotation against one enemy weak to their element.",
  assumes: ["Every light cone counts at level 80, yours too, with the relics worn now and situational effects active.", "SPD, energy, healing and shields don't show in the numbers, so light cones that mostly give those look weaker than they are."],
  measure,
};
