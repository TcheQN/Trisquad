// Writes zzz-new.json: agents and W-Engines of the live version that Genshin Optimizer
// doesn't have yet, in the shape of its allStat_gen.json. The numbers come from the game's
// data at https://static.nanoka.cc/zzz/<version>/en/, see zzz-kits.ts for the effects.
//   node zzz-new.mjs 3.4                     writes the file
//   node zzz-new.mjs 3.4 check <allStat_gen.json> 1611=Claret   compares agents both have
// Remove an entry once Genshin Optimizer has it.
import { readFileSync, writeFileSync } from "node:fs";

const AGENTS = { Kafka: 1651, Robin: 1661, Sunbringer: 1601 }, ENGINES = { DragonfireMirage: 14160, IridescentStarsong: 14166, RequiemAraneae: 14165 };
/** Drive Disc sets with their 2-piece effect. */
const SETS = { BloodwingNocturne: { enerRegen_: 0.2 }, MonumentOfTheStar: { def_: 0.16 } };
/** Factions and attributes by the game's number, for these agents. */
const FACTIONS = { 16: "RoscaeliferExternalStrategyDepartment", 18: "UnknownRealm" }, ELEMENTS = { 200: "physical", 201: "fire", 202: "ice", 203: "electric", 205: "ether", 300: "lumiflux" };
const SPECIALTIES = { 1: "attack", 2: "stun", 3: "anomaly", 4: "support", 5: "defense", 6: "rupture", 7: "armorer" };
/** The game's stat numbers: [this project's name, divided by]. */
const STATS = { 11102: ["hp_", 1e4], 12101: ["atk", 1], 12102: ["atk_", 1e4], 13102: ["def_", 1e4], 20101: ["crit_", 1e4], 21101: ["crit_dmg_", 1e4], 30502: ["enerRegen_", 1e4], 31201: ["anomProf", 1], 31401: ["anomMas", 1] };
const [version, mode, file, ...pairs] = process.argv.slice(2);
const get = async (path) => { const r = await fetch(`https://static.nanoka.cc/zzz/${version}/en/${path}.json`); if (!r.ok) throw new Error(`${path}: ${r.status}`); return r.json(); };
const camel = (name) => name.replace(/['"’]/g, "").split(/[^A-Za-z0-9]+/).filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join("");
const known = (table, key, what) => { if (!(key in table)) throw new Error(`Unknown ${what} ${key}`); return table[key]; };
const first = (o) => Object.keys(o)[0];
const statOf = (prop, value) => { const [k, by] = known(STATS, prop, "stat"); return [k, value / by]; };

function agent(d) {
  const s = d.stats, skillParams = {}, promotions = Object.values(d.level).slice(0, 6), seen = new Set();
  for (const [kind, { description }] of Object.entries(d.skill)) {
    const out = (skillParams[kind] = {}), hits = new Map();
    for (const { name, param } of description.flatMap((x) => (x.param || []).map((p) => ({ name: x.name, param: p })))) for (const [id, x] of Object.entries(param.param || {})) {
      // One hit can stand under two abilities, such as Maim. The first one keeps it.
      const daze = /Daze/.test(param.name);
      if (!hits.has(id)) { if (seen.has(id)) continue; seen.add(id); const hit = { DamagePercentage: 0, DamagePercentageGrowth: 0, StunRatio: 0, StunRatioGrowth: 0, AttributeInfliction: 0 }; hits.set(id, hit); (out[camel(name)] ||= []).push(hit); }
      const hit = hits.get(id);
      hit[daze ? "StunRatio" : "DamagePercentage"] = x.main / 1e4; hit[daze ? "StunRatioGrowth" : "DamagePercentageGrowth"] = x.growth / 1e4;
      hit.AttributeInfliction = x.attribute_infliction / 100;
    }
  }
  return { id: String(d.id), rarity: d.rarity === 4 ? "S" : "A", attribute: known(ELEMENTS, first(d.element_type), "attribute"), specialty: known(SPECIALTIES, first(d.weapon_type), "specialty"), faction: known(FACTIONS, first(d.camp), "faction"),
    stats: { atk_base: s.attack, atk_growth: s.attack_growth / 1e4, def_base: s.defence, def_growth: s.defence_growth / 1e4, hp_base: s.hp_max, hp_growth: s.hp_growth / 1e4, anomMas: s.element_abnormal_power, anomProf: s.element_mystery, impact: s.break_stun, enerRegen: s.sp_recover / 100 },
    promotionStats: promotions.map((p) => ({ hp: p.hp_max, atk: p.attack, def: p.defence })), coreStats: Object.values(d.extra_level).map((l) => Object.fromEntries(Object.values(l.extra).map((x) => statOf(x.prop, x.value)))), skillParams };
}
if (mode === "check") {
  const theirs = JSON.parse(readFileSync(file, "utf8")).char;
  for (const pair of pairs) {
    const [id, key] = pair.split("="), a = { ...agent(await get(`character/${id}`)) }, b = theirs[key], wrong = [];
    for (const k of ["id", "attribute", "specialty", "rarity"]) if (a[k] !== b[k]) wrong.push([k, a[k], b[k]]);
    for (const k of ["stats", "promotionStats", "coreStats"]) for (const [i, v] of Object.entries(b[k])) if (JSON.stringify(Object.entries(a[k][i] ?? {}).sort()) !== JSON.stringify(Object.entries(v).sort())) wrong.push([k, i, a[k][i], v]);
    let hits = 0;
    for (const [kind, list] of Object.entries(b.skillParams)) for (const [name, params] of Object.entries(list)) params.forEach((p, i) => {
      hits++;
      for (const k of ["DamagePercentage", "DamagePercentageGrowth", "StunRatio", "StunRatioGrowth", "AttributeInfliction"]) if (Math.abs((a.skillParams[kind][name]?.[i]?.[k] ?? NaN) - p[k]) > 0.02 * (k === "AttributeInfliction") + 1e-9 || !a.skillParams[kind][name]?.[i]) wrong.push([name, i, k, a.skillParams[kind][name]?.[i]?.[k], p[k]]);
    });
    console.log(key, hits, "hits,", wrong.length, "differences", JSON.stringify(wrong).slice(0, 1500));
  }
} else {
  const char = {}, wengine = {};
  for (const [key, id] of Object.entries(AGENTS)) char[key] = agent(await get(`character/${id}`));
  for (const [key, id] of Object.entries(ENGINES)) {
    const d = await get(`weapon/${id}`), { base_property: base, rand_property: more } = d;
    wengine[key] = { rarity: d.rarity === 4 ? "S" : "A", type: known(SPECIALTIES, first(d.weapon_type), "specialty"), base_statkey: known({ "Base ATK": "atk", "Base DEF": "def" }, base.name, "stat"), base_statvalue: base.value,
      second_statkey: known({ DEF: "def_", HP: "hp_", ATK: "atk_", "Energy Regen": "enerRegen_" }, more.name, "stat"), second_statvalue: more.value / 1e4, phase: [] };
  }
  writeFileSync(new URL("zzz-new.json", import.meta.url), JSON.stringify({ version, char, wengine, disc: SETS }, null, 1));
}
