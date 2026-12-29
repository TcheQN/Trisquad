// The projects and websites Trisquad is built on, for the "Tools used" page.
// Add a source here when you start using one. test/credits.test.mjs names any site
// that the planner's files mention and this list doesn't.

/** Code and lists that are copied into the planner. */
export const INCLUDED = [
  { name: "Fribbels' HSR Optimizer", by: "Fribbels", url: "https://github.com/fribbels/hsr-optimizer", licence: "MIT", use: "The Star Rail damage formulas, names, and many of its icons and pictures." },
  { name: "Genshin Optimizer", by: "frzyc", url: "https://github.com/frzyc/genshin-optimizer", licence: "MIT", use: "The Genshin and Zenless damage formulas, and some of their icons." },
  { name: "tesseract.js", by: "naptha", url: "https://github.com/naptha/tesseract.js", licence: "Apache 2.0", use: "Reads the text in your screenshots, on your own device." },
  { name: "MocStats", by: "LvlUrArti", url: "https://github.com/LvlUrArti/MocStats", licence: "MIT", use: "Star Rail character roles and names." },
  { name: "Paimon.moe", by: "Made Baruna", url: "https://paimon.moe", licence: "MIT", use: "Genshin item names. You can also import a wish history from its export file.", more: [["source code", "https://github.com/MadeBaruna/paimon-moe"]] },
  { name: "miao-plugin", by: "yoimiya-kokomi", url: "https://github.com/yoimiya-kokomi/miao-plugin", licence: "MIT", use: "Which artifact stats suit each Genshin character." },
  { name: "React, i18next and Zustand", url: "https://react.dev", licence: "MIT", use: "Small parts inside the Star Rail damage formulas." },
];

/** Where data, pictures and imports come from. */
export const SERVICES = [
  { name: "Prydwen", url: "https://www.prydwen.gg", use: "The squads Star Rail players use in the endgame, from data collected by LvlUrArti.", more: [["the data", "https://huggingface.co/datasets/LvlUrArti/MocDataProcessed"]] },
  { name: "Enka.Network", url: "https://enka.network", use: "Characters, names and profile pictures by UID, and Genshin and Zenless pictures, names and numbers.", more: [["API docs", "https://github.com/EnkaNetwork/API-docs"]] },
  { name: "StarDB", by: "juliuskreutz", url: "https://stardb.gg", use: "Pull histories by UID, and which items are in the permanent pool.", more: [["source code", "https://github.com/juliuskreutz/stardb-api"]] },
  { name: "HoYoLAB", by: "HoYoverse", url: "https://www.hoyolab.com", use: "Endgame results and characters that you import yourself." },
  { name: "TurnBasedGameData", by: "DimbreathBot", url: "https://github.com/DimbreathBot/TurnBasedGameData", use: "Star Rail endgame cycles, enemies and weaknesses." },
  { name: "Nanoka", url: "https://nanoka.cc", use: "Zenless endgame cycles and newer agents' numbers, the relics and Drive Discs those games recommend, and enemy pictures for Star Rail and Genshin." },
  { name: "StarRailRes", by: "Mar-7th", url: "https://github.com/Mar-7th/StarRailRes", licence: "AGPL 3.0", use: "Star Rail icons, and character data for imports." },
  { name: "StarRailTextures", by: "umaichanuwu", url: "https://github.com/umaichanuwu/StarRailTextures", use: "Star Rail enemy pictures." },
  { name: "Project Yatta", url: "https://gi.yatta.moe", use: "Genshin enemy pictures." },
  { name: "Irminsul", by: "konkers", url: "https://github.com/konkers/irminsul", use: "Its Genshin files can be imported, and so can those of two other scanners.", more: [["AdeptiScanner", "https://github.com/D1firehail/AdeptiScanner-GI"], ["Inventory Kamera", "https://github.com/Andrewthe13th/Inventory_Kamera"]] },
  { name: "Ch3rryScanner", by: "Ch3rryTea", url: "https://github.com/Ch3rryTea/Ch3rryScannerZZZ", use: "Its Zenless files can be imported, and so can those of another scanner.", more: [["ZZZ Archiver", "https://github.com/ZeroLivesRemain/ZZZ-Archiver"]] },
  { name: "HSR-Scanner", by: "kel-z", url: "https://github.com/kel-z/HSR-Scanner", use: "Its Star Rail files can be imported, and so can those of another scanner.", more: [["Reliquary Archiver", "https://github.com/IceDynamix/reliquary-archiver"]] },
  { name: "App Store", by: "Apple", url: "https://www.apple.com/app-store/", use: "The three games' icons. They load from Apple's servers (mzstatic.com)." },
  { name: "Google Fonts", url: "https://fonts.google.com", use: "The fonts Bricolage Grotesque, IBM Plex Sans and IBM Plex Mono." },
];

/** Pages read for dates, bosses, bonuses, squads and income, by game: [site, [[topic, address], ...]]. */
export const GUIDES = {
  "Honkai: Star Rail": [
    ["All Things How", [["banner history", "https://allthings.how/honkai-star-rail-banner-history/"]]],
    ["Beebom", [["banners", "https://beebom.com/honkai-star-rail-banners-all-next-and-current/"]]],
    ["BitTopup", [["Apocalyptic Shadow", "https://bittopup.com/article/apocalyptic-shadow-hsr-4-8-teams-boss-hp"], ["Memory of Chaos", "https://bittopup.com/article/hsr-moc-echo-of-darkness-teams-node-3-ellen"], ["Anomaly Arbitration", "https://bittopup.com/article/anomaly-arbitration-hsr-4-8-knight-teams-skull-king"]]],
    ["Dot Esports", [["banners", "https://dotesports.com/honkai/guides/honkai-star-rail-4-5-banners"]]],
    ["GachaFans", [["endgame schedule", "https://gachafans.com/hsr/news/version-4-7-endgame-schedule"], ["Pure Fiction", "https://gachafans.com/hsr/guides/pure-fiction-guide"]]],
    ["GameMarket", [["Apocalyptic Shadow", "https://gamemarket.gg/news/honkai-star-rail/how-to-clear-the-current-hsr-apocalyptic-shadow-with-full-stars"]]],
    ["Honkai: Star Rail on X", [["announcement", "https://x.com/honkaistarrail/status/2073027730107514949"]]],
    ["HSR Build", [["pull income", "https://hsr-build.com/pull-count"]]],
    ["HSR Pulls", [["Stellar Jade income", "https://hsrpulls.com/jade-count"]]],
    ["HSR Tier List", [["Anomaly Arbitration", "https://hsrtierlist.net/anomaly-arbitration/4-8"]]],
    ["HSR Zone", [["battle pass light cones", "https://www.hsrzone.com/light-cones/best-hsr-battle-pass-light-cones/"]]],
    ["Icy Veins", [["Memory of Chaos", "https://www.icy-veins.com/honkai-star-rail/memory-of-chaos"], ["Pure Fiction", "https://www.icy-veins.com/honkai-star-rail/pure-fiction"], ["Apocalyptic Shadow", "https://www.icy-veins.com/honkai-star-rail/apocalyptic-shadow"], ["battle pass", "https://www.icy-veins.com/honkai-star-rail/battle-pass"]]],
    ["OutputLag", [["version 4.8", "https://outputlag.com/guides/honkai-star-rail-4-8/"]]],
    ["TimeSaver", [["banner schedule", "https://timesaver.gg/blog/hsr-banner-schedule"]]],
  ],
  "Genshin Impact": [
    ["Beebom", [["Primogem income", "https://beebom.com/genshin-impact-7-3-primogem-count/"]]],
    ["Gacha Wiki", [["wish rules", "https://gachawiki.com/genshin-impact/wiki/wishes"]]],
    ["Game8", [["teams", "https://game8.co/games/genshin-impact/archives/301819"]]],
    ["Gamertag Mythras", [["Imaginarium Theater", "https://gamertagmythras.com/blog/genshin-impact/genshin-imaginarium-theater-guide"], ["battle pass weapons", "https://gamertagmythras.com/blog/genshin-impact/genshin-battle-pass-weapons-guide"]]],
    ["GameWith", [["teams", "https://gamewith.net/genshin-impact/article/show/22362"]]],
    ["Genshin-Build", [["Spiral Abyss", "https://genshin-build.com/events/spiral-abyss"], ["Imaginarium Theater", "https://genshin-build.com/events/imaginarium-theater"], ["banners", "https://genshin-build.com/banners"], ["Tsaritsa", "https://genshin-build.com/characters/tsaritsa/build"]]],
    ["Genshin Builds", [["teams", "https://genshin-builds.com/teams"], ["artifact sets", "https://genshin-builds.com/en/builds"]]],
    ["HoYoLAB players' guides", [["Anastasya", "https://www.hoyolab.com/article/47801667"], ["Nicole", "https://www.hoyolab.com/article/45097575"], ["Varka", "https://www.hoyolab.com/article/43913207"]]],
    ["How To Play Hub", [["Spiral Abyss", "https://howtoplayhub.com/genshin-impact/spiral-abyss-guide"]]],
    ["Icy Veins", [["Stygian Onslaught", "https://www.icy-veins.com/genshin-impact/stygian-onslaught"], ["characters for it", "https://www.icy-veins.com/genshin-impact/stygian-onslaught-best-characters"]]],
    ["Kaption", [["Stygian Onslaught", "https://kaption.one/endgame/genshin-impact/stygian-onslaught/"]]],
    ["Mobalytics", [["Anastasya", "https://mobalytics.gg/genshin-impact/characters/anastasya-build-guide"]]],
    ["OutputLag", [["version 7.3", "https://outputlag.com/guides/genshin-impact-7-3/"]]],
    ["ShowGamer", [["version 7.4 banners", "https://showgamer.com/en/guides/9728-bannery-genshin-impact-7-4-novye-personazhi-rerany-i-slivy"]]],
    ["TimeSaver", [["Spiral Abyss", "https://timesaver.gg/blog/genshin-spiral-abyss-floor-12-guide"]]],
  ],
  "Zenless Zone Zero": [
    ["Genshin Builds", [["battle pass W-Engines", "https://genshin-builds.com/en/zenless/items/great_builders_certificate"]]],
    ["Prydwen", [["Remielle's teammates", "https://www.prydwen.gg"]]],
    ["SenseOS", [["signal rules", "https://senseos.gg/guides/zenless-zone-zero/zenless-zone-zero-signal-search-rules/"]]],
    ["TimeSaver", [["Polychrome", "https://timesaver.gg/blog/zzz-polychrome-farming"], ["version 3.5", "https://timesaver.gg/blog/zzz-3-5"]]],
    ["TreaBar", [["battle pass W-Engines", "https://treabar.com/en/blog/10700"]]],
    ["U7BUY", [["Polychrome income", "https://www.u7buy.com/blog/zenless-zone-zero-3-4-polychrome-count/"]]],
    ["Zenless Codes", [["Deadly Assault", "https://zenlesscodes.com/endgame/deadly-assault-2026-12-18/"], ["banners", "https://zenlesscodes.com/banners/"]]],
    ["ZZZ Build", [["teams", "https://www.zzz-build.com/best-teams"], ["banners", "https://www.zzz-build.com/banners"]]],
    ["ZZZ Companion", [["free W-Engines", "https://github.com/ldallacqua/zzz-companion"]]],
  ],
};
