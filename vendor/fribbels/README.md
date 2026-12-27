# Damage engine

`engine.js` is the damage engine of [Fribbels' HSR Optimizer](https://github.com/fribbels/hsr-optimizer) (MIT, see LICENSE), commit d777202 of 23 December 2026: skill multipliers, eidolons, traces, light cones, relic sets, team buffs and each character's usual rotation. It also holds small parts of React, i18next and Zustand (all MIT), which that project uses.

The code is unchanged, with two additions: bonuses that count for one kind of damage, and skill levels below the highest (`build/levels.ts`). `build/entry.ts` is the planner's interface to it.

To update it for a new game version, follow the steps at the top of `build/build.mjs`, change the commit above, and run `node test/formulas.test.mjs` and `node test/upgrades.test.mjs`.
