// The player's UID for each game, kept only in this browser. Every import reads
// and writes them here, and Settings edits them.
const KEY = "squad-planner-uids:v1";
const store = () => { try { return globalThis.localStorage || null; } catch { return null; } };
const read = (box, key) => { try { return JSON.parse(box.getItem(key)); } catch { return null; } };

export const isUid = (uid) => /^\d{9,10}$/.test(String(uid ?? "").trim());

/** The saved UID for "hsr", "zzz" or "genshin", or "" when there is none. */
export const getUid = (gameId) => { const box = store(); return (box && read(box, KEY)?.[gameId]) || ""; };

/** Saves a UID, or clears it when `uid` is empty. Returns false, and saves nothing, when it isn't a UID. */
export function setUid(gameId, uid) {
  const box = store(), next = String(uid ?? "").trim();
  if (next && !isUid(next)) return false;
  const all = (box && read(box, KEY)) || {};
  if (next) all[gameId] = next; else delete all[gameId];
  try { box?.setItem(KEY, JSON.stringify(all)); } catch { /* storage unavailable */ }
  return true;
}

/** Moves UIDs that older versions kept with the squad and gacha data. Runs before either page loads. */
export function moveOldUids(box = store()) {
  if (!box) return;
  const all = read(box, KEY) || {}, squad = read(box, "squad-planner:v1"), gacha = read(box, "gacha-planner:v1");
  const take = (gameId, holder) => {
    if (!holder || !("uid" in holder)) return false;
    if (!all[gameId] && isUid(holder.uid)) all[gameId] = String(holder.uid).trim();
    delete holder.uid;
    return true;
  };
  try {
    const fromSquad = take("hsr", squad), fromGacha = Object.keys(gacha || {}).filter((id) => gacha[id] && typeof gacha[id] === "object" && take(id, gacha[id]));
    if (!fromSquad && !fromGacha.length) return;
    // Saved in the new place first, so a full disk can't lose one.
    box.setItem(KEY, JSON.stringify(all));
    if (fromSquad) box.setItem("squad-planner:v1", JSON.stringify(squad));
    if (fromGacha.length) box.setItem("gacha-planner:v1", JSON.stringify(gacha));
  } catch { /* storage unavailable */ }
}
moveOldUids();
