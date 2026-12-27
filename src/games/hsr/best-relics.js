// Finds the relics that give a character the most damage. No page code here, so
// tests can run it. `bench` is relicBench() from formulas.js.
//
// Trying every mix is impossible with hundreds of relics. The search ranks each
// relic by its stats, picks the most promising set combinations, then swaps one
// and two relics at a time until nothing helps. test/best-relics.test.mjs checks
// it against trying everything on small collections.
const SLOTS = [1, 2, 3, 4, 5, 6];
const PER_SET = 3, OVERALL = 6, STARTS = 14, BODY_PLANS = 14, PLANAR_PLANS = 6, PASSES = 12, PAIR_TOP = 10, FINALISTS = 6;
const PAIRS = [[[0, 1], [2, 3]], [[0, 2], [1, 3]], [[0, 3], [1, 2]], [[1, 2], [0, 3]], [[1, 3], [0, 2]], [[2, 3], [0, 1]]];
const by = (key) => (a, b) => b[key] - a[key];

/**
 * pool: [{ slot, set, engine: { part, set, stats } }]. worn: the six (or fewer) in use now.
 * floor: { speed, energy } the result has to keep. pause(): awaited now and then, so the page stays responsive.
 * Returns { relics, combo } with at least the damage of `worn`, or null when nothing in the pool can be used.
 */
export async function findBest({ bench, pool, worn = [], floor = {}, pause = async () => {} }) {
  const min = { speed: floor.speed || 0, energy: floor.energy || 0 };
  let runs = 0;
  const raw = (list) => { runs++; return bench.score(list.filter(Boolean).map((r) => r.engine)); };
  /** Damage, lowered when a floor is missed so that the search moves back above it. */
  const rate = (list) => {
    const r = raw(list), short = Math.max(0, min.speed - r.speed - 0.05) / 100 + Math.max(0, min.energy - r.energy - 0.0005);
    return { value: short ? r.combo * Math.max(0.01, 0.9 - 4 * short) : r.combo, ok: !short, combo: r.combo };
  };
  const breathe = async () => { if (runs > 2500) { runs = 0; await pause(); } };

  // 1. Each relic's worth from its stats alone, without set effects.
  const bare = (r) => r && { ...r, engine: { ...r.engine, set: "" } };
  const start = SLOTS.map((s) => worn.find((r) => r.slot === s) || null), plain = start.map(bare);
  const slots = SLOTS.map(() => []);
  for (const r of new Set([...worn, ...pool])) {
    const i = r.slot - 1;
    if (!slots[i]) continue;
    const score = raw(plain.with(i, bare(r)));
    slots[i].push({ relic: r, set: r.set, stats: score.combo, speed: score.speed, energy: score.energy });
    await breathe();
  }
  if (slots.every((l) => !l.length)) return null;
  // Keep the best few of each set, plus the fastest ones when a floor needs them.
  const short = slots.map((l) => {
    const sorted = l.toSorted(by("stats")), keep = new Set(sorted.slice(0, OVERALL));
    const groups = Map.groupBy(sorted, (x) => x.set);
    for (const g of groups.values()) {
      g.slice(0, PER_SET).forEach((x) => keep.add(x));
      if (min.speed) g.toSorted(by("speed")).slice(0, 2).forEach((x) => keep.add(x));
      if (min.energy) g.toSorted(by("energy")).slice(0, 1).forEach((x) => keep.add(x));
    }
    return [...keep].sort(by("stats"));
  });
  const top = (i, set) => (set === null ? short[i][0] : short[i].find((x) => x.set === set))?.relic;

  // 2. Set combinations, each filled with its best relics by stats.
  const plansFor = (list) => list.filter((p) => p.pieces.some(Boolean));
  const sets = (...at) => [...new Set(at.flatMap((i) => short[i].map((x) => x.set)))];
  const body = [], names = sets(0, 1, 2, 3);
  const add = (into, wanted, offset) => { const pieces = wanted.map((set, i) => top(offset + i, set)); if (!wanted.every((set, i) => set === null || pieces[i])) return;
    into.push({ pieces });
    // Boots with SPD, when a floor may need them.
    if (min.speed && !offset) { const quick = short[3].filter((x) => wanted[3] === null || x.set === wanted[3]).sort(by("speed"))[0]; if (quick && quick.relic !== pieces[3]) into.push({ pieces: pieces.with(3, quick.relic) }); } };
  add(body, [null, null, null, null], 0);
  for (const a of names) {
    add(body, [a, a, a, a], 0);
    for (const [one] of PAIRS) add(body, [0, 1, 2, 3].map((i) => (one.includes(i) ? a : null)), 0);
    for (const b of names) if (b > a) for (const [one, two] of PAIRS) add(body, [0, 1, 2, 3].map((i) => (one.includes(i) ? a : two.includes(i) ? b : null)), 0);
  }
  const planar = [];
  add(planar, [null, null], 4);
  for (const a of sets(4, 5)) add(planar, [a, a], 4);
  const ranked = async (plans, whole, keep) => {
    for (const p of plans) { p.value = rate(whole(p.pieces)).value; await breathe(); }
    return plans.sort(by("value")).slice(0, keep);
  };
  const bodies = await ranked(plansFor(body), (p) => [...p, start[4], start[5]], BODY_PLANS);
  const planars = await ranked(plansFor(planar), (p) => [...start.slice(0, 4), ...p], PLANAR_PLANS);
  const starts = await ranked((bodies.length ? bodies : [{ pieces: start.slice(0, 4) }]).flatMap((b) => (planars.length ? planars : [{ pieces: start.slice(4) }]).map((p) => ({ pieces: [...b.pieces, ...p.pieces] }))), (p) => p, STARTS);
  if (worn.length) starts.push({ pieces: start });

  // 3. Swap one relic at a time, then two, for as long as it helps.
  const results = [];
  /** For two swaps at once: the best by stats, the sets already in use, and the fastest if a floor needs them. */
  const likely = (l, list, i) => {
    const used = new Set((i < 4 ? list.slice(0, 4) : list.slice(4)).map((r) => r?.set)), count = {};
    const quick = min.speed ? new Set(l.toSorted(by("speed")).slice(0, 5)) : new Set();
    return l.filter((x, at) => at < PAIR_TOP || quick.has(x) || (used.has(x.set) && (count[x.set] = (count[x.set] || 0) + 1) <= PER_SET));
  };
  const improve = async (from, pairs) => {
    let list = from, now = rate(list);
    for (let pass = 0; pass < PASSES; pass++) {
      let better = false;
      const attempt = (next) => { const r = rate(next); if (r.value > now.value * (1 + 1e-9)) { list = next; now = r; better = true; } };
      for (let i = 0; i < 6; i++) { for (const x of short[i]) attempt(list.with(i, x.relic)); await breathe(); }
      if (!better && pairs) {
        const near = short.map((l, i) => likely(l, list, i));
        for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) { for (const x of near[i]) for (const y of near[j]) attempt(list.with(i, x.relic).with(j, y.relic)); await breathe(); }
      }
      if (!better) break;
    }
    return { pieces: list, ...now };
  };
  for (const s of starts) results.push(await improve(s.pieces, false));
  const seen = new Set(), best = results.sort(by("value")).filter((r) => { const k = r.pieces.map((p) => slots.flat().findIndex((x) => x.relic === p)).join(); return !seen.has(k) && seen.add(k); });
  const final = [];
  for (const r of best.slice(0, FINALISTS)) final.push(await improve(r.pieces, true));
  const winner = [...final, ...best].filter((r) => r.ok).sort(by("combo"))[0];
  return winner ? { relics: winner.pieces.filter(Boolean), combo: winner.combo } : null;
}
