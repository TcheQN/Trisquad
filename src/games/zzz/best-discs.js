// Finds the Drive Discs that give an agent the most damage. No page code here, so
// tests can run it. `bench` is relicBench() from formulas.js.
//
// Any set goes in any slot, so the search goes through the ways to combine sets (4 + 2,
// 4 alone, 2 + 2 + 2, or no sets). For each it takes the discs whose stats are worth the
// most to this agent, and then swaps one and two discs at a time in the best mixes until
// nothing helps. test/best-discs.test.mjs checks it against trying everything on small collections.
const SLOTS = [0, 1, 2, 3, 4, 5];
/** All ways to choose `n` of some slots. */
const choose = (from, n) => (!n ? [[]] : from.flatMap((x, i) => choose(from.slice(i + 1), n - 1).map((rest) => [x, ...rest])));
const FOURS = choose(SLOTS, 4), TWOS = choose(SLOTS, 2);
/** Slots for three pairs: [[0, 1], [2, 3], [4, 5]] and so on, in every order. */
const PAIRS = TWOS.flatMap((a) => choose(SLOTS.filter((s) => !a.includes(s)), 2).map((b) => [a, b, SLOTS.filter((s) => !a.includes(s) && !b.includes(s))]));
const PAIR_SETS = 7, STARTS = 14, FINALISTS = 4, PASSES = 12, PAIR_TOP = 10, PER_SET = 3;
const by = (key) => (a, b) => b[key] - a[key];

/**
 * pool: [{ slot, engine: { set, stats } }]. worn: the six (or fewer) in use now.
 * floor: { energy } the result has to keep. pause(): awaited now and then, so the page stays responsive.
 * Returns { relics, combo } with at least the damage of `worn`, or null when nothing in the pool can be used.
 */
export async function findBest({ bench, pool, worn = [], floor = {}, pause = async () => {} }) {
  const least = floor.energy || 0, engines = (list) => list.filter(Boolean).map((r) => r.engine);
  let runs = 0;
  /** Damage, lowered when the Energy Regen is too low so that the search moves back above it. */
  const rate = (list, more = []) => {
    runs++;
    const r = bench.score([...engines(list), ...more]), short = Math.max(0, least - r.energy - 0.0005);
    return { value: short ? r.combo * Math.max(0.01, 0.9 - short) : r.combo, ok: !short, combo: r.combo };
  };
  const breathe = async () => { if (runs > 400) { runs = 0; await pause(); } };
  const slots = SLOTS.map((s) => [...new Set([...worn, ...pool])].filter((r) => r.slot === s + 1));
  if (slots.every((l) => !l.length)) return null;
  const start = SLOTS.map((s) => worn.find((r) => r.slot === s + 1) || null), sets = [...new Set(slots.flat().map((r) => r.engine.set).filter(Boolean))];

  /** What each disc's stats are worth next to these discs: the best of each set in each slot first. */
  const typical = {};
  for (const r of slots.flat()) for (const [k, v] of Object.entries(r.engine.stats)) typical[k] = Math.max(typical[k] || 0, v);
  const worth = (list, energy = false) => {
    const base = Math.log(rate(list).value || 1), each = {};
    for (const [k, v] of Object.entries(typical)) { const step = v / 4; each[k] = (Math.log(rate(list, [{ set: null, stats: { [k]: step } }]).value || 1) - base) / step; }
    if (energy) each.enerRegen_ = (each.enerRegen_ || 0) + 5;
    const of = new Map(slots.flat().map((r) => [r, Object.entries(r.engine.stats).reduce((sum, [k, v]) => sum + v * each[k], 0)]));
    const sorted = slots.map((l) => l.toSorted((a, b) => of.get(b) - of.get(a))), top = sorted.map((l) => { const out = new Map([[null, l[0]]]); for (const r of l) if (!out.has(r.engine.set)) out.set(r.engine.set, r); return out; });
    return { of, sorted, top };
  };
  /** The most valuable discs for a plan, [[set, how many]]. Slots left over take any set. */
  const fill = (plan, { of, top }) => {
    let best = null, most = -Infinity;
    const attempt = (groups) => {
      const list = Array(6).fill(null);
      let sum = 0;
      groups.forEach((at, i) => { for (const s of at) { const r = top[s].get(plan[i]?.[0] ?? null); if (r) { list[s] = r; sum += of.get(r); } else if (plan[i]) sum = -Infinity; } });
      if (sum > most) { most = sum; best = list; }
    };
    if (plan[0]?.[1] === 4) for (const four of FOURS) attempt([four, SLOTS.filter((s) => !four.includes(s))]);
    else if (plan.length) for (const pairs of PAIRS) attempt(pairs);
    else attempt([SLOTS]);
    return best;
  };

  // 1. Every way to combine sets, filled with the discs that look best next to a plain good mix.
  const plain = fill([], worth(start)), views = least ? [worth(plain), worth(plain, true)] : [worth(plain)];
  const pairs = sets.map((set) => ({ set, value: rate(plain.map((r) => r && { engine: { ...r.engine, set: null } }), [{ set, stats: {} }, { set, stats: {} }]).value })).sort(by("value")).slice(0, PAIR_SETS).map((x) => [x.set, 2]);
  const plans = [[], ...sets.flatMap((a) => [[[a, 4]], ...sets.filter((b) => b !== a).map((b) => [[a, 4], [b, 2]])]), ...[1, 2, 3].flatMap((n) => choose(pairs, n))];
  const tried = [];
  for (const plan of plans) for (const view of views) { const list = fill(plan, view); if (list) tried.push({ plan, list, ...rate(list) }); await breathe(); }
  const starts = tried.sort(by("value")).slice(0, STARTS);
  // What a stat is worth depends on the others, so each plan is filled again with its own values.
  for (const s of starts) for (let i = 0; i < 3; i++) {
    const again = [false, ...(least ? [true] : [])].map((energy) => fill(s.plan, worth(s.list, energy))).filter(Boolean).map((list) => ({ list, ...rate(list) })).sort(by("value"))[0];
    await breathe();
    if (!(again?.value > s.value * (1 + 1e-9))) break;
    Object.assign(s, again);
  }
  if (worn.length) starts.push({ list: start, ...rate(start) });

  // 2. Swap one disc at a time, then two, for as long as it helps.
  // A mix just below the floor can beat all others even when lowered, so the best one that keeps it is remembered.
  let kept = null;
  const improve = async (from, two, strict = false) => {
    let { list } = from, now = rate(list);
    for (let pass = 0; pass < PASSES; pass++) {
      let better = false;
      const attempt = (next) => { const r = rate(next); if (r.ok && !(r.combo <= kept?.combo)) kept = { list: next, ...r }; if ((r.ok || !strict) && r.value > now.value * (1 + 1e-9)) { list = next; now = r; better = true; } };
      for (const s of SLOTS) { for (const r of slots[s]) attempt(list.with(s, r)); await breathe(); }
      if (!better && two) {
        const { sorted } = worth(list), used = new Set(list.map((r) => r?.engine.set));
        const near = sorted.map((l) => { const count = {}; return l.filter((r, i) => i < PAIR_TOP || (count[r.engine.set] = (count[r.engine.set] || 0) + 1) <= PER_SET && used.has(r.engine.set)); });
        for (const [a, b] of TWOS) { for (const x of near[a]) for (const y of near[b]) attempt(list.with(a, x).with(b, y)); await breathe(); }
      }
      if (!better) break;
    }
    return { list, ...now };
  };
  const seen = new Set(), results = [], final = [], name = (list) => list.map((r, s) => slots[s].indexOf(r)).join();
  for (const s of starts) { if (s.ok && !(s.combo <= kept?.combo)) kept = s; results.push(await improve(s, false)); }
  const best = results.sort(by("value")).filter((r) => !seen.has(name(r.list)) && seen.add(name(r.list)));
  for (const r of best.slice(0, FINALISTS)) final.push(await improve(r, true));
  if (least && kept) final.push(await improve(kept, true, true));
  const winner = [...final, ...best].filter((r) => r.ok).sort(by("combo"))[0];
  return winner ? { relics: winner.list.filter(Boolean), combo: winner.combo } : null;
}
