// Zenless Zone Zero's part of ../../battle-pass.js, which documents the shapes.
import { NOTHING } from "../../battle-pass.js";
import { fight } from "./copy-gains.js";
import * as formulas from "./formulas.js";
import { W_ENGINES } from "./gear-names.js";
import { CHARACTERS } from "./people.js";
import { CITY_FUND, freeOf } from "./w-engines.js";

async function measure({ id, weapons, bag, roster, pause }) {
  const c = CHARACTERS.find((x) => x.id === id), fits = Object.entries(W_ENGINES).filter(([, w]) => w.specialty === c.specialty).map(([number, w]) => ({ id: number, ...w }));
  if (!fits.some((w) => weapons.includes(w.id))) return null;
  await formulas.load();
  await pause();
  const { bench, mates } = fight(c, roster), worn = roster[id]?.gear?.weapon, rank = Number(worn?.rank) || 1;
  if (!bench || (worn && !formulas.covers(worn.id))) return { reason: "Not covered by the formulas." };
  const score = (w, phase) => { const s = bench.score(w ? formulas.holding(w, phase) : { weapon: null }); return { own: s.own, main: mates.length ? s.squad : s.own }; };
  const known = fits.filter((w) => formulas.covers(w.id));
  let now = score(worn?.id, rank), equipped = worn ? { name: W_ENGINES[worn.id].name, rank } : null;
  for (const w of known) if (bag[w.id]) { const s = score(w.id, Number(bag[w.id])); if (s.main > now.main) { now = s; equipped = { name: w.name, rank: Number(bag[w.id]) }; } }
  if (!(now.main > 0)) return { reason: "No damage to compare." };
  const rows = [];
  for (const w of known.filter((x) => weapons.includes(x.id))) {
    const have = Math.max(String(worn?.id) === w.id ? rank : 0, Number(bag[w.id]) || 0);
    if (have >= 5) continue;
    const s = score(w.id, have + 1);
    rows.push({ id: w.id, name: w.name, rank: have + 1, gain: s.main / now.main - 1, ...(mates.length && now.own > 0 ? { own: s.own / now.own - 1 } : {}) });
  }
  if (!rows.length) return null;
  await pause();
  let free = null;
  if (rows.some((r) => r.gain >= NOTHING)) for (const w of known) {
    if (String(worn?.id) === w.id || !freeOf(w.id) || w.rarity === 5) continue;
    const r = w.rarity === 3 ? 5 : 1, gain = score(w.id, r).main / now.main - 1;
    if (!free || gain > free.gain) free = { name: w.name, rank: r, gain };
    await pause();
  }
  return { equipped, rough: bench.assumed, squad: mates.length > 0, rows, free };
}

export const BATTLE_PASS = {
  name: "New Eridu City Fund", plural: "W-Engines", level: 30, checked: "2026-12-27",
  sources: [["Genshin Builds", "https://genshin-builds.com/en/zenless/items/great_builders_certificate"], ["TreaBar", "https://treabar.com/en/blog/10700"]],
  weapons: CITY_FUND,
  free: "A-Rank W-Engines from shops at P1, and B-Rank ones at P5",
  rankName: (n) => `P${n}`,
  basis: "Agents are measured by the damage of a usual squad with them, in one simplified rotation. Those without a usual squad are measured with your best damage dealer, or alone.",
  assumes: ["Every W-Engine counts at level 60, yours too, with situational effects active and full stacks.", "Teammates you don't have count at M0 with plain Drive Discs and no W-Engine.", "Energy and Daze don't show in the numbers, so W-Engines for Stun and Support agents look weaker than they are."],
  measure,
};
