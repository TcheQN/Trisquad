// Squads players used, from the data behind Prydwen's endgame pages. The author
// publishes it for reuse with credit: huggingface.co/datasets/LvlUrArti/MocDataProcessed
// The host allows browser requests, so this needs no server route and no login.
import { CHARACTERS } from "./people.js";

const DATA = "https://huggingface.co/datasets/LvlUrArti/MocDataProcessed/resolve/main/";
export const CREDIT = { name: "Prydwen", by: "LvlUrArti", url: "https://huggingface.co/datasets/LvlUrArti/MocDataProcessed" };
const KEEP = 120;
const nodes = (n, id) => Array.from({ length: n }, (_, i) => id(i + 1));
const MODES = {
  "memory-of-chaos": { key: "moc", lower: true, unit: "cycles", stages: nodes(3, (n) => [`12-${n}`, `floor-12-node-${n}`]) },
  "pure-fiction": { key: "pf", unit: "points", stages: nodes(3, (n) => [`4-${n}`, `stage-4-node-${n}`]) },
  "apocalyptic-shadow": { key: "as", unit: "points", stages: nodes(3, (n) => [`4-${n}`, `node-${n}`]) },
  "anomaly-arbitration": { key: "aa", lower: true, unit: "cycles", stages: [...nodes(3, (n) => [`1-${n}`, `knight-${n}`]), ["2-1", "king-in-check"]] },
};
export const PAGES = {
  "memory-of-chaos": "https://www.prydwen.gg/star-rail/memory-of-chaos", "pure-fiction": "https://www.prydwen.gg/star-rail/pure-fiction",
  "apocalyptic-shadow": "https://www.prydwen.gg/star-rail/apocalyptic-shadow", "anomaly-arbitration": "https://www.prydwen.gg/star-rail/anomaly-arbitration",
};

const bySlug = new Map(CHARACTERS.map((c) => [c.slug, c.id]));
const iso = (d) => String(d || "").split("/").reverse().join("-");
const version = (v) => v.split(".").map(Number);
const newer = (a, b) => { const x = version(a), y = version(b); for (let i = 0; i < 4; i++) if ((x[i] || 0) !== (y[i] || 0)) return (y[i] || 0) - (x[i] || 0); return 0; };

/** Most used squads first: [[characterId, …], share of players in %, average result or null]. */
export function readTeams(rows) {
  return rows.map((r) => {
    const ids = [r.char_one, r.char_two, r.char_three, r.char_four].filter(Boolean).map((s) => bySlug.get(s) || s);
    const avg = Number(r.avg_round);
    return [ids, Number(r.app_rate) || 0, Number.isFinite(avg) && avg > 0 && avg < 99.9 || avg > 100 ? avg : null];
  }).filter(([ids, rate]) => ids.length === 4 && rate > 0).sort((a, b) => b[1] - a[1]).slice(0, KEEP);
}

/** The newest phases that hold data for a mode, newest first. */
export const phasesFor = (config, key) => Object.keys(config).filter((v) => /^[\d.]+$/.test(v) && config[v]?.[key]?.name).sort(newer);

async function get(path) {
  let res;
  try { res = await fetch(DATA + path); }
  catch { throw new Error("Could not reach the squad data. Check your connection and try again."); }
  if (res.status === 404) return null;
  if (res.status === 429) throw new Error("The squad data host asked us to slow down. Try again in a few minutes.");
  if (!res.ok) throw new Error(`The squad data returned status ${res.status}.`);
  return res.json().catch(() => { throw new Error("The squad data can't be read."); });
}

/** Returns { checked, cycle, start, collected, lower, unit, stages: { stageId: teams } }. */
export async function fetchSquads(modeId) {
  const m = MODES[modeId];
  const config = m && await get("config.json");
  for (const v of config ? phasesFor(config, m.key).slice(0, 2) : []) {
    const files = await Promise.all(m.stages.map(([file]) => get(`${v}/${m.key}/comps/${file}_combined.json`)));
    const stages = Object.fromEntries(m.stages.map(([, id], i) => [id, Array.isArray(files[i]) ? readTeams(files[i]) : []]).filter(([, t]) => t.length));
    if (!Object.keys(stages).length) continue;
    const info = config[v][m.key];
    return { checked: Date.now(), cycle: info.name, start: iso(info.start), collected: iso(config[v].collect_date), lower: !!m.lower, unit: m.unit, stages };
  }
  throw new Error("There is no squad data for this mode yet.");
}
