// Current endgame cycles from the game's own data files, which the community
// repository below republishes after each game update. GitHub's raw file host
// allows browser requests, so this needs no server route and no login.
//
// Only cycles that are live right now are returned. The files also hold later
// cycles, and those stay hidden until they start.

import { NAMES } from "./names.js";

const REPO = "https://raw.githubusercontent.com/DimbreathBot/TurnBasedGameData/main/";
const TABLES = [
  "ScheduleDataChallengeBoss", "ChallengeBossGroupConfig", "ChallengeBossMazeConfig", "ChallengeBossMazeTierce",
  "ScheduleDataChallengeStory", "ChallengeStoryGroupConfig", "ChallengeStoryMazeConfig", "ChallengeStoryMazeTierce",
  "ScheduleDataChallengeMaze", "ChallengeGroupConfig", "ChallengeMazeConfig", "ChallengeMazeTierce",
  "ChallengePeakGroupConfig", "ChallengePeakConfig",
  "MazeBuff", "StageConfig", "MonsterConfig", "MonsterTemplateConfig",
];
const ELEMENT = { Thunder: "Lightning" };
const ORDER = ["Physical", "Fire", "Ice", "Lightning", "Wind", "Quantum", "Imaginary"];

const SCHEDULED = [
  { id: "apocalyptic-shadow", name: "Apocalyptic Shadow", schedule: "ScheduleDataChallengeBoss", group: "ChallengeBossGroupConfig",
    maze: "ChallengeBossMazeConfig", tierce: "ChallengeBossMazeTierce", stageId: (n) => `node-${n}`, stageName: (n) => `Node ${n}`,
    summary: "Boss rush. Each team is locked to the boss it fought." },
  { id: "pure-fiction", name: "Pure Fiction", schedule: "ScheduleDataChallengeStory", group: "ChallengeStoryGroupConfig",
    maze: "ChallengeStoryMazeConfig", tierce: "ChallengeStoryMazeTierce", stageId: (n) => `stage-4-node-${n}`, stageName: (n) => `Stage 4, Node ${n}`,
    summary: "Waves of enemies, scored by kills. Favors area damage." },
  { id: "memory-of-chaos", name: "Memory of Chaos", schedule: "ScheduleDataChallengeMaze", group: "ChallengeGroupConfig",
    maze: "ChallengeMazeConfig", tierce: "ChallengeMazeTierce", stageId: (n) => `floor-12-node-${n}`, stageName: (n) => `Floor 12, Node ${n}`,
    summary: "Twelve floors with a cycle limit. The last two floors are the hard ones." },
];

/** Text hashes are 64-bit, which JavaScript numbers round. Keep them as strings. */
export const parseTable = (text) => JSON.parse(text.replace(/("Hash":\s*)(\d+)/g, '$1"$2"'));

const hashOf = (ref) => (ref?.Hash == null ? null : String(ref.Hash));
const elements = (list) => ORDER.filter((el) => (list || []).some((x) => (ELEMENT[x] || x) === el));
const isInts = (v) => Array.isArray(v) && v.length > 0 && v.every(Number.isInteger);
const isElements = (v) => Array.isArray(v) && v.length > 0 && v.every((x) => ORDER.includes(ELEMENT[x] || x));
const utc = (s) => Date.parse(`${s.replace(" ", "T")}Z`);
const day = (ms) => new Date(ms).toISOString().slice(0, 10);

function describe(buff, text) {
  const name = text(buff?.BuffName), desc = text(buff?.BuffDesc);
  if (!name || !desc) return null;
  const params = (buff.ParamList || []).map((p) => p.Value);
  const note = desc.replace(/<[^>]*>/g, "").replace(/\\n/g, " ")
    .replace(/#(\d+)\[[^\]]*\](%?)/g, (_, i, p) => {
      const v = params[i - 1] ?? 0;
      return p ? `${Math.round(v * 1000) / 10}%` : String(Math.round(v * 100) / 100);
    });
  return { label: name, note };
}

/**
 * Builds planner cycles from the raw tables.
 * `serverNow` is the server's wall clock written as UTC milliseconds.
 * Returns { cycles, pending, missing }. `pending` holds an Anomaly Arbitration
 * cycle, because the files give that mode no dates. `missing` lists text
 * hashes that `names` lacks.
 */
export function buildCycles(t, names, serverNow) {
  const missing = new Set();
  const text = (ref) => {
    const h = hashOf(ref);
    if (!h) return "";
    if (!(h in names)) missing.add(h);
    return names[h] || "";
  };
  const by = (table, key) => new Map(t[table].map((r) => [r[key], r]));
  const stages = by("StageConfig", "StageID"), monsters = by("MonsterConfig", "MonsterID");
  const templates = by("MonsterTemplateConfig", "MonsterTemplateID"), buffs = by("MazeBuff", "ID");

  const enemiesOf = (eventIds, recommended) => {
    const ids = [...new Set(eventIds.flatMap((id) => (stages.get(id)?.MonsterList || []).flatMap((w) => Object.values(w))))];
    const all = ids.map((id) => monsters.get(id)).filter(Boolean);
    const big = all.filter((m) => !/^Minion/.test(templates.get(m.MonsterTemplateID)?.Rank || ""));
    return (big.length ? big : all).map((m) => {
      const own = elements(m.StanceWeakList), pic = /Monster_(\d+)\.png$/.exec(templates.get(m.MonsterTemplateID)?.RoundIconPath || "")?.[1];
      return {
        id: `m${m.MonsterTemplateID}`, name: text(m.MonsterName) || `Enemy ${m.MonsterID}`,
        weaknesses: own.length ? own : elements(recommended), verified: own.length > 0, ...(pic ? { pic } : {}),
        ...(own.length ? {} : { note: "The community data lists no weakness for this enemy. These are the stage's recommended elements." }),
      };
    });
  };

  const cycles = [];
  for (const mode of SCHEDULED) {
    const slot = t[mode.schedule].find((s) => utc(s.BeginTime) <= serverNow && serverNow < utc(s.EndTime));
    const group = slot && t[mode.group].find((g) => g.ScheduleDataID === slot.ID);
    if (!group) continue;
    const top = t[mode.maze].filter((m) => m.GroupID === group.GroupID).sort((a, b) => b.Floor - a.Floor)[0];
    if (!top) continue;
    const nodes = [[top.EventIDList1, top.DamageType1], [top.EventIDList2, top.DamageType2]];
    // Key names in the node 3 tables are scrambled and change with each game
    // version, so find the values by what they look like.
    const third = t[mode.tierce].find((r) => Object.values(r).includes(group.TierceID) && Object.values(r).includes(top.ID));
    if (third) {
      const vals = Object.values(third);
      nodes.push([vals.find((v) => isInts(v) && v.every((x) => stages.has(x))) || [], vals.find(isElements) || []]);
    }
    const buff = describe(buffs.get(top.MazeBuffID), text);
    cycles.push({
      id: mode.id, name: mode.name, cycle: text(group.GroupName) || "Current cycle",
      window: { start: slot.BeginTime.slice(0, 10), end: day(utc(slot.EndTime) - 86400000) },
      summary: mode.summary, conditions: buff ? [buff] : [],
      stages: nodes.map(([events, rec], i) => ({
        id: mode.stageId(i + 1), name: mode.stageName(i + 1) + (i === 2 ? " (Starward)" : ""),
        buff: "See the choices in game", enemies: enemiesOf(events || [], rec),
      })).filter((s) => s.enemies.length),
    });
  }

  let pending = null;
  const peak = t.ChallengePeakGroupConfig.filter((g) => hashOf(g.Title)).sort((a, b) => b.ID - a.ID)[0];
  if (peak) {
    const levels = by("ChallengePeakConfig", "ID");
    const ids = [...peak.PreLevelIDList, peak.BossLevelID];
    pending = {
      id: "anomaly-arbitration", name: "Anomaly Arbitration", cycle: text(peak.Title) || "Current cycle",
      window: { start: null, end: null },
      summary: "Three Knight stages, then the King. Each stage has its own debuff.",
      conditions: [{ label: "Debuffs", note: "Check each stage's debuff in game." }],
      stages: ids.map((id, i) => ({
        id: i === ids.length - 1 ? "king-in-check" : `knight-${i + 1}`,
        name: i === ids.length - 1 ? "King in Check" : `Knight ${i + 1}`,
        buff: "See the debuff in game",
        enemies: enemiesOf(levels.get(id)?.EventIDList || [], levels.get(id)?.DamageType),
      })).filter((s) => s.enemies.length),
    };
  }
  return { cycles, pending, missing: [...missing] };
}

const bare = (name) => name.replace(/\s*\([^)]*\)/g, "").toLowerCase();

/**
 * Adds feed cycles to the hand-written ones. When both have a cycle, buffs and
 * notes come from the hand-written one and dates from the feed. Enemies come
 * from the feed too, unless `notesFirst`. Each enemy's `source` says which won.
 */
export function mergeCycles(base, extra = [], notesFirst = false) {
  const same = (a, b) => a.id === b.id && a.cycle === b.cycle;
  const mark = (c, source) => ({ ...c, stages: c.stages.map((s) => ({ ...s, enemies: s.enemies.map((e) => ({ source, ...e })) })) });
  const merged = base.map((c) => {
    const live = extra.find((x) => same(x, c));
    if (!live) return mark(c, "notes");
    return {
      ...c,
      window: { start: live.window.start || c.window.start, end: live.window.end || c.window.end },
      stages: live.stages.map((s) => {
        const own = c.stages.find((x) => x.id === s.id);
        if (!own) return { ...s, enemies: s.enemies.map((e) => ({ ...e, source: "files" })) };
        if (notesFirst) return { ...own, enemies: own.enemies.map((e) => ({ ...e, source: "notes" })) };
        return { ...own, enemies: s.enemies.map((e) => {
          const known = own.enemies.find((x) => bare(x.name) === bare(e.name));
          if (!known) return { ...e, source: "files" };
          const note = e.note || (/recommended elements/.test(known.note || "") ? "" : known.note);
          return { id: known.id, name: known.name, weaknesses: e.weaknesses, verified: e.verified, source: "files", ...(e.pic || known.pic ? { pic: e.pic || known.pic } : {}), ...(note ? { note } : {}) };
        }) };
      }),
    };
  });
  return [...merged, ...extra.filter((x) => x.window.start && !base.some((c) => same(c, x))).map((c) => mark(c, "files"))];
}

async function get(path) {
  let res;
  try { res = await fetch(REPO + path, { cache: "no-cache" }); }
  catch { throw new Error("Could not reach GitHub. Check your connection and try again."); }
  if (!res.ok) throw new Error(`The data source returned status ${res.status} for ${path.split("/").pop()}.`);
  return res.text();
}

/** Looks up text hashes in the full English text file (about 24 MB to download). */
async function lookUp(hashes) {
  const all = await get("TextMap/TextMapEN.json");
  const found = {};
  for (const h of hashes) {
    const m = new RegExp(`"${h}":\\s*("(?:[^"\\\\]|\\\\.)*")`).exec(all);
    found[h] = m ? JSON.parse(m[1]) : "";
  }
  return found;
}

/** The cycles live now, and with `ahead`, those that start within that many days. */
function upTo(tables, names, serverNow, ahead) {
  const now = buildCycles(tables, names, serverNow), missing = new Set(now.missing), all = [...now.cycles];
  for (let d = 1; d <= ahead; d++) {
    const later = buildCycles(tables, names, serverNow + d * 86400000);
    later.missing.forEach((h) => missing.add(h));
    all.push(...later.cycles.filter((c) => !all.some((x) => x.id === c.id && x.window.start === c.window.start)));
  }
  return { ...now, cycles: all, missing: [...missing] };
}

/** Downloads the tables and returns { cycles, pending, names }. */
export async function fetchCycles(serverNow, { names = {}, onProgress = () => {}, ahead = 0 } = {}) {
  onProgress("Checking the community data…");
  const texts = await Promise.all(TABLES.map((n) => get(`ExcelOutput/${n}.json`)));
  let tables;
  try { tables = Object.fromEntries(TABLES.map((n, i) => [n, parseTable(texts[i])])); }
  catch { throw new Error("The data source sent a file the planner can't read."); }
  let known = { ...NAMES, ...names }, result;
  try {
    result = upTo(tables, known, serverNow, ahead);
    if (result.missing.length) {
      onProgress("New names found. Downloading the text file, about 24 MB…");
      names = { ...names, ...(await lookUp(result.missing)) };
      result = upTo(tables, { ...known, ...names }, serverNow, ahead);
    }
  } catch (err) {
    if (err instanceof TypeError) throw new Error("The community data changed shape, so this update can't be read.");
    throw err;
  }
  if (!result.cycles.length) throw new Error("The data source has no live cycle yet. Try again in a day or two.");
  return { cycles: result.cycles, pending: result.pending, names };
}
