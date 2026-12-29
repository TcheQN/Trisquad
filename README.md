# Trisquad

An endgame squad planner and gacha planner for Honkai: Star Rail, Genshin Impact and Zenless Zone Zero.

**Open it: [trisquad.pages.dev](https://trisquad.pages.dev)**

Trisquad is an unofficial, non-commercial fan project. It is not affiliated with or endorsed by HoYoverse. Game names and art belong to HoYoverse.

## Features

| | Honkai: Star Rail | Genshin Impact | Zenless Zone Zero |
| --- | --- | --- | --- |
| Character import | Yes | Yes | Yes |
| Squad planner | Yes | Yes | Yes |
| Gacha planner | Yes | Yes | Yes |

**Squad planner (Star Rail)**

- Current endgame modes with dates, enemies, weaknesses and time left
- Roster by hand, by UID, or from HoYoLAB with your stars and squads
- Squads that players used on each stage, and suggestions from the characters you own
- Damage estimates from real skills, gear and squad buffs, with bonus flags
- A search for the best relics you own for a character
- Spare relics, artifacts and Drive Discs read from your screenshots or from a scanner's .json file, on your own computer

**Gacha planner (all three games)**

- Open and upcoming banners, with the rolls you'll have when each one closes
- Odds for the banners you plan, counting pity and guarantees
- Pull history from a UID, a file or the game, with statistics

New here? **How to use** in the menu shows each planner step by step, with a made-up player.

What you enter is saved only in your browser. A saved UID is sent to Enka.Network to show your in-game name and picture, and importing sends it to Enka.Network or StarDB.

## Run

```
python server.py
```

Use `python3` on Mac and Linux. On Windows you can double-click `start.bat` instead. It runs `server.ps1` with the PowerShell that comes with Windows, so there is nothing to install.

Open http://localhost:8000. Opening `index.html` directly from disk will not work, and other web servers cannot import by UID, because Enka blocks direct browser requests and `server.py` and `server.ps1` forward them.

## What it does

- Lists the current endgame modes (Memory of Chaos, Pure Fiction, Apocalyptic Shadow, Anomaly Arbitration) with their cycle dates and special conditions.
- Shows each enemy's weaknesses. Tap an element to correct one. Corrections are saved in the browser.
- Builds a 4-slot squad per stage from your roster, shows which weaknesses the squad covers, and can suggest a squad.
- Estimates the damage each squad member does in one rotation, from their real skills, eidolons, traces, light cone, relics and set effects, and the buffs of the squad. You can add extra buffs, Weakness Break and the number of enemies.
- Roster entry by hand, or by UID through Enka.Network.
- One saved UID per game, under **Settings > My UIDs and imports**. Every import uses it. Code: `src/uids.js`.
- The same page lists each game's sources, with a link and a **Fetch** button. **Import everything** runs them all. It asks before a showcase replaces characters that came from HoYoLAB with more detail. Code: `src/import-all.js`.
- The in-game name, level and picture behind each UID, on the game buttons and in Settings. The planner has no accounts. Enka.Network answers through the same local forwarding as the showcase, and a saved name is checked again about once a week. Code: `src/profiles.js`.
- Character pages have a background: the character's art or the player's own picture, which stays in the browser. Code: `src/card-art.js` and `src/card-art-ui.js`.
- **What's new** shows one patch note for each day, with that day's changes for players in it. Add yours at the top of `src/changelog.js`.
- **Tools used** credits the projects and websites behind the planner. The lists are in `src/credits.js`. `test/credits.test.mjs` fails when a file mentions a site that isn't there.
- **Daily check-in**, below the side menu, opens each game's HoYoLAB check-in page and ticks it for the day. The planner can't see a HoYoLAB account, so it goes by what the player opened or ticked. The day changes at midnight UTC+8. Addresses and dates: `src/checkin.js`.

- Adds bonus flags to the estimate. Under **Bonuses**, pick a bonus for the current mode and set its conditions. The panel says which characters it counts for and how much damage the bonuses add. Many bonuses target one kind of damage, and only that part of a rotation gets them.

## Damage formulas

Genshin has its own engine in `vendor/genshin-optimizer/engine.js`, about 2 MB, which loads the first time a squad or a weapon's gain needs it. Genshin Optimizer has no rotations, so `src/games/genshin/rotations.js` holds simplified ones written for this planner, and `reactions.js` guesses how often Swirl, Bloom, Lunar and similar reactions happen. Enemies, stages and suggested squads are written by hand in `cycles.js` and `squads.js` beside it, with their sources at the top, and need an update for each new cycle. `src/games/genshin/copy-gains.js` compares a banner weapon with the equipped one, rates each Constellation, and gives a range when published estimates differ from the engine's.

`vendor/fribbels/engine.js` is the damage engine of [Fribbels' HSR Optimizer](https://github.com/fribbels/hsr-optimizer) (MIT). It is about 1.1 MB and loads the first time a squad needs it. `src/games/hsr/formulas.js` turns the planner's saved gear into its input, and `vendor/fribbels/README.md` says how to update it for a new game version.

- The rotation is the optimizer's usual one for that character, against one main target. Most supports have none, so they show one Basic ATK, and their buffs count in the others' damage.
- Situational effects, such as stacks, are on as the optimizer sets them by default.
- Character, light cone, skill and stat trace levels count as the import gave them. Characters imported before skill levels were read count as maxed in skills and traces until the next import. Bonus abilities always count as unlocked. When a character's final stats are known from HoYoLAB, any remaining difference to them is corrected.
- A character without saved relics gets a rough guess from the numbers on their card (`damage.js`), and the table says so.
- **Suggest a squad** compares the estimated damage of the 12 likeliest squads. To compare characters it uses damage per turn, scaled by speed.

## Best relics

A character's card can search the relics you have for the mix with the most damage against the selected enemy, with their squad and bonuses. It covers damage dealers only, because a support's worth isn't its own damage. By default it keeps the current SPD and Energy Regen, which the damage of one rotation doesn't show, and leaves the relics of characters in this mode's squads alone.

Zenless has the same for Drive Discs. `openSquad()` in `vendor/genshin-optimizer/build/zzz-entry.ts` works the formulas through once with the discs left open, so that trying a mix takes about 0.1 ms instead of 100. The energy an agent has isn't in the damage there either, so the search keeps the current Energy Regen by default.

Genshin has the same for artifacts, with its own `openSquad()` in `vendor/genshin-optimizer/build/entry.ts`. The search keeps the current Energy Recharge by default.

Code: `src/best-relics-ui.js` (the card), `src/games/hsr/best-relics.js`, `src/games/zzz/best-discs.js` and `src/games/genshin/best-artifacts.js` (the searches). The search doesn't try every mix, so a slightly better one can exist. `test/best-relics.test.mjs`, `test/best-discs.test.mjs` and `test/best-artifacts.test.mjs` compare them with trying everything on small collections.

## Zenless

The damage engine is `vendor/genshin-optimizer/zenless-engine.js`, about 2 MB, from the same project as Genshin's. It loads the first time a squad needs it. Eleven newer agents are empty in that project and three are missing, so their kits are the planner's own, in `zzz-kits.ts` and `zzz-new.ts` in `vendor/genshin-optimizer/build/`.

- `src/games/zzz/rotations.js` holds a simplified round of about 40 seconds for each agent, and `formulas.js` turns it into damage. How often Attribute Anomalies, Disorder, Vortex and Abloom happen is worked out from the buildup, and is a rough guess.
- Sunbringer's Emberburst, and what Kafka does to Shock and Disorder, depend on the whole squad's damage, so they are in `formulas.js`. If the formulas miss a new agent, W-Engine or set, the damage table and the W-Engine comparison name it.
- Dates, bosses, weaknesses and effects of both endgame modes come from Nanoka's copy of the game's data. `node tools/update-zenless-endgame.mjs` writes them to `cycles-shipped.js`, often two weeks ahead, and the planner switches on the day. Damage bonuses (`bonuses.js`) and suggested squads (`squads.js`) are written by hand. The steps are in `UPDATING.md`. A cycle that isn't written down shows empty enemies.
- Without a listed squad that fits, **Suggest a squad** tries teammates for the best damage dealers and keeps the mix with the most estimated damage. Code: `buildSquad` in `src/suggest.js`.
- HoYoLAB brings every agent, but gear is on each agent's own page, so the bookmark opens one agent's page and presses the other agents' pictures there, one after another. Changing the address for each agent doesn't work: the site checks the account first and loads nothing between two agents. The same import reads the live Shiyu Defense (Fifth Frontier rank and points) and Deadly Assault (stars, Adversity's too) with the squads used. A mode counts as done when no Polychrome is left: S in Shiyu Defense, six stars in Deadly Assault. The rates and their source are in `records.js`. It also reads current events with their Polychrome, collected and in all. The gacha planner counts what's left of them instead of the entries marked `event` in `src/gacha/zzz.js`. Code: `src/gacha/events.js`.
- Public showcases come from Enka.Network, with W-Engines, Drive Discs and skill levels. Code: `src/games/zzz/enka.js` and `gear.js`, which works out Drive Disc values with the formulas in Enka's API-docs.
- `people.js`, `gear-names.js` and `art.js` in that folder are generated. Run `node tools/update-zenless.mjs` after a new version.
- The local servers and the public site's worker must forward Zenless without `?info`, which leaves the agents out.

## Upgrades

**Suggest upgrades** on a character's card ranks what would add the most damage against the selected enemy: levels, skills, stat traces and relic levels. For a support, it measures the damage of the squad's damage dealers. It names skills that add nothing.

Above that, the card lists every Eidolon or Constellation the player doesn't have, with its gain over now and over the one before. The numbers come from the game's `copyGains`, as on the gacha planner's banners, so they don't depend on the enemy or squad picked.

- `src/games/hsr/eidolons.js` says which Eidolons also give energy, speed, healing and so on, which the number leaves out. Run `node tools/update-eidolons.mjs` after a new version. It finds them by words in the game's descriptions, so read the result.
- HoYoLAB doesn't say whether its skill levels include the ones from eidolons. `levelsIncludeEidolons` in `gear.js` works it out from the whole import.

Code: `src/upgrades-ui.js` (the card), `src/games/hsr/upgrades.js` (the list), `upgradeBench` in `formulas.js`, and `vendor/fribbels/build/levels.ts` (skill levels in the engine).

## Light cone comparison

**Compare light cones** on a character's card shows the equipped light cone and how much more or less damage each other one would do, at the superimposition the player has. The numbers come from the damage engine. Prydwen's terms don't allow copying its data in bulk, so the card only links to its guide.

- Imports list only the light cones someone wears. Players tick the others under **I have it**, saved as `bag`.
- `src/weapons-ui.js` is the card for every game and documents what a game provides. `src/games/hsr/weapons.js` is Star Rail's part, and its `sourceOf` decides where a light cone comes from.
- `src/games/hsr/copy-gains.js` gives the gacha planner the gain from another copy of a character or light cone. A first light cone is compared with the one the banner's character wears.
- `src/games/zzz/w-engines.js` and `copy-gains.js` do the same for Zenless W-Engines and Mindscapes. Only W-Engines of the agent's specialty are compared. `NEEDS` in `rotations.js` lists effects that only some agents can set off, such as those that need an Ether Veil. W-Engines without formulas link to Prydwen's guide instead.

## Ask AI

**Ask AI** writes a short question from what the player has saved, and opens their own Claude or ChatGPT with it. The planner has no AI of its own, needs no key and sends nothing itself.

- On a banner in the gacha planner, it asks if the banner is worth it or if they should skip. It lists the banner's copies they have, usual teammates, similar characters, weapons, rolls, pity and the chance of getting it. **Compare two options** there asks which of two items to roll for, each up to the copy the player picks.
- On the characters tab of the inventory, it asks what to invest in next, with the main characters, squads and endgame results. For Star Rail it adds what `upgrades.js` found.
- On a character in the inventory, it asks how to improve them, with their level, weapon, gear, stats, what `recommended.js` lists, and the best swap of each slot from what the player owns. Code: `ask()` in `src/gear-swap.js`.
- The question never has a UID or a player name. `test/ask-ai.test.mjs` checks that.
- Claude and ChatGPT fill in a question from `?q=` in the address, but don't promise it. So it's also copied, and one too long for an address is only copied.

Code: `src/ask-ai.js` (the text and the links) and `src/ask-ai-ui.js` (the window).

## Battle pass pick

The weapons tab of the inventory page ranks the weapons on the paid battle pass by what each adds for the player's characters. A pick counts by its gain over the better of what the character wears and the best weapon they could get without paying, so the pass isn't recommended when something free does as much. Characters outside the player's squads and endgame records count half.

Code: `src/battle-pass-ui.js` (the panel), `src/battle-pass.js` (the ranking, and what a game provides), and `battle-pass.js` in each game's folder (the weapon list and the measuring).

## Bonus flags

The definitions are in `src/games/<game>/bonuses.js`, with their sources, and `src/bonuses.js` documents the shape. A bonus is offered only in its modes and until its end date, so add new ones when a cycle changes.

Stellar-Conduct is a Genshin reaction. Its conditions and formula are in `src/games/genshin/`, and it appears in the app once Genshin is marked ready.

## Pages and menus

The top menu and the side menu both list the pages in `src/pages.js`. Add a page there and it shows in both. The comment in that file explains the shape. The logo is `logo.svg`.

## The guide

**How to use** walks through the real page with a made-up player and presses the buttons itself. New visitors get an offer to start it until they answer or save something.

- It opens the planner with `?guide=squad` or `?guide=gacha`. `src/guide-mode.js` then replaces `localStorage` with a temporary one for that page, before anything reads it. So the guide never sees or changes the player's data. Keep it as the first import in `app.js`.
- The steps and their text are at the top of `src/guide.js`. When you move or rename a part of the page, check the step that points at it.
- The made-up player is in `src/guide-sample.js`. Never put a real account's data there.

## Characters, squads and settings

- The characters tab of the **Inventory** shows every character with the game's icons, and filters by name, rarity, element, path and role. Open a character to see final stats, light cone and relics. The lists are in `src/games/hsr/people.js` and `gear-names.js`.
- **Squads from Prydwen** lists the squads players used on the selected stage. The data is [MocDataProcessed](https://huggingface.co/datasets/LvlUrArti/MocDataProcessed) by LvlUrArti, the source of Prydwen's endgame pages. Please keep the credit. It can lag behind a new cycle, and the planner says so when it does. The planner saves a copy in the browser and looks for a newer one once a day.
- **Suggest a squad** rates each listed squad you can build by how many players use it, its results, the enemy's weaknesses, how ready your characters are and the damage they would do. It can replace one character with another of the same role. Characters in your other squads for the mode are left out. The code is in `src/suggest.js`.
- **Settings** holds your server, how many squads to list, and the order of the enemy data sources.

## Inventory

**Inventory** lists every character, weapon and relic, artifact or Drive Disc the player has, worn and spare, with filters and an order. Worn gear comes from the imported characters. Spare gear is what was added from screenshots or a scanner's file, in `state.relics` and `state.weapons`. A piece in both counts once.

The characters tab is also where characters are brought in: HoYoLAB, a UID, or by hand with **Show characters I don't have**. That box comes from `importsHtml()` in `src/roster-ui.js`. The squad planner only links there, or shows it as the first step when there are no characters yet. `state.faces` keeps whether the list shows pictures only.

Pressing a character opens the gear screen, and **Full details and upgrades** there opens the character card. The player picks a slot, searches the inventory and tries pieces on. Each one shows how the damage changes, with the same formulas as the search for the best gear. The planner can't change the game, so this only makes a plan, saved in `state.tryOn` apart from the worn gear. Once an import shows a planned piece as worn, it leaves the plan.

The thumbs up marks what is recommended for a character: `src/recommended-data.js`, written by `node tools/update-recommended.mjs`. Run it after a new version of a game. Star Rail and Zenless recommend gear in the game, and the script reads that from Nanoka. For Genshin, stats come from miao-plugin's build weights and sets from a list in the script, so add new characters there. A character without data gets no marks.

**Never take from** on the characters tab picks the characters whose gear is left alone, in `state.kept`. The search for the best gear uses the same list.

Code: `src/inventory.js` (what is listed, filters and orders), `src/inventory-ui.js` (the page), `src/gear-swap.js` (the gear screen) and `src/weapon-list.js` (weapons by number, and those in a scanner's file). `test/inventory.test.mjs` checks them.

## Spare relics, artifacts and Drive Discs

These are added on the inventory page.

HoYoLAB lists only the gear characters wear. **Add relics from screenshots**, and the same button for artifacts and Drive Discs, reads the others from pictures the player takes. The pictures stay in the browser. The player checks each reading before it is saved. Relics can also be downloaded in the format Fribbels' optimizer imports. The searches for the best gear include what was saved.

It must stay that way: no automatic clicking, no capturing the game's screen, and no reading of the game's memory, files or traffic. The case for this tool being acceptable under HoYoverse's rules rests on that.

Each number is read several times, and only a value the game can show counts. When the level, the main stat and the upgrades don't fit together, the piece is marked for a fix instead of guessed. The game must be in English, with the relic screen, the Genshin bag or character screen, or the Zenless storage open.

Code: `src/relics-ui.js` (the panel), `src/relic-scan-ui.js` (window), `src/relic-ocr.js` (reading a picture, with one reader for each game's panel), `src/scan-text.js` (comparing misread names). Checking the text: `src/games/hsr/relic-scan.js`, `src/games/genshin/artifact-scan.js` and `src/games/zzz/disc-scan.js`. Artifact names and values are in `src/games/genshin/artifact-scan-data.js`, which `vendor/genshin-optimizer/build/data.mjs` writes. Drive Disc names come from `gear-names.js`. `vendor/tesseract/` is the text recognition library, about 8 MB, and it loads only when used.

**Import a scanner's .json** takes a whole bag at once, from a file another tool made: GOOD for Genshin (Irminsul, AdeptiScanner, Inventory Kamera), ZOD for Zenless (Ch3rryScanner, ZZZ Archiver) and the HSR-Scanner format for Star Rail (HSR-Scanner, Reliquary Archiver). The planner includes none of these tools. They move the mouse or read the game's network traffic, HoYoverse has not said they are allowed, and the page tells players so. Every piece goes through the same checks as a screenshot. Pieces a character wears are left out unless the player wants them, because HoYoLAB brings those in. Weapons come along when the file has them, and replace those of the last file. The steps for making the file are in `src/scanners.js` and come from each tool's own instructions. Code: `src/gear-file.js`, and `fromFile` in each game's reader. `test/gear-file.test.mjs` checks it.

## Dates, alerts and new data

The strip under each mode card shows your result and the time left on your server. Point at the time to see the dates. The panel below warns you about live modes that aren't marked done. The warning turns stronger in the last three days. Alerts show only while the planner is open.

- Each version ships with the live and upcoming cycles, in `src/games/hsr/cycles-shipped.js`. `tools/update-cycles.mjs` writes it. See [UPDATING.md](UPDATING.md).
- **Check for new data** shows only when the planner runs on your own computer. It downloads the live cycles from [TurnBasedGameData](https://github.com/DimbreathBot/TurnBasedGameData), a public copy of the game's data that the community keeps online and republishes after each game update. It brings dates, enemies and weaknesses. A new cycle's names can need one extra download of about 24 MB. Stage buff choices and bonus flags are not included, so add those by hand in `data.js` and `bonuses.js`.
- It gives no dates for Anomaly Arbitration. They come from HoYoLAB when you import.
- **Import from HoYoLAB** reads your stars, the squads you used, and your characters with light cones and relics. You sign in on HoYoLAB itself, and a bookmark reads only those from the pages you open and sends them to the planner when you press the button. You can also paste a saved response. The planner shows what it found, and nothing changes until you confirm. The planner never sees your login. A mode counts as done at full regular stars (36 in Memory of Chaos, 12 in the others). You can also tick a mode yourself.

- The bookmark's box links to each HoYoLAB page it needs and says which are left. On another site it offers to open the right page. The addresses are in `src/hoyolab-pages.js` and hold nothing about an account. Raise `BOOKMARK` there when people need to make the bookmark again.
- Genshin's records come in with the same bookmark, from its own page: Spiral Abyss, Imaginarium Theater, Stygian Onslaught, and characters with Constellations and weapons. Artifacts and talents are in each character's details, which HoYoLAB loads one at a time. **Read characters' artifacts** in the bookmark's box presses the characters' pictures on the site's first page one after another, from the highest level down to 40, and the rest only when asked. It waits between them and stops when HoYoLAB refuses. The UID and name in its answers are left out. Code: `src/games/genshin/records.js`.
- Primogems earned follow from the records: stars on Abyss floors 9 to 12, acts and Arcana Challenges in the Theater, and the solo difficulty in Stygian Onslaught. The rates and their sources are at the top of that file. Stygian's dates are in `src/games/genshin/cycles.js` and need an entry for each version.
- **Settings > My UIDs and imports > HoYoLAB** shows what came in, when, and what is missing. Code: `src/hoyolab-status.js`.

None of this is read from the game installed on your computer.

Code: `src/endgame.js` (dates and alerts), `src/endgame-ui.js` (cards and alerts), `src/import-ui.js` (import window), `src/hoyolab-capture.js` (the bookmark), `src/games/hsr/feed.js` (updates), `src/games/hsr/records.js` (HoYoLAB import).

## Gacha planner

Shows open and upcoming banners, projects how many rolls you'll have when each one closes, and gives the odds for the banners you plan. Your savings and plan stay in the browser under their own key. It covers Star Rail, Genshin Impact and Zenless Zone Zero.

- **Import** fills in pity and guarantees and shows statistics. It reads a public history from [StarDB](https://stardb.gg) by UID, or a file: Paimon.moe's data export (Genshin), UIGF or SRGF. The UID goes to stardb.gg and nowhere else, and files stay in the browser. Pull times and top items are kept in this browser so a later import can be added without duplicates. Code: `src/gacha/history.js`. The items that count as a lost 50/50 are listed in each game's file and need a new line when the permanent pool grows.
- **Import from the game** (Windows) reads what the in-game history still shows. The player pastes one line into PowerShell, such as `iwr -useb https://trisquad.pages.dev/warp | iex`. The script finds the history link in the game's own browser cache, asks HoYoverse for the pulls, and copies only the finished list, which the player pastes into the planner. It looks in every place the logs name and tries every key it finds, because the caches also keep expired ones. "No history link found" and "HoYoverse refused the history links" are separate messages, so a report shows which one happened. When a history is already saved, the line starts with the time of the last saved pull of each banner type (`command()`), and the script stops there instead of reading everything again. The link holds a temporary key that must never leave the PC except to HoYoverse, so don't add it to what is copied, and don't add a proxy. HoYoverse hasn't approved this, and its terms restrict copying data from its services. Code: `script()` in `src/gacha/game-link.js`; addresses and log paths are under `official` in each game's file. After a change there, run `node tools/build-scripts.mjs`, which writes `scripts/warp.ps1`, `wish.ps1` and `signal.ps1`. The public site serves them at `/warp`, `/wish` and `/signal`.
- `src/gacha/genshin-items.js` holds item names from Paimon.moe (MIT).
- Banners, pull rules and income are in `src/gacha/hsr.js`, `genshin.js` and `zzz.js`, with sources. Update those files each version: that copy lists banners without dates, so **Check for new data** can't fill them in. You can also add a banner on the page.
- Banners marked "Dates not official" use community dates.
- **Pictures:** each banner item's `pic` is its number in the game. `src/gacha/pictures.js` turns it into an address: the Star Rail repositories in `src/games/hsr/icons.js`, or Enka.Network for the other two. `pictures-data.js` is generated from Enka's API-docs and needs a refresh when new 5-star items come out. Items without a picture show their initials.
- **Projected rolls** list where each roll comes from. Every income entry has a `src` that names a link in the same file's `sources`. Amounts for later versions are guesses and say so.
- **Endgame modes** are counted per mode on their reset dates, see `modes` in each game's file and `src/gacha/endgame.js`. For Star Rail, the page reads the squad planner's saved battle records (`done`) without changing them. The current cycle pays the full reward minus what the imported stars earned. A "Done" mark without a record, or below full stars, leaves nothing. Later cycles use the player's best result. Two readings to confirm: HoYoLAB's extra star is taken as the Prismatic Star, and resets are assumed to stay 42 days apart.
- **What you already have** is counted in `src/gacha/owned.js`, from the imported characters and the pull history, whichever shows more. The player can correct it. A goal in the plan is a total, so only missing copies cost rolls.
- **Gains from another copy** come through `src/gacha/gains.js`: the game's `copyGains()` where there is one, or the sourced list in `src/games/genshin/constellations.js`. A weapon's first copy is compared with what the banner's character has equipped. Without an estimate, the card says so.
- **Starting pity** can be corrected in each planned target. It is the same value as under What you have.
- **The guarantee** is read from the newest top item in the history (`guarantee()` in `src/gacha/saved.js`), and the page says why. `sure` in the saved data holds only what the player set: a correction, which lasts until the history has a newer top item, or the checkbox that shows when there is no history. A Fate Point is always a checkbox, because the history doesn't show which weapon the player picked.
- **What's left** after each planned target comes from `leftovers()` in `src/gacha/math.js`: the rolls had by the closing date minus what half the runs, nine in ten and all of them need.
- **Graphs** are in `src/gacha/charts.js`. Saved data and `importStarDb(gameId)`, which Settings can call, are in `src/gacha/saved.js`.
- Odds come from 20,000 simulated runs in `src/gacha/math.js`. HoYoverse publishes the base rate, average rate and hard pity. Where the rate starts climbing is a community measurement.
- To add a game, write a file shaped like `hsr.js` and list it in `DATA` in `src/gacha/page.js`.

## Sources and credits

Included in this repository:

| What | Used for | Licence |
| --- | --- | --- |
| [Fribbels' HSR Optimizer](https://github.com/fribbels/hsr-optimizer) | Damage engine, and character, light cone and relic names | MIT, `vendor/fribbels/LICENSE` |
| React, i18next and Zustand | Small parts inside the damage engine | MIT |
| [tesseract.js](https://github.com/naptha/tesseract.js) and [tesseract.js-core](https://github.com/naptha/tesseract.js-core), with the English model | Reading screenshots of relics, artifacts and Drive Discs | Apache-2.0, in `vendor/tesseract/` |
| [MocStats](https://github.com/LvlUrArti/MocStats) by LvlUrArti | Character roles and names | MIT, `hosting/lic/mocstats.txt` |
| [Genshin Optimizer](https://github.com/frzyc/genshin-optimizer) by frzyc, with skill numbers from [Enka's API docs](https://github.com/EnkaNetwork/API-docs) | Genshin damage formulas, and character, weapon and artifact lists | MIT, `vendor/genshin-optimizer/LICENSE` |
| Genshin Optimizer's Zenless icons, with names and numbers from Enka's API docs | Zenless attribute and stat icons, and agent, W-Engine and Drive Disc lists | MIT, `vendor/genshin-optimizer/LICENSE` |
| [Paimon.moe](https://github.com/MadeBaruna/paimon-moe) by Made Baruna | Genshin item names | MIT, `hosting/lic/paimon.txt` |
| [TurnBasedGameData](https://github.com/DimbreathBot/TurnBasedGameData) | English enemy and stage names from the game's text files | Game text belongs to HoYoverse |

Loaded or contacted while you use the planner:

| What | Used for |
| --- | --- |
| [MocDataProcessed](https://huggingface.co/datasets/LvlUrArti/MocDataProcessed) by LvlUrArti (MIT), the data behind [Prydwen](https://www.prydwen.gg/star-rail/memory-of-chaos)'s endgame pages | Squads players used |
| [TurnBasedGameData](https://github.com/DimbreathBot/TurnBasedGameData) | New cycles, enemies and weaknesses |
| [Enka.Network](https://enka.network) | Characters by UID for all three games, in-game names and profile pictures for all three games, and banner pictures for Genshin Impact and Zenless Zone Zero |
| [StarDB](https://stardb.gg) | Pull history by UID |
| HoYoLAB and HoYoverse's pull history address | Imports you start yourself |
| HSR Optimizer and [StarRailRes](https://github.com/Mar-7th/StarRailRes) (AGPL-3.0) | Star Rail icons and art, and StarRailRes data for UID imports |
| [StarRailTextures](https://github.com/umaichanuwu/StarRailTextures) and [Nanoka](https://nanoka.cc) | Star Rail enemy pictures |
| Nanoka | Zenless endgame dates, bosses and effects (copied into the planner, not loaded) |
| Nanoka and [Project Yatta](https://gi.yatta.moe) | Genshin enemy pictures and endgame mode badges |
| Apple's App Store | Game icons |
| Google Fonts | Bricolage Grotesque, IBM Plex Sans and IBM Plex Mono |

Cycle notes, bonus values, banner dates and income come from community guides. Each data file lists its own at the top: `src/games/hsr/data.js`, `src/games/hsr/bonuses.js`, `src/games/genshin/bonuses.js`, and `hsr.js`, `genshin.js` and `zzz.js` in `src/gacha/`.

## Licence

Trisquad's own code is under the MIT licence, in `LICENSE`. The projects listed above keep their own licences. Game names, text and art belong to HoYoverse and aren't covered.

## Known limits

- Bonus values come from community guides. Check them against the game.

- Cycle data in `src/games/hsr/data.js` comes from community write-ups. Entries marked "verify in game" are unconfirmed. If an enemy has no weaknesses set, enter them from the game.
- UID import brings in the characters in the public showcase, with light cones, relics and eidolons.
- The game images load from Apple's App Store servers. Characters, elements, relics and mode icons load from two community repositories, listed in `src/games/hsr/icons.js`. Anomaly Arbitration uses a stand-in icon.

## Adding another game

Create `src/games/<game>/` with data and a damage module, then register it in `src/games/index.js` with the same shape as `hsr`: `elements`, `characters`, `modes`, `roleOf`, `typeOf`, `estimateSquad`, `importRoster`, `bonuses`, `dmgTypes`, `defaults`, `squadSize`.

## Tests

```
node test/damage.test.mjs
node test/formulas.test.mjs
node test/best-relics.test.mjs
node test/gear-file.test.mjs
node test/inventory.test.mjs
node test/best-discs.test.mjs
node test/best-artifacts.test.mjs
node test/genshin-details.test.mjs
node test/upgrades.test.mjs
node test/weapons.test.mjs
node test/copy-gains.test.mjs
node test/bonuses.test.mjs
node test/cycles.test.mjs
node test/enka.test.mjs
node test/endgame.test.mjs
node test/planner.test.mjs
node test/relic-scan.test.mjs
node test/gear-scan.test.mjs
node test/gacha.test.mjs
node test/uids.test.mjs
node test/guide.test.mjs
node test/credits.test.mjs
```
