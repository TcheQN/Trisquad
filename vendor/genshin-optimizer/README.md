# Genshin damage engine

`engine.js` holds the damage formulas of [Genshin Optimizer](https://github.com/frzyc/genshin-optimizer) by frzyc (MIT, see LICENSE), downloaded on 27 December 2026: talents, Constellations, weapons, artifact sets, team buffs and reactions for game version 7.3. The formulas are unchanged. Everything that only draws that project's page is left out.

It has no rotations. The planner's own are in `src/games/genshin/rotations.js`, and `src/games/genshin/formulas.js` turns saved gear into the engine's input. `build/entry.ts` is the interface between them.

To update it for a new game version:

1. Follow the steps at the top of `build/build.mjs`, and change the date and version above.
2. Add new characters to `src/games/genshin/rotations.js`.
3. Run `build/data.mjs` to write the character, weapon and artifact lists again.
4. Run `node test/genshin-gains.test.mjs`.
