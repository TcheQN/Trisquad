// Writes scripts/warp.ps1, wish.ps1 and signal.ps1 from src/gacha/game-link.js.
// The public site serves them at /warp, /wish and /signal.
// Run: node tools/build-scripts.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import { script } from "../src/gacha/game-link.js";
import { GENSHIN } from "../src/gacha/genshin.js";
import { HSR } from "../src/gacha/hsr.js";
import { ZZZ } from "../src/gacha/zzz.js";

const folder = new URL("../scripts/", import.meta.url);
mkdirSync(folder, { recursive: true });
for (const { history } of [HSR, GENSHIN, ZZZ]) writeFileSync(new URL(`${history.official.short}.ps1`, folder), `${script(history)}\n`);
