// Genshin damage, and what a banner weapon adds, with made-up characters.
import assert from "node:assert/strict";
import { CHARACTERS } from "../src/games/genshin/people.js";
import { ROTATIONS } from "../src/games/genshin/rotations.js";
import * as formulas from "../src/games/genshin/formulas.js";
import { copyGains } from "../src/games/genshin/copy-gains.js";

await formulas.load();
const relics = [["HP", "4780"], ["ATK", "311"], ["ATK", "46.6%"], ["Cryo DMG", "46.6%"], ["CRIT DMG", "62.2%"]]
  .map((main, i) => ({ set: 15049, slot: i + 1, rarity: 5, level: 20, main, subs: i ? [] : [["CRIT Rate", "31.1%", 4]] }));
const holding = (id, rank) => ({ anastasya: { level: 90, eidolon: 0, gear: { weapon: { id, rank, level: 90 }, relics } } });
const pause = async () => {}, gains = (more) => copyGains({ kind: "weapon", id: "15517", wearer: "10000149", roster: {}, pause, ...more });

// Every character has a rotation the engine knows.
for (const c of CHARACTERS) assert.ok(ROTATIONS[c.key] && formulas.inputOf(c), c.id);

// Nothing imported: no single number, only what it depends on.
let r = await gains({});
assert.equal(r.rows, undefined);
assert.ok(r.others.length > 3 && r.others.every((x) => x.over && !x.over.includes("Silverdawn")));

// The equipped weapon at its refinement. The number is the squad estimate's own.
r = await gains({ roster: holding(15402, 3) });
assert.equal(r.equipped, true);
assert.match(r.over, / R3$/);
const find = (id) => CHARACTERS.find((c) => c.id === id), squad = ["odette", "danica", "mitya"].map((id, i) => ({ level: 90, eidolon: 0, ...find(id), slot: i + 1 }));
const total = (id, rank) => formulas.estimateSquad([{ ...holding(id, rank).anastasya, ...find("anastasya"), slot: 0 }, ...squad], { level: 100, res: {}, weaknesses: [] }).rows[0].total;
assert.ok(Math.abs(r.rows[0].change - (total(15517, 1) / total(15402, 3) - 1)) < 1e-9);

// A published estimate that differs makes a range, only at the refinement it is for.
const squire = async (rank) => (await gains({ roster: holding(15417, rank) })).rows[0];
assert.ok(Array.isArray((await squire(5)).change) && (await squire(5)).notes.length === 1);
assert.ok(Number.isFinite((await squire(1)).change) && !(await squire(1)).notes.length);

// More copies of an owned weapon: one row each, and always more damage.
r = await gains({ owned: 2, roster: holding(15517, 2) });
assert.deepEqual(r.rows.map((x) => x.copies), [3, 4, 5]);
assert.ok(r.rows.every((x, i) => x.change > (r.rows[i - 1]?.change || 0)));

assert.equal(await gains({ owned: 5 }), null);
assert.equal(await gains({ kind: "character" }), null);
assert.ok((await gains({ wearer: "10000147" })).reason, "a claymore user can't hold a bow");
console.log("Genshin gains: ok");
