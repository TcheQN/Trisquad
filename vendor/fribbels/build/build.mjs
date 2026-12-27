// Bundles the damage engine of Fribbels' HSR Optimizer (MIT) into one browser module.
//   git clone https://github.com/fribbels/hsr-optimizer && (cd hsr-optimizer && npm install --ignore-scripts)
//   npm install esbuild && node build.mjs <path to hsr-optimizer> entry.ts ../engine.js
import { build } from "esbuild";
import { readFileSync, globSync } from "node:fs";
import { dirname, resolve, relative } from "node:path";
const [root, entry, outfile] = process.argv.slice(2).map((p) => resolve(p));
const levels = resolve(dirname(entry), "levels.ts");
// Vite's import.meta.glob, written out as plain imports.
const glob = { name: "glob", setup(b) {
  b.onLoad({ filter: /\.tsx?$/ }, ({ path }) => {
    let src = readFileSync(path, "utf8");
    // Mode bonuses that count for one kind of damage, such as "Basic ATK DMG +50%".
    if (path.endsWith("rotation/precomputeExtraCombatBuffs.ts")) {
      const at = "  const buffs = request.combatBuffs\n";
      if (!src.includes(at)) throw new Error("precomputeExtraCombatBuffs changed");
      return { loader: "ts", contents: src.replace(at, `  for (const b of (request as any).typedBuffs ?? []) x.buff(COMBAT_BUFF_KEY_TO_STAT_KEY[b.key] ?? (StatKey as any)[b.key], b.value, (b.damageType ? x.damageType(b.damageType) : x).targets(TargetTag.FullTeam).source(EXTRA_COMBAT_BUFF_SOURCE))\n${at}`) };
    }
    // Skill levels below the highest, see levels.ts.
    if (path.endsWith("lib/conditionals/conditionalUtils.ts")) {
      const from = src;
      src = src.replace(/\b(\w+): ability\((\d)\)/g, "$1: levelled('$1', $2)").replace(/\b(\w+): tripleAbility\(\)/g, "$1: levelledTwice('$1')");
      if (src === from || !src.includes("levelledTwice('elationSkill')")) throw new Error("conditionalUtils changed");
      return { loader: "ts", contents: `import { levelled, levelledTwice } from ${JSON.stringify(levels)}\n${src}` };
    }
    if (path.endsWith("resolver/characterConditionalsResolver.ts")) {
      const at = "return characterFn(request.characterEidolon, withContent, request.characterEx)";
      if (!src.includes(at)) throw new Error("characterConditionalsResolver changed");
      return { loader: "ts", contents: `import { asCharacter } from ${JSON.stringify(levels)}\n${src.replace(at, at.replace("characterFn(", "asCharacter(request.characterId, () => characterFn(") + ")")}` };
    }
    if (path.includes("node_modules") || !src.includes("import.meta.glob")) return;
    let n = 0; const head = [];
    src = src.replace(/import\.meta\.glob(?:<[^(]*>)?\(\s*'([^']+)'[^)]*\)/g, (_, pat) => {
      const files = globSync(resolve(dirname(path), pat)).filter((f) => !/\.test\.ts$/.test(f)).sort();
      return `{${files.map((f) => { const v = `__g${n++}`; let r = relative(dirname(path), f); if (!r.startsWith(".")) r = "./" + r; head.push(`import * as ${v} from ${JSON.stringify(r)}`); return `${JSON.stringify(r)}: ${v}`; }).join(",")}}`;
    });
    return { contents: head.join("\n") + "\n" + src, loader: path.endsWith("x") ? "tsx" : "ts" };
  });
} };
const r = await build({ entryPoints: [entry], outfile, bundle: true, minify: true, format: "esm", platform: "browser", target: "es2022", tsconfig: `${root}/tsconfig.json`,
  absWorkingDir: root, nodePaths: [`${root}/node_modules`], metafile: true, plugins: [glob], charset: "utf8", legalComments: "none",
  loader: { ".png": "empty", ".svg": "empty", ".css": "empty" }, define: { "process.env.NODE_ENV": '"production"' }, logLevel: "warning" });
console.log(outfile, r.metafile.outputs[Object.keys(r.metafile.outputs)[0]].bytes);
