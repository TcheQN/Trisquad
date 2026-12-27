// "Import everything" in Settings: each place the planner can read with a UID alone.
// HoYoLAB needs the player's own sign-in, so it has separate steps (import-ui.js).
import { getUid } from "./uids.js";

const enka = { site: "Enka.Network" }, stardb = { site: "StarDB" };
/** `page` is where the player can see the same data, and set it up when it isn't there yet. */
export const SOURCES = [
  { id: "showcase", gameId: "hsr", name: "Character showcase", from: "Up to 8 characters with light cones and relics. Your in-game showcase must be public.", ...enka, page: (uid) => `https://enka.network/hsr/${uid}` },
  { id: "rolls-hsr", gameId: "hsr", name: "Warp history", from: "Pity, guarantees and every warp you've saved on StarDB", ...stardb, page: (uid) => `https://stardb.gg/en/warp-tracker/${uid}`, setup: "https://stardb.gg/en/warp-import" },
  { id: "profile-zzz", gameId: "zzz", name: "Name and picture", from: "Your in-game name, level and profile picture", ...enka, page: (uid) => `https://enka.network/zzz/${uid}` },
  { id: "rolls-zzz", gameId: "zzz", name: "Signal history", from: "Pity, guarantees and every signal you've saved on StarDB", ...stardb, page: (uid) => `https://stardb.gg/en/zzz/signal-tracker/${uid}`, setup: "https://stardb.gg/en/zzz/signal-import" },
  { id: "showcase-genshin", gameId: "genshin", name: "Character showcase", from: "Up to 12 characters with weapons and artifacts. Turn on Show Character Details in your in-game profile.", ...enka, page: (uid) => `https://enka.network/u/${uid}` },
  { id: "rolls-genshin", gameId: "genshin", name: "Wish history", from: "Pity, guarantees and every wish you've saved on StarDB", ...stardb, page: () => "https://stardb.gg/en/genshin/wish-tracker", setup: "https://stardb.gg/en/genshin/wish-import" },
];

/** Characters whose saved gear has the game's own stats, which a showcase lacks. */
export const fullerThan = (found, roster, gameId = "hsr") => found.filter((f) => f.gear && roster[`${gameId}:${f.character.id}`]?.gear?.sheet);

/**
 * Imports one source. Answers { status, message } with status "done", "failed",
 * "no-uid", or "ask" when it would replace something better. An "ask" also has
 * `button`, what the player can press, and `go`, which does it and answers again.
 * `ctx`: { roster(), readShowcase(uid, gameId), addShowcase(result, gameId), rolls(), profile(gameId) } where
 * rolls() loads the gacha planner's importer.
 */
export async function importFrom(source, ctx) {
  const uid = getUid(source.gameId);
  if (!uid) return { status: "no-uid", message: "Add this game's UID first." };
  try {
    if (source.id.startsWith("profile-")) {
      let p;
      try { p = await ctx.profile(source.gameId); } catch { return { status: "failed", message: "Enka.Network has no public profile for this UID, or didn't answer. Check the UID, or try again later." }; }
      return { status: "done", message: `${p.name}${p.level ? `, level ${p.level}` : ""}.` };
    }
    if (source.id.startsWith("showcase")) {
      const r = await ctx.readShowcase(uid, source.gameId), better = fullerThan(r.found, ctx.roster(), source.gameId), add = async () => ({ status: "done", message: ctx.addShowcase(r, source.gameId) });
      if (!better.length) return await add();
      const n = better.length, all = r.found.length === n;
      return { status: "ask", go: add, button: `Replace ${n === 1 ? "it" : `those ${n}`} anyway`,
        message: `Nothing changed. You already have ${all ? (n === 1 ? "this character" : `all ${n} of these characters`) : `${n} of these ${r.found.length} characters`} from HoYoLAB, which also has their final stats. Your other characters stay either way.` };
    }
    const { importStarDb } = await ctx.rolls();
    const read = async (options) => {
      const r = await importStarDb(source.gameId, options);
      return r.status === "other-account" ? { status: "ask", message: r.message, button: "Replace the saved history", go: () => read({ replace: true }) } : { status: r.status, message: r.message };
    };
    return await read();
  } catch (err) { return { status: "failed", message: err?.message || "The import failed. Try again later." }; }
}
