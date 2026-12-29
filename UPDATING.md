# Updating for a new game version

Do this when a game updates. Star Rail and Genshin Impact update about every six weeks. Zenless Zone Zero has its own schedule. Work from the top down.

## 1. Star Rail endgame

1. Run `node tools/update-cycles.mjs`. It writes the live and upcoming cycles to `src/games/hsr/cycles-shipped.js` and lists what it found. If it fails, the old file stays.
2. In `src/games/hsr/data.js`, add each new cycle's stage buffs and special conditions. The community data doesn't include them.
3. Add Anomaly Arbitration by hand in `data.js` when it changes. The community data gives no dates for it.
4. In `src/games/hsr/bonuses.js`, add the new cycle's bonuses and check the old ones still apply.
5. If a new boss has no picture, look at `icons.enemy` in `src/games/hsr/icons.js`, and add its number under `PIC` in `data.js` if you wrote it in by hand.

## 2. Star Rail characters and formulas

1. Update the damage engine as described in `vendor/fribbels/README.md`. Wait for Fribbels' optimizer to support the new version first.
2. Check that new characters show up with an icon, a path and a role in `src/games/hsr/people.js`, and new light cones and relic sets in `gear-names.js`.

## 3. Zenless

1. Run `node tools/update-zenless.mjs`. It writes the agents, W-Engines and Drive Disc sets, and stops with a message if the game added an attribute it doesn't know.
2. If it does, or there is a new specialty, add it to the script and to `elements` or `types` in `src/games/zzz/index.js`.
3. Update the endgame. A new cycle of one of the two modes starts every week, and players' squads for it are listed a few days later.
   - Run `node tools/update-zenless-endgame.mjs`. It writes dates, bosses, weaknesses and effects to `cycles-shipped.js`, often two weeks ahead, and prints what is left to do.
   - Add each new cycle's effects to `bonuses.js`, and its buffs to pick with `pick()`, named as in the game.
   - For the cycle that is live, compare the effects with its page on [zenlesscodes.com](https://zenlesscodes.com/endgame/). The data can be older than what players get. Write corrections in `FIXES` in `cycles.js`, not in the generated file.
   - Once squads are listed at the address in `squads.js`, add them for the live cycle. Check that they are for this cycle's bosses.
   - Run `test/zenless-endgame.test.mjs` and `test/zenless-planner.test.mjs`.
4. Update the damage engine as `vendor/genshin-optimizer/README.md` says, and add new agents to `rotations.js` and `teammates.js`. If that project doesn't have a new agent, W-Engine or set yet, the same page says how to add it from the game's own numbers.
5. If a new W-Engine's effect needs an element, an Ether Veil, an Aftershock or one agent, add it to `NEEDS` in `rotations.js`. Add new agents with an Ether Veil or Aftershocks to the lists above it. Add W-Engines that need no searches to `FREE` in `w-engines.js`.

Genshin Impact: a new artifact set whose effect not everyone can trigger needs a rule in `src/games/genshin/set-rules.js`. Add new characters to the lists there, and their usual teammates to `copy-gains.js`.

## 4. Gacha planner

For each game that updated, edit its file in `src/gacha/`: `hsr.js`, `genshin.js` or `zzz.js`.

1. Banners: names, dates, phase and picture number. Mark dates that aren't official.
   - Reruns: look up each character, light cone, weapon and W-Engine in a published banner history. If it had a banner before, set `rerun` to the version of the first one, such as `rerun: "4.5"`. Check weapons on their own, because one can be new when its character isn't. Don't use a player's pull history for this.
2. Income for the version, each entry with its source.
3. Characters added to the permanent pool, so they count as a lost 50/50.
4. Refresh `pictures-data.js` if there are new 5-star items or S-ranks.

5. Battle pass weapons, in `battle-pass.js` in the folders of Star Rail and Genshin, and `CITY_FUND` in `src/games/zzz/w-engines.js` for Zenless. Check `weapons` against the sources listed there, then update `checked`. The number of each weapon is in `gear-names.js`, or in `cones()` of the damage engine.
   - Star Rail, checked 2026-12-27: 17 light cones, two for each path and Today's Good Luck for Elation. The full lists are from versions 4.3 and 4.7, and nothing found says 4.8 added one.
   - Genshin Impact, checked 2026-12-27: 15 weapons, three for each type. Version 7.0 added the last five.
   - Zenless Zone Zero, checked 2026-12-27: 7 W-Engines, one for each specialty. Version 3.2 added the last one, Bloodmarrow Coffer.

## 5. Tell people

Add an entry at the top of `src/changelog.js`: the date, a short title, and one plain sentence for each change. Entries with the same date show as one patch note. Don't use names or data of real players.

If you used a new website or project, credit it in `src/credits.js`. Update the links there when a guide's page for the new version has another address.

## 6. Check

1. Run every file in `test/` with `node`.
2. Open the planner and look at each endgame mode, one character's page, and the gacha planner for each game.
3. Run both guides from **How to use**.

## 7. Publish

1. Copy the files to the planner's folder on the PC. Restart `start.bat` only if `server.ps1` changed, as it did for the Zenless agent import.
2. Look through the changes for names, UIDs and keys, because the repository is public. Then commit and push.
3. Build and publish the public site.
4. Open the public site and check that What's new shows the new entry.
