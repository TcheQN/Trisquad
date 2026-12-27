// Genshin's part of ../../battle-pass.js, which documents the shapes.
import { NOTHING } from "../../battle-pass.js";
import { CHARACTERS } from "./people.js";
import { WEAPONS } from "./gear-names.js";
import { dealer, fight, matesOf } from "./copy-gains.js";
import { forged } from "./weapons.js";
import * as formulas from "./formulas.js";

const at = (key, refinement) => ({ weapon: { key, level: 90, ascension: 6, refinement } });

async function measure({ id, weapons, bag, roster, pause }) {
  const c = CHARACTERS.find((x) => x.id === id), fits = Object.entries(WEAPONS).filter(([, w]) => w.type === c.weapon).map(([number, w]) => ({ id: number, ...w }));
  if (!fits.some((w) => weapons.includes(w.id))) return null;
  await formulas.load();
  await pause();
  const usual = matesOf(id), star = c.role !== "dps" && !usual.length && dealer(roster, id), { bench, mates } = fight(c, star ? [star] : usual, roster);
  if (!bench) return { reason: "Not covered by the formulas." };
  const score = (change) => { const s = bench.score(change); return { own: s.own, main: mates.length ? s.squad : s.own }; };
  const worn = roster[id]?.gear?.weapon, on = worn && WEAPONS[worn.id], rank = Number(worn?.rank) || 1;
  let now = score(on ? at(on.key, rank) : { weapon: bench.input.weapon }), equipped = on ? { name: on.name, rank } : null;
  for (const w of fits) if (bag[w.id]) { const s = score(at(w.key, Number(bag[w.id]))); if (s.main > now.main) { now = s; equipped = { name: w.name, rank: Number(bag[w.id]) }; } }
  if (!(now.main > 0)) return { reason: "No damage to compare." };
  const rows = [];
  for (const w of fits.filter((x) => weapons.includes(x.id))) {
    const have = Math.max(String(worn?.id) === w.id ? rank : 0, Number(bag[w.id]) || 0);
    if (have >= 5) continue;
    const s = score(at(w.key, have + 1));
    rows.push({ id: w.id, name: w.name, rank: have + 1, gain: s.main / now.main - 1, ...(mates.length && now.own > 0 ? { own: s.own / now.own - 1 } : {}) });
  }
  if (!rows.length) return null;
  await pause();
  let free = null;
  if (rows.some((r) => r.gain >= NOTHING)) for (const w of fits) {
    if (String(worn?.id) === w.id || !(w.rarity === 3 || forged(w))) continue;
    const r = w.rarity === 3 ? 5 : 1, gain = score(at(w.key, r)).main / now.main - 1;
    if (!free || gain > free.gain) free = { name: w.name, rank: r, gain };
  }
  return { equipped, rough: bench.assumed, squad: mates.length > 0, rows, free };
}

export const BATTLE_PASS = {
  name: "Gnostic Hymn", plural: "weapons", level: 30, checked: "2026-12-27",
  sources: [["Gamertag Mythras", "https://gamertagmythras.com/blog/genshin-impact/genshin-battle-pass-weapons-guide"]],
  // Three for each weapon type: from version 1.0, 4.0 and 7.0.
  weapons: ["11409", "11424", "11435", "12409", "12424", "12435", "13405", "13424", "13435", "14405", "14424", "14435", "15409", "15424", "15435"],
  free: "weapons you can forge at R1, and 3-star ones at R5",
  rankName: (n) => `R${n}`,
  basis: "Characters are measured by the damage of a usual squad with them, in one simplified rotation. Those without a usual squad are measured with your best damage dealer, or alone.",
  assumes: ["Every weapon counts at level 90, yours too, with situational effects active and full stacks.", "Teammates you don't have count at C0 with a weak weapon.", "Energy, healing and shields don't show in the numbers, so weapons that mostly give those look weaker than they are."],
  measure,
};
