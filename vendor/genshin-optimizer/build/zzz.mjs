// Bundles the Zenless Zone Zero damage formulas of Genshin Optimizer (MIT) into one browser module.
//   Get https://github.com/frzyc/genshin-optimizer (no install needed), then:
//   npm install esbuild && node zzz.mjs <path to genshin-optimizer> ../zenless-engine.js
import { build } from "esbuild";
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const [root, outfile] = process.argv.slice(2).map((p) => resolve(p)), here = dirname(fileURLToPath(import.meta.url));
const paths = JSON.parse(readFileSync(`${root}/tsconfig.base.json`, "utf8")).compilerOptions.paths;
const plugin = { name: "genshin-optimizer", setup(b) {
  // The two files next to this one write "go:" for the project's own folder.
  b.onResolve({ filter: /^go:/ }, ({ path }) => { const p = `${root}/${path.slice(3)}`; return { path: existsSync(`${p}.ts`) ? `${p}.ts` : `${p}/index.ts` }; });
  b.onResolve({ filter: /^@genshin-optimizer\// }, ({ path }) => (paths[path] ? { path: resolve(root, paths[path][0]) } : null));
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
