// Damage of reactions that hit by themselves: Swirl, Bloom and its kin, Overloaded,
// Electro-Charged, Burning and the Lunar ones. The damage engine gives what one
// reaction does. How often each comes up in a rotation of about 20 seconds is a
// round guess written by hand on 2026-12-27, not measured. No page code here.

/** Members who turn a squad's reactions into their Lunar versions, from their talents. */
const LUNAR = {
  lunarcharged: ["Ineffa", "Flins", "Columbina"], lunarbloom: ["Lauma", "Nefer", "Columbina"], lunarcrystallize: ["Zibai", "Linnea", "Columbina"],
};
const NEEDS = { lunarcharged: ["hydro", "electro"], lunarbloom: ["hydro", "dendro"], lunarcrystallize: ["hydro", "geo"] };
/** Whether the squad can deal this kind of Lunar damage. */
export const lunar = (kind, keys, elements) => LUNAR[kind].some((k) => keys.includes(k)) && NEEDS[kind].every((e) => elements.has(e));
export const LUNAR_KINDS = Object.keys(LUNAR);

const COUNT = { hyperbloom: 10, bloom: 8, burgeon: 6, electrocharged: 8, lunarcharged: 9, lunarcrystallize: 4, overloaded: 5, burning: 40 };
/** Everyone who helps with a Lunar reaction adds to it: the strongest fully, then a half and twelfths. */
const PARTS = [1, 1 / 2, 1 / 12, 1 / 12];
export const REACTION_NAMES = { hyperbloom: "Hyperbloom", bloom: "Bloom", burgeon: "Burgeon", electrocharged: "Electro-Charged", lunarcharged: "Lunar-Charged", lunarcrystallize: "Lunar-Crystallize", overloaded: "Overloaded", burning: "Burning", swirl: "Swirl", stellarswirl: "Stellar-Swirl" };

/**
 * members: [{ key, element, hits, one }], where `hits` are their own hits in the
 * rotation and one(reaction) is the damage of a single one they trigger.
 * Answers { key: [{ path: "reaction.swirl", count, damage, element }] }.
 */
export function reactionHits(members, stellarSwirl) {
  const keys = members.map((m) => m.key), has = new Set(members.map((m) => m.element)), out = Object.fromEntries(keys.map((k) => [k, []]));
  const put = (m, kind, count, damage, element) => { if (damage > 0) out[m.key].push({ path: `reaction.${kind}`, count, damage, element }); };
  /** The member of these elements whose reaction hits hardest triggers all of them. */
  const best = (kind, elements) => {
    const m = members.filter((x) => elements.includes(x.element)).sort((a, b) => b.one(kind) - a.one(kind))[0];
    if (m) put(m, kind, COUNT[kind], m.one(kind) * COUNT[kind], m.element);
  };
  const shared = (kind) => members.filter((m) => NEEDS[kind].includes(m.element) && m.one(kind) > 0).sort((a, b) => b.one(kind) - a.one(kind))
    .forEach((m, i) => put(m, kind, COUNT[kind], m.one(kind) * COUNT[kind] * PARTS[i], m.element));

  // Every second Anemo hit swirls the element on the enemy, up to ten times.
  const aura = ["pyro", "hydro", "electro", "cryo"].find((e) => has.has(e));
  for (const m of members) if (aura && m.element === "anemo") {
    const n = Math.min(10, Math.ceil(m.hits.filter((h) => h.element === "anemo").reduce((s, h) => s + h.count, 0) / 2)), stellar = stellarSwirl && (aura === "cryo" || !has.has("pyro"));
    const swirl = m.one(`${aura}Swirl`);
    if (n) put(m, stellar ? "stellarswirl" : "swirl", n, n * (stellar ? m.one("stellarswirl") : swirl), stellar ? "anemo" : aura);
  }
  // One main reaction per pair of elements. Dendro Cores take the Hydro, so they come first.
  if (has.has("dendro") && has.has("hydro")) {
    // Nefer turns the Dendro Cores into Seeds of Deceit, which don't burst.
    if (keys.includes("Nefer")) {} else if (has.has("electro")) best("hyperbloom", ["electro"]);
    else if (has.has("pyro")) best("burgeon", ["pyro"]);
    else best("bloom", ["dendro", "hydro"]);
  } else {
    if (has.has("hydro") && has.has("electro")) { if (lunar("lunarcharged", keys, has)) shared("lunarcharged"); else best("electrocharged", ["hydro", "electro"]); }
    if (has.has("pyro") && has.has("electro") && !has.has("hydro")) best("overloaded", ["pyro", "electro"]);
    if (has.has("pyro") && has.has("dendro")) best("burning", ["pyro", "dendro"]);
  }
  if (lunar("lunarcrystallize", keys, has)) shared("lunarcrystallize");
  return out;
}
