// The scanners whose .json files the planner imports, by game, with how to make the file. The first one is the
// quickest. The steps come from each tool's own instructions, so check those when a tool changes.
// Shown by relics-ui.js. The planner includes none of these tools, and gear-file.js only reads their files.
const TRAFFIC = "Reads the game's network traffic as you log in. Never clicks in the game.", SCREEN = "Reads the screen and moves your mouse. Takes longer.";

export const SCANNERS = {
  genshin: [
    { name: "Irminsul", url: "https://github.com/konkers/irminsul", how: TRAFFIC, steps: [
      "Download irminsul-windows-x64.exe, open it before the game and accept the admin prompt.",
      "Press the play button under Packet Capture.",
      "Start Genshin and enter the door.",
      "When the green checkmarks appear, press the download icon to save the .json.",
    ] },
    { name: "AdeptiScanner", url: "https://github.com/D1firehail/AdeptiScanner-GI", how: SCREEN, steps: [
      "Run it as administrator. A game window of 1600x900 works best.",
      "Open the artifacts in your bag, select a 5-star one and press Capture. The preview should show the whole artifact.",
      "Type your in-game name under Traveler Name.",
      "Scroll so the top and bottom rows are fully visible, then press Start Auto. Don't touch the mouse. Escape pauses it.",
      "Press Export Results. The .json is in its ScannerFiles folder.",
    ] },
    { name: "Inventory Kamera", url: "https://github.com/Andrewthe13th/Inventory_Kamera", how: SCREEN, steps: [
      "Set the game to English, a 16:9 or 16:10 resolution and keyboard controls.",
      "Open the Paimon menu and leave it open.",
      "Press Scan in Inventory Kamera. Don't touch the mouse or keyboard until it's done.",
      "Press Open Export Folder to find the .json.",
    ] },
  ],
  zzz: [
    { name: "ZZZ Archiver", url: "https://github.com/ZeroLivesRemain/ZZZ-Archiver", how: TRAFFIC, steps: [
      "Download the .zip and extract it. Run ZZZ-Disc-Archiver.exe and accept the admin prompt.",
      "Log in to Zenless. If the game is already open, go back to the title screen and log in again.",
      "When your character appears, the file is saved as latest.json in its exports folder.",
    ] },
    { name: "Ch3rryScanner", url: "https://github.com/Ch3rryTea/Ch3rryScannerZZZ", how: SCREEN, steps: [
      "Download the .zip and extract it. Run Ch3rryScanner.exe as administrator.",
      "In the game, open Storage, then Drive Discs, and scroll to the top.",
      "Press Prepare Auto Scan and wait for Auto-Scan: Ready.",
      "Press Start Auto Scan. Don't touch the mouse or keyboard. Escape pauses it.",
      "Press Export ZOD JSON. The file is in its Scan_Results folder.",
    ] },
  ],
  hsr: [
    { name: "Reliquary Archiver", url: "https://github.com/IceDynamix/reliquary-archiver", how: TRAFFIC, steps: [
      "Start the game and stop at the Click to Start screen.",
      "Run the archiver and give it admin rights when it asks. Wait until it says Log in to the game.",
      "Press Click to Start in the game.",
      "When the archiver says Archive ready, press Save.",
    ] },
    { name: "HSR-Scanner", url: "https://github.com/kel-z/HSR-Scanner", how: SCREEN, steps: [
      "Run it as administrator. Set the game to English and a 16:9 resolution, such as 1920x1080.",
      "Turn your view to something dark, such as the ground, then open the phone menu with Escape.",
      "Choose relics and a folder for the file, then start the scan. Don't move the mouse until it's done.",
    ] },
  ],
};
