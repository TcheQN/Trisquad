# Genshin damage engine

`engine.js` holds the damage formulas of [Genshin Optimizer](https://github.com/frzyc/genshin-optimizer) by frzyc (MIT, see LICENSE), downloaded on 27 December 2026: talents, Constellations, weapons, artifact sets, team buffs and reactions for game version 7.3. The formulas are unchanged. Everything that only draws that project's page is left out.

It has no rotations. The planner's own are in `src/games/genshin/rotations.js`, and `src/games/genshin/formulas.js` turns saved gear into the engine's input. `build/entry.ts` is the interface between them. `openSquad()` there works a squad through once with one member's artifacts left open, for trying many of them quickly.

To update it for a new game version:

1. Follow the steps at the top of `build/build.mjs`, and change the date and version above.
2. Add new characters to `src/games/genshin/rotations.js`.
3. Run `build/data.mjs` to write the character, weapon and artifact lists again.
4. Run `node test/genshin-gains.test.mjs`.

# Zenless damage engine

`zenless-engine.js` holds the same project's formulas for Zenless Zone Zero, version 3.4, downloaded on 27 December 2026. Its formulas are unchanged, except for three Drive Disc sets whose effects it gives to the whole squad all the time: Astral Voice, Swing Jazz and Freedom Blues. `FIXES` in `build/zzz.mjs` lists what changes and why. Eleven agents are empty templates there: Aria, Cissia, Nangong Yu, Norma, Promeia, Pyrois, Remielle, Sigrid, Starlight - Billy, Sunna and Velina. `build/zzz-kits.ts` holds this planner's own versions, written from the game's texts. `build/zzz-entry.ts` also has its own, faster way of working the formulas out. It gives the same results as the project's calculator, because it only shares numbers that don't depend on the hit. `openSquad()` there leaves one agent's Drive Discs open, for trying many of them quickly. Pyrois's Mindscape 6 is hidden in those texts and left out.

Kafka, Robin and Sunbringer aren't in it, nor are the W-Engines Dragonfire Mirage, Requiem Araneae and Iridescent Starsong, and the sets Monument of the Star and Bloodwing Nocturne.

To update it:

1. Download Genshin Optimizer and run `node build/zzz.mjs <its folder> zenless-engine.js`. It needs `esbuild`.
2. Drop a kit from `zzz-kits.ts` once the project has the agent, and add new agents to `src/games/zzz/rotations.js`.
3. Run `node test/zenless-planner.test.mjs`. It lists agents without a rotation.
