// Bundles the Zenless Zone Zero damage formulas of Genshin Optimizer (MIT) into one browser module.
//   Get https://github.com/frzyc/genshin-optimizer (no install needed), then:
//   npm install esbuild && node zzz.mjs <path to genshin-optimizer> ../zenless-engine.js
import { build } from "esbuild";
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const [root, outfile] = process.argv.slice(2).map((p) => resolve(p)), here = dirname(fileURLToPath(import.meta.url));
const paths = JSON.parse(readFileSync(`${root}/tsconfig.base.json`, "utf8")).compilerOptions.paths;
// Drive Disc effects that Genshin Optimizer gives to everyone all the time, as they work on average in a fight.
const SHEETS = `${root}/libs/zzz/formula/src/data/disc/sheets`, FIXES = {
  // Only the agent who comes in with a Quick Assist gets the DMG, so one of three at a time.
  AstralVoice: [["percent(0.08)", "percent(0.08 / 3)"]],
  // It lasts 12 seconds after a Chain Attack or Ultimate, about half of a fight.
  SwingJazz: [["percent(0.15)", "percent(0.15 / 2)"]],
  // It lowers only the RES to the wearer's own attribute.
  FreedomBlues: [["enemyDebuff,", "enemyDebuff, teamBuff,"], ["enemyDebuff.common.anomBuildupRes_.add(\n      cmpGE(discCount, 4, exSpecialHit.ifOn(-0.2))\n    )",
    "(['physical', 'fire', 'ice', 'electric', 'ether', 'wind'] as const).map((el) => teamBuff.combat.anomBuildup_[el].add(cmpGE(discCount, 4, exSpecialHit.ifOn(cmpEq(own.char.attribute, el, 0.2)))))"], ["cmpGE }", "cmpEq, cmpGE }"]],
};
// Agents, W-Engines and sets that Genshin Optimizer doesn't have yet, see zzz-new.mjs and zzz-new.ts.
const NEW = JSON.parse(readFileSync(`${here}/zzz-new.json`, "utf8")), consts = `${root}/libs/zzz/consts/src`;
const names = (o) => Object.keys(o).map((k) => `'${k}',`).join("");
/** Adds to a list, right after the text that opens it. */
const adding = (file, ...lists) => { let text = readFileSync(file, "utf8"); for (const [open, more] of lists) { if (text.split(open).length !== 2) throw new Error(`${file} changed: ${open}`); text = text.replace(open, open + more); } return text; };
const ADDED = {
  "character.ts": [["export const allCharacterKeys = [", names(NEW.char)], ["export const allFactionKeys = [", "'UnknownRealm',"]],
  "wengine.ts": [["export const allWengineKeys = [", names(NEW.wengine)]],
  "disc.ts": [["export const allDiscSetKeys = [", names(NEW.disc)], ["  Partial<Record<PandoStatKey, number>>\n> = {", Object.entries(NEW.disc).map(([k, v]) => `${k}: ${JSON.stringify(v)},`).join("")]],
};
function fixed(name) {
  let text = readFileSync(`${SHEETS}/${name}.ts`, "utf8");
  for (const [from, to] of FIXES[name]) { if (text.split(from).length !== 2) throw new Error(`${name} changed: ${from}`); text = text.replace(from, to); }
  return text;
}
const plugin = { name: "genshin-optimizer", setup(b) {
  // The two files next to this one write "go:" for the project's own folder.
  b.onResolve({ filter: /^go:/ }, ({ path }) => { const p = `${root}/${path.slice(3)}`; return { path: existsSync(`${p}.ts`) ? `${p}.ts` : `${p}/index.ts` }; });
  b.onResolve({ filter: /^@genshin-optimizer\// }, ({ path }) => (paths[path] ? { path: resolve(root, paths[path][0]) } : null));
  b.onLoad({ filter: new RegExp(`/disc/sheets/(${Object.keys(FIXES).join("|")})\\.ts$`) }, ({ path }) => ({ contents: fixed(path.split("/").at(-1).slice(0, -3)), loader: "ts", resolveDir: SHEETS }));
  b.onLoad({ filter: /\/zzz\/consts\/src\/(character|wengine|disc)\.ts$/ }, ({ path }) => ({ contents: adding(path, ...ADDED[path.split("/").at(-1)]), loader: "ts", resolveDir: consts }));
  b.onLoad({ filter: /\/allStat_gen\.json$/ }, ({ path }) => { if (!path.includes("/zzz/")) return null; const all = JSON.parse(readFileSync(path, "utf8")); for (const k of ["char", "wengine"]) for (const n in NEW[k]) if (all[k][n]) throw new Error(`Genshin Optimizer has ${n} now, so drop it here`); return { contents: JSON.stringify({ ...all, char: { ...all.char, ...NEW.char }, wengine: { ...all.wengine, ...NEW.wengine } }), loader: "json" }; });
  // Other packages only pack files or draw the page.
  b.onResolve({ filter: /^[@a-z]/ }, ({ kind, path }) => (kind === "entry-point" || path.startsWith("@genshin-optimizer/") ? null : { path: "stand-in", namespace: "stand-in", sideEffects: false }));
  b.onLoad({ filter: /.*/, namespace: "stand-in" }, () => ({ contents: "module.exports = new Proxy({}, { get: () => () => null });", loader: "js" }));
} };
const r = await build({ entryPoints: [`${here}/zzz-entry.ts`], outfile, bundle: true, minify: true, format: "esm", platform: "browser", target: "es2022",
  plugins: [plugin], metafile: true, charset: "utf8", legalComments: "none", tsconfigRaw: { compilerOptions: { useDefineForClassFields: true } },
  define: { "process.env.NODE_ENV": '"production"', "process.env": "{}" }, logLevel: "warning" });
const out = Object.values(r.metafile.outputs)[0];
console.log(outfile, out.bytes);
if (process.env.SIZES) console.log(Object.entries(out.inputs).sort((a, b) => b[1].bytesInOutput - a[1].bytesInOutput).slice(0, 25).map(([k, v]) => `${v.bytesInOutput} ${k}`).join("\n"));
