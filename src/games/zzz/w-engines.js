// What a banner W-Engine adds. The planner can't simulate Zenless yet, so there is
// no number, only a link to a guide that compares them. Prydwen's terms give a
// personal licence only, so its numbers must not be copied here.

const prydwen = (slug) => ({ name: "Prydwen", url: `https://www.prydwen.gg/zenless/characters/${slug}` });
/** The page of the agent each W-Engine was made for. */
const GUIDES = { 14160: prydwen("sunbringer"), 14166: prydwen("robin"), 14140: prydwen("alice") };

/** Answers like Star Rail's in ../hsr/copy-gains.js: { reason, source } while there is no estimate. Only W-Engines. */
export async function copyGains({ kind, id, owned = 0 }) {
  if (kind !== "weapon" || owned >= 5) return null;
  return { reason: "No estimate yet.", ...(GUIDES[id] && { source: GUIDES[id] }) };
}
