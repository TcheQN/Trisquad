// What changed, for players. Newest first: add a new entry at the top.
//   date   the day it was published, YYYY-MM-DD. The page shows one patch note for each day, with all updates of that day in it.
//   title  the main change in a few words
//   items  one plain sentence each, about what a player can do or see now.
//          Text in **stars** is shown in bold. No names or data of real players.
export const CHANGES = [
  {
    date: "2026-12-29",
    title: "Ask your AI how to improve a character",
    items: [
      "**Press a character in your inventory, then Ask AI,** to ask your own Claude or ChatGPT how to improve them. The question has their level, weapon, gear and stats, what's recommended for them, and better pieces you already own.",
    ],
  },
  {
    date: "2026-12-29",
    title: "Your characters moved to the inventory",
    items: [
      "**Your characters are now in one place,** the characters tab of the inventory. HoYoLAB updates, the UID import and **Ask AI** moved there from the squad planner, and the squad planner links to it.",
      "**Press a character to see and try gear.** **Full details and upgrades** there opens their stats, the search for the best gear and the upgrades, as before.",
      "**Filter by role too,** and switch between their gear and pictures only. **Show characters I don't have** is above the list.",
    ],
  },
  {
    date: "2026-12-29",
    title: "Recommended gear in your inventory",
    items: [
      "**A 👍 marks recommended sets, main stats and substats.** You see it when you open a character in your inventory, and when you filter gear by who wears it. The character's page lists all of them, and pressing one shows the pieces you have.",
      "**Star Rail and Zenless show the game's own recommendations.** Genshin has none for most characters, so those come from players' builds.",
      "**Filter gear by the character who wears it,** with the new **Equipped by** list.",
      "**Never take from is now in your inventory too.** Press it on the characters tab, press everyone whose gear should stay with them, then **Done**. Gear swaps and the search for the best gear leave them alone.",
      "**Substats can be combined with OR and AND.** Press one once for OR, in blue, and twice for AND, in green. A piece needs every AND and at least one OR.",
      "**Slots, sets, weapons and stats show their icons,** and Worn by shows the character's picture.",
    ],
  },
  {
    date: "2026-12-29",
    title: "Your inventory in one place",
    items: [
      "**Inventory is a new page with everything you own:** characters, weapons, and relics, artifacts or Drive Discs, worn and spare. Filter by set, slot, main stat, substats, level and who wears it, and order by level, CRIT value or any substat.",
      "**Press a character to try other gear on them.** Pick a slot, search your inventory, and see how the damage and stats change. The planner lists what to swap in the game. For characters who mostly help the squad, it compares stats only.",
      "**A scanner's .json now brings spare weapons too,** if the scanner includes them.",
      "**Adding spare gear moved there,** with steps for making the .json with seven scanners.",
      "**The battle pass weapon pick moved there too,** from the gacha planner to the weapons tab.",
    ],
  },
  {
    date: "2026-12-29",
    title: "Ask your own AI",
    items: [
      "**Ask AI on each banner writes a short question for your own Claude or ChatGPT:** is it worth it, or should you skip? It says which related characters and weapons you have, how many rolls you have, your pity and your chance.",
      "**Can't decide between two?** Tick **Compare two options** there to ask, for example, if you should go for a character's E1 or for another character.",
      "**Ask AI under your characters asks what to invest in next,** with your main characters, squads and endgame results. For Star Rail it adds how much damage each upgrade gives.",
      "**You see the text and can change it first.** Nothing goes to an AI until you open one, and your UID and player name are never in it.",
    ],
  },
  {
    date: "2026-12-29",
    title: "Your whole bag at once",
    items: [
      "**A scanner's .json file can be imported,** so a bag with hundreds of artifacts, Drive Discs or relics comes in at once. Press **Import a scanner's .json**. It checks every piece, tells you what it can't use, and saves nothing until you say so.",
      "**Scanners are other people's tools.** HoYoverse hasn't said they're allowed, so using one is at your own risk. Screenshots still work without one.",
      "**Spheres and ropes from Star Rail screenshots were mixed up.** That's fixed, also for the ones you already saved.",
    ],
  },
  {
    date: "2026-12-27",
    title: "Spare Drive Discs and artifacts",
    items: [
      "**Drive Discs and artifacts nobody wears can be added from screenshots,** as Star Rail relics already could. Take the pictures yourself with the game in English, then press **Add from screenshots** under your characters. They're read in your browser, and you check each one before it's saved.",
      "**The searches for the best Drive Discs and artifacts use them.** Pick whether to use everything you have or only spare ones.",
    ],
  },
  {
    date: "2026-12-27",
    title: "Daily check-in box",
    items: [
      "**The HoYoLAB check-in pages of all three games are in one box, below the side menu.** Opening a page ticks that game for the day, and the ticks clear when the next check-in day starts. The planner can't see your HoYoLAB account, so untick a game if you didn't check in.",
    ],
  },
  {
    date: "2026-12-27",
    title: "Credits for the tools we use",
    items: [
      "**Tools used is a new page, below What's new.** It credits the projects and websites behind the damage formulas, data, pictures and guides, with links to each one.",
    ],
  },
  {
    date: "2026-12-27",
    title: "Zenless endgame results and events",
    items: [
      "**Shiyu Defense and Deadly Assault results come in from HoYoLAB,** with your rank, points, stars and the squads you used. Make the bookmark again first. The gacha planner then counts only the Polychrome you haven't earned yet.",
      "**No more false reminders.** Without a result for the current cycle, the planner now says so, and no longer says that you haven't done a mode.",
      "**Zenless events count with your real numbers.** The import also reads each event, how much Polychrome it gives and how much you've collected. The gacha planner uses that instead of an estimate.",
    ],
  },
  {
    date: "2026-12-27",
    title: "Damage for Sunbringer, Kafka and Robin",
    items: [
      "**Sunbringer, Kafka and Robin now have damage formulas,** so they count in the damage table, the W-Engine comparison and the Mindscape list. The Drive Disc search works for Sunbringer and Kafka.",
      "**Their W-Engines and two more Drive Disc sets count too:** Dragonfire Mirage, Requiem Araneae, Iridescent Starsong, Monument of the Star and Bloodwing Nocturne.",
      "**Pyrois's damage is lower than before.** Two of their hits were each counted with the damage of both.",
    ],
  },
  {
    date: "2026-12-27",
    title: "Best artifacts for Genshin",
    items: [
      "**Find the best artifacts for a character.** Their card tries the artifacts your characters wear and shows the mix with the most damage against the enemy you picked, and who wears each piece now. You can protect characters whose artifacts you never want to take.",
      "**Nobody is measured alone.** If a character isn't in your squad, their card uses their usual teammates and says who they are, for artifacts and weapons. Someone who fights off-field is judged by the squad's damage.",
      "**Artifact sets only count for characters who can trigger them.** A healing set no longer adds damage for someone who doesn't heal. This also changes the squad damage, weapon and Constellation numbers a little.",
      "**Artifacts of all your Genshin characters can come from HoYoLAB,** not only those on your showcase. Make the bookmark again first, then press **Read characters' artifacts** in its box.",
    ],
  },
  {
    date: "2026-12-27",
    title: "Protect a character's gear",
    items: [
      "**The search for the best relics, artifacts or Drive Discs can leave characters alone.** Pick them under “Never take from” on any character's card, or press “Never take from” on a piece in the result. It's remembered, for each game separately.",
    ],
  },
  {
    date: "2026-12-27",
    title: "Zenless gear is judged with a full squad",
    items: [
      "**Nobody is measured alone anymore.** If an agent isn't in your squad, their card now uses their usual teammates and says who they are, for Drive Discs, W-Engines and Mindscapes. If they are in your squad, it uses yours.",
      "**Better Drive Discs for Remielle and other Anomaly agents.** The search now looks for the most squad damage, because much of what they do shows up in their teammates' damage. For Remielle it no longer suggests CRIT sets.",
      "**Luminize damage now counts as Remielle's.** Astral Voice, Swing Jazz and Freedom Blues count for less than before, because their effects don't reach everyone all the time.",
    ],
  },
  {
    date: "2026-12-27",
    title: "Pull import fix",
    items: [
      "**Importing from the game finds your history in more cases,** and tells you what went wrong when it can't.",
    ],
  },
  {
    date: "2026-12-27",
    title: "Best Drive Discs for Zenless",
    items: [
      "**Find the best Drive Discs for an agent.** Their card tries the discs your agents wear and shows the mix with the most damage against the boss you picked, with their squad, and who wears each disc now.",
    ],
  },
  {
    date: "2026-12-27",
    title: "Next Zenless endgame cycles",
    items: [
      "**The next Deadly Assault and Shiyu Defense are ready.** The planner switches to the new bosses on January 1 and January 8, with their weaknesses, effects and damage bonuses.",
      "**Deadly Assault's buffs to pick now say what they do,** and you can count one of them in the damage estimate.",
      "**The Stagnant Aberrant in Deadly Assault is now also marked as weak to Electric.**",
    ],
  },
  {
    date: "2026-12-27",
    title: "Zenless import reads every agent",
    items: [
      "**The Zenless import from HoYoLAB no longer stops after one agent.** It now goes through your agents on one page, one press at a time, and asks HoYoLAB for much less. Make the bookmark again to get this.",
    ],
  },
  {
    date: "2026-12-27",
    title: "W-Engine comparison for Zenless",
    items: [
      "**The Zenless import from HoYoLAB reads all your agents.** It opened a wrong page for the list, and stopped after a few agents. Make the bookmark again to get this.",
      "**The HoYoLAB box shows what it's doing,** with a bar and a count, and it waits for slow pages.",
      "**Compare W-Engines on an agent's card.** It shows how much more or less damage each one would do for that agent with their own Drive Discs, starting with the ones you have.",
      "**See what each Mindscape adds.** The card lists the ones you don't have yet, and the gacha planner shows the gain for the W-Engines and agents on banners.",
      "**See which City Fund W-Engine to pick.** The gacha planner ranks all seven by what each adds for your agents, and tells you when a free one does as much.",
      "**Zenless damage estimates are faster**, and a W-Engine's effect now only counts for agents who can trigger it.",
      "**Shiyu Defense and Deadly Assault have their own icons** on the mode buttons.",
    ],
  },
  {
    date: "2026-12-27",
    title: "The Zenless squad planner",
    items: [
      "**Plan squads for Shiyu Defense and Deadly Assault.** You see each boss with its weaknesses and special conditions, squads that suit it, and a suggestion from the agents you own.",
      "**Damage estimates use your agents' real gear.** They count skills, Mindscapes, W-Engines, Drive Discs, squad buffs and the current endgame effects.",
      "**Import all your Zenless agents from HoYoLAB.** Make the bookmark again first, because the old one can't read Zenless.",
      "**Import your Zenless Zone Zero showcase by UID.** It brings in the agents on your in-game profile, with their Mindscapes, W-Engines and Drive Discs.",
      "**The gacha planner counts those agents and W-Engines** as ones you already have.",
    ],
  },
  {
    date: "2026-12-27",
    title: "Battle pass picks and your guarantee",
    items: [
      "**See which battle pass weapon to pick.** The gacha planner ranks the ones on the paid pass by what each adds for your characters, and tells you when a free weapon does as much. For Star Rail and Genshin.",
      "**Your guarantee is worked out for you.** The gacha planner reads from your history whether your next 5-star is guaranteed, and tells you why.",
    ],
  },
  {
    date: "2026-12-27",
    title: "Faster import from the game",
    items: [
      "**Importing from the game is faster.** After the first import, the next ones only read what's new.",
    ],
  },
  {
    date: "2026-12-27",
    title: "Genshin squads and pulls straight from the game",
    items: [
      "**Plan Genshin squads.** Spiral Abyss, Imaginarium Theater and Stygian Onslaught, with enemies, special conditions and suggested squads.",
      "**Import your Genshin showcase by UID,** with weapons and artifacts, to see damage estimates and compare weapons.",
      "**Import your pulls straight from the game.** Copy one line into PowerShell on Windows, then paste the result. It works for all three games, and you don't need to update StarDB first.",
      "**See what each Eidolon or Constellation adds.** Character pages list every one you don't have yet, with its estimated gain.",
      "**Silverdawn's gain is fixed.** The planner overrated some of the bows it was compared with, mainly Royal Bow, Blackcliff Warbow and Polar Star.",
      "The Genshin import from HoYoLAB says which characters it couldn't add, and why.",
      "Zenless W-Engines without an estimate link to a guide that compares them.",
    ],
  },
  {
    date: "2026-12-27",
    title: "Genshin battle records and weapon gains",
    items: [
      "**Import your Genshin battle records from HoYoLAB.** It reads Spiral Abyss, Imaginarium Theater and Stygian Onslaught, and your characters with Constellations and weapons. The gacha planner then counts only the primogems you have left.",
      "**Replace your bookmark once.** The old one can't read Genshin. Drag the new one from the HoYoLAB tab in Settings.",
      "**Stygian Onslaught** now counts with the other Genshin endgame modes in the gacha planner.",
      "**Banners show about how much damage a weapon or light cone adds** over what the character has equipped, including the first copy. Where there's no estimate, they say so.",
      "**Banners that have run before are marked Rerun,** with the version they first ran in. Weapons are marked on their own.",
    ],
  },
  {
    date: "2026-12-27",
    title: "Boss pictures and an easier HoYoLAB import",
    items: [
      "**An empty or old HoYoLAB copy now says what to do.** If you still have the bookmark called Squad Planner import, delete it and drag the new one from Settings.",
      "**Firefox is covered in the steps,** including the small Paste button it shows.",
      "**Sending to the planner works every time.** It used to fail from the second press. Your data is copied too, so you can paste it if the browser blocks the tab.",
      "**Enemies have pictures.**",
      "**The gacha planner counts each endgame mode on its reset dates.** For Star Rail it subtracts what your imported stars already earned.",
      "**Compare light cones** on a Star Rail character's page shows the one they wear and how much damage you'd gain or lose with each other one. Tick the ones you own.",
      "**Your gacha plan shows how many rolls you'd have left** after each target, in a typical, unlucky and worst case.",
      "**Each target in your gacha plan shows your pity,** how far soft and hard pity are, and a box for a Fate Point or a guarantee.",
      "**Banners show which characters and weapons you already have,** and what the next copy adds where there's an estimate.",
      "**\"Game files\" is now called Community game data.** It always came from a public copy online, never from the game on your PC.",
      "Your name and picture no longer overlap on medium-sized windows.",
    ],
  },
  {
    date: "2026-12-27",
    title: "HoYoLAB tab, backgrounds, upgrades and gacha graphs",
    items: [
      "**Character pages have a background.** Use the character's art or your own picture, then move, zoom and flip it, color the page to match, and add a caption and an art credit.",
      "**Your name and picture** show on each game's button and next to your UID in Settings.",
      "**Settings lists each game's sources,** with a link to the page and a button to fetch from it. **Import everything** runs them all with your saved UIDs.",
      "**A HoYoLAB tab in Settings** shows what was imported, when, and what's missing.",
      "**The HoYoLAB bookmark links to each page it needs** and says which are left. Delete the old bookmark and drag the new one from the HoYoLAB tab.",
      "**Suggested upgrades** on a Star Rail character's page compare light cones, levels and skills by how much damage they add.",
      "**The gacha planner has pictures and graphs.** Banners show their characters, and your history shows how your pulls went.",
      "**Projected rolls say where each roll comes from,** with links to the sources.",
      "**Endgame data comes with each version.** Upcoming cycles appear by themselves on the day they start.",
      "This page lists what changed.",
    ],
  },
  {
    date: "2026-12-27",
    title: "How to use",
    items: ["**How to use** in the menu shows the squad planner and the gacha planner step by step, with a made-up player. It never touches your own data."],
  },
  {
    date: "2026-12-27",
    title: "Real damage and best relics",
    items: [
      "**The damage estimate uses real skills,** eidolons, light cones, relic sets and squad buffs, with the formulas of Fribbels' HSR Optimizer.",
      "**Squad suggestions compare estimated damage** as well as how often other players use a squad.",
      "**Find the best relics** on a character's page searches the relics you own for the most damage.",
      "**Your UIDs are saved once** in Settings and used by every import.",
    ],
  },
  {
    date: "2026-12-27",
    title: "Gacha planner and relic screenshots",
    items: [
      "**The gacha planner** covers Star Rail, Genshin Impact and Zenless Zone Zero. It shows banners, the rolls you'll have, and your odds.",
      "**Roll history** comes from StarDB, a file, or the game itself on Windows when the planner runs on your own computer.",
      "**Spare relics** can be read from screenshots you take.",
    ],
  },
  {
    date: "2026-12-27",
    title: "First version",
    items: [
      "**Star Rail's endgame modes** with dates, enemies, weaknesses and special conditions.",
      "**Your characters** by hand, by UID, or from HoYoLAB with stats and relics.",
      "**Squads other players use,** suggestions from the characters you own, and alerts for modes you haven't finished.",
    ],
  },
];
