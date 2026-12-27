// Who can trigger the situational part of an artifact set. The damage formulas only know whether
// an effect is on, so without this a healing set would add its full bonus to someone who never heals.
// The sets not listed here work for everyone, or the formulas check them. Written on 2026-12-27
// from the game's texts for artifacts, characters and weapons, as Genshin Optimizer has them.
// When a new set or character comes out, add it here (see UPDATING.md).

const keys = (text) => new Set(text.split(" "));
const NATLAN = keys("Chasca Citlali Iansan Ifa Kachina Kinich Mavuika Mualani Ororon Varesa Xilonen TravelerPyro");
const BOND = keys("Arlecchino Clorinde Sigewinne"), BOND_WEAPONS = keys("Absolution CrimsonMoonsSemblance FinaleOfTheDeep FlowingPurity SilvershowerHeartstrings");
/** Their own attacks cost them HP. Furina does it to the whole squad. */
const PAYS_HP = keys("Furina Gaming HuTao KukiShinobu Lyney Neuvillette TravelerHydro Wriothesley Xiao");
const SHIELDS = keys("Baizhu Candace Citlali Dahlia Danica Diona Ineffa Kirara LanYan Layla Nicole Noelle Thoma TravelerGeo Valeriy Xinyan Zhongli");
/** They deal their damage while someone else fights, even when they are the squad's only damage dealer. */
const FROM_AFAR = keys("Albedo Chiori Emilie Fischl YaeMiko Yelan");
const SWIRLED = ["pyro", "hydro", "electro", "cryo"];
const REACTS = { pyro: ["hydro", "cryo", "electro", "dendro", "anemo", "geo"], hydro: ["pyro", "cryo", "electro", "dendro", "anemo", "geo"], electro: ["pyro", "hydro", "cryo", "dendro", "anemo", "geo"], cryo: ["pyro", "hydro", "electro", "anemo", "geo"], dendro: ["pyro", "hydro", "electro"], anemo: SWIRLED, geo: SWIRLED };

const away = (x, q) => x.key !== q.active || FROM_AFAR.has(x.key);
const reacts = (x, q) => REACTS[x.element].some((e) => q.elements.has(e));
const glimmer = (q) => q.stellar.sc || q.stellar.ss, crystals = (q) => q.elements.has("geo") && SWIRLED.some((e) => q.elements.has(e));
const hurt = (x, q) => PAYS_HP.has(x.key) || q.keys.includes("Furina");
/** Set: whether this member of the squad can trigger it, or { effect: whether } when its effects differ. */
const RULES = {
  Berserker: (x) => x.key === "HuTao",
  Instructor: reacts, GildedDreams: reacts,
  Thundersoother: (x, q) => q.elements.has("electro"), Lavawalker: (x, q) => q.elements.has("pyro"), BlizzardStrayer: (x, q) => q.elements.has("cryo"),
  BloodstainedChivalry: () => false, // needs a kill
  BraveHeart: () => false, // ends once the enemy is at half HP
  ViridescentVenerer: (x) => x.element === "anemo",
  ArchaicPetra: (x, q) => x.element === "geo" && crystals(q),
  RetracingBolide: (x, q) => crystals(q) || q.keys.some((k) => SHIELDS.has(k)),
  VermillionHereafter: (x, q) => ({ afterBurst: x.key === q.active, stacks: x.key === q.active && hurt(x, q) }),
  DesertPavilionChronicle: (x, q) => q.charged(x.key),
  VourukashasGlow: (x) => x.key === "Dehya",
  MarechausseeHunter: hurt,
  GoldenTroupe: away, AubadeOfMorningstarAndMoon: away,
  SongOfDaysPast: (x, q) => q.role(x.key) === "sustain" || x.key === "Bennett",
  NighttimeWhispersInTheEchoingWoods: (x, q) => ({ crystallize: crystals(q) }),
  FragmentOfHarmonicWhimsy: (x) => BOND.has(x.key) || BOND_WEAPONS.has(x.weapon),
  UnfinishedReverie: (x, q) => q.elements.has("pyro") && q.elements.has("dendro"),
  ObsidianCodex: (x, q) => NATLAN.has(x.key) && x.key === q.active,
  // Only these two never fill up with energy again after a Burst.
  FinaleOfTheDeepGalleries: (x) => ({ "0EnergyNoBurst": x.key === "Skirk", "0EnergyNoNormal": x.key === "Mavuika" }),
  NightOfTheSkysUnveiling: (x, q) => x.key === q.active && q.lunar,
  DisenchantmentInDeepShadow: (x, q) => q.elements.has("cryo") && q.elements.has("electro"),
  ScarletProof: (x, q) => q.stellar.ss && ["anemo", "cryo"].includes(x.element),
  HeartOfTheFurnace: (x, q) => glimmer(q) && ["anemo", "cryo", "electro"].includes(x.element),
};

/**
 * The effects of a set this member can't trigger, out of `conds`, the effects it has.
 * x: { key, element, weapon }. q: the squad, as { keys, elements (a Set), active, stellar: { sc, ss },
 * lunar, role(key), charged(key) }.
 */
export function idleEffects(set, conds, x, q) {
  const can = RULES[set]?.(x, q) ?? true;
  return conds.filter((c) => !(typeof can === "object" ? can[c] ?? true : can));
}
export const RULED = Object.keys(RULES);
