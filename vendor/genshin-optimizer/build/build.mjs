// Bundles the damage formulas of Genshin Optimizer (MIT) into one browser module.
//   Get https://github.com/frzyc/genshin-optimizer (no install needed), then:
//   npm install esbuild && node build.mjs <path to genshin-optimizer> entry.ts ../engine.js
// Its formulas sit in the same files as its page components, so everything that only
// draws the page is replaced by a stand-in here.
import { build } from "esbuild";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

const [root, entry, outfile] = process.argv.slice(2).map((p) => resolve(p));
const paths = JSON.parse(readFileSync(`${root}/tsconfig.base.json`, "utf8")).compilerOptions.paths;
const PAGE_ONLY = /^(react|react-dom|react-i18next|i18next|@mui\/|@emotion\/|next)|^@genshin-optimizer\/(common\/(ui|svgicons|react-util|pipeline|localization|database|database-ui|img-util)|gi\/(ui|svgicons|assets|i18n|db|db-ui|dm|theme|localization|schema))(\/|$)|\.(png|webp|svg|s?css)$/;
const STAND_IN = `
const inert = () => new Proxy(function () {}, { get: (_, k) => k === "__esModule" ? false : k === Symbol.toPrimitive ? () => "" : k === "then" ? undefined : k === "prototype" ? {} : inert(), apply: () => null });
const known = { jsx: (type, props) => ({ props }), jsxs: (type, props) => ({ props }), Fragment: null };
module.exports = Object.create(new Proxy({}, { get: (_, k) => (k in known ? known[k] : k === "__esModule" ? false : inert()) }));`;

const plugin = { name: "genshin-optimizer", setup(b) {
  b.onResolve({ filter: /.*/ }, ({ path, kind }) => {
    if (kind === "entry-point") return;
    if (PAGE_ONLY.test(path)) return { path: "stand-in", namespace: "stand-in", sideEffects: false };
    const own = paths[path]?.[0];
    if (own) return { path: resolve(root, own) };
    // Other packages only pack files or draw the page.
    if (!/^[./]/.test(path)) return { path: "stand-in", namespace: "stand-in", sideEffects: false };
  });
  b.onLoad({ filter: /.*/, namespace: "stand-in" }, () => ({ contents: STAND_IN, loader: "js" }));
} };

const r = await build({ entryPoints: [entry], outfile, bundle: true, minify: true, format: "esm", platform: "browser", target: "es2022",
  absWorkingDir: root, plugins: [plugin], metafile: true, jsx: "automatic", charset: "utf8", legalComments: "none",
  tsconfigRaw: { compilerOptions: { jsx: "react-jsx", useDefineForClassFields: true } },
  define: { "process.env.NODE_ENV": '"production"', "process.env": "{}" }, logLevel: "warning" });
const out = Object.values(r.metafile.outputs)[0];
console.log(outfile, out.bytes);
if (process.env.SIZES) console.log(Object.entries(out.inputs).sort((a, b) => b[1].bytesInOutput - a[1].bytesInOutput).slice(0, 25).map(([k, v]) => `${v.bytesInOutput} ${k}`).join("\n"));
