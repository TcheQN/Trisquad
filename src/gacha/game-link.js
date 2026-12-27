// Reads a pull history from the game's own history page, through a script that
// the player runs on their PC. No page code here.
//
// The history link holds a temporary key to the player's records. The script
// sends it only to HoYoverse's own server and copies just the finished list, so
// the key never reaches this page. Keep it that way: never add the link or the
// key to what the script copies, and never ask players to paste a link.
import { readFile } from "./history.js";

const KIND = "trisquad-pulls";
const GAMES = { hkrpg: "Honkai: Star Rail", hk4e: "Genshin Impact", nap: "Zenless Zone Zero" };
/** Genshin names its server instead of giving the time zone. */
const HOURS = { os_usa: -5, os_euro: 1 };

/**
 * The line a player pastes into PowerShell. It downloads and runs script() from the public site.
 * `pulls` is the saved history, { pool: [{ time }] }, oldest first. With it, the line says up
 * to when each banner type is already saved, so the script can stop there.
 */
export function command({ official, shared }, pulls) {
  // Times are written for the server furthest behind. For the others that is a few hours early, which only reads a little more.
  const text = (ms) => new Date(ms + HOURS.os_usa * 3600000).toISOString().slice(0, 19).replace("T", " ");
  const saved = official.types.map((type) => [type, pulls?.[shared.pools[type]]?.at(-1)?.time]).filter(([, time]) => time);
  return `${saved.length ? `$${official.short}='${saved.map(([type, time]) => `${type}=${text(time)}`).join(";")}'; ` : ""}iwr -useb https://trisquad.pages.dev/${official.short} | iex`;
}

/**
 * The Windows script for one game. `cfg` is the `history` part of its data file.
 * After a change here, run tools/build-scripts.mjs, which writes the files that
 * the public site serves.
 */
export function script({ official, shared }) {
  const ld = official.ld ? `\n      if ($type -in ${official.ld.join(", ")}) { $url = $url -replace 'getGachaLog', 'getLdGachaLog' }` : "";
  const renamed = official.oldUrl ? `\n      if ($link -match '/${official.oldName}/') { $url = '${official.oldUrl}' }` : "";
  return `& {
  # ${official.title}. Reads your ${official.short} history from HoYoverse and copies it for Trisquad.
  # It changes nothing in the game.
  [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12

  Write-Host 'Looking for your ${official.title} ${official.short} history'

  # 1. Find where the game is installed, from its own logs. Older logs can name an older place, so keep them all
  $log = "$env:USERPROFILE\\AppData\\LocalLow\\${official.log}"
  $games = @(Select-String -Path $log -Pattern '[A-Z]:[^:"]+?[/\\\\]${official.folder}' -ErrorAction SilentlyContinue |
    ForEach-Object { $_.Matches[0].Value } | Select-Object -Unique)
  if (-not $games) { Write-Host 'Game not found. Open ${official.title} once, then try again.'; return }

  # 2. Find the history links in the caches of the game's built-in browser
  $caches = @(foreach ($game in $games) {
    foreach ($folder in @("$game/webCaches") + @((Get-ChildItem -LiteralPath "$game/webCaches" -Directory -ErrorAction SilentlyContinue).FullName)) {
      if ($folder) { foreach ($n in 1..3) { Get-Item -LiteralPath "$folder/Cache/Cache_Data/data_$n" -ErrorAction SilentlyContinue } }
    }
  }) | Sort-Object LastWriteTime -Descending
  $links = @(foreach ($cache in $caches) {
    try { $file = [IO.File]::Open($cache.FullName, 'Open', 'Read', 'ReadWrite, Delete') } catch { continue }
    $text = (New-Object IO.StreamReader $file).ReadToEnd()
    $file.Close()
    @([regex]::Matches($text, 'https://[!-~]+?[?&]authkey=[!-~]+').Value) -match 'gacha'
  })
  # Opening the history leaves many links with one key. Keep one of each, newest first
  $seen = @{}
  $links = @($links | Sort-Object { if ($_ -match '[?&]timestamp=(\\d+)') { [long]$Matches[1] } else { 0 } } -Descending |
    Where-Object { $_ -match '[?&]authkey=([^&#]+)' -and -not $seen[$Matches[1]] } | ForEach-Object { $seen[$Matches[1]] = $true; $_ })
  if (-not $links) {
    Write-Host "No history link found in $(@($caches).Count) cache files."
    Write-Host 'In ${official.title}, go to ${official.open}, turn a page, wait 10 seconds and leave it open. Then try again.'
    return
  }

  # 3. Ask HoYoverse's server for the history, 20 at a time.
  # The planner's line can say up to when each type is already saved
  $saved = "$${official.short}"
  Set-Variable ${official.short} $null -Scope 1
  $web = New-Object Net.WebClient
  $web.Encoding = [Text.Encoding]::UTF8
  $ask = {
    param($link, $type, $after)
    # Everything the game's own link says, except what is set below
    $key = @(($link -replace '^[^?]+\\?|#.*$').Split('&') -notmatch '^(lang|size|page|game_biz|gacha_type|real_gacha_type|end_id|begin_id)=') -join '&' -replace '\\+', '%2B'
    foreach ($try in 1..5) {
      $url = '${official.url}'${renamed}${ld}
      try { $answer = $web.DownloadString("\${url}?$key&lang=en&game_biz=${official.biz}&size=20&${official.param || "gacha_type"}=$type&end_id=$after") | ConvertFrom-Json } catch { $answer = $null }
      if ($answer.retcode -eq 0) { return $answer.data }
      # -110 means too many requests, so wait and try again
      if ($answer -and $answer.retcode -ne -110) { return "$($answer.retcode) $($answer.message)".Trim() }
      Start-Sleep -Seconds $try
    }
    'failed'
  }
  $link = $null
  foreach ($one in $links) {
    $data = & $ask $one ${official.types[0]} 0
    if ($data -isnot [string]) { $link = $one; break }
    if ($data -eq 'failed') { break }
    Start-Sleep -Milliseconds 200
  }
  $first = $data; $pulls = @(); $uid = ''; $zone = $null
  if ($link) {
    foreach ($type in ${official.types.join(", ")}) {
      $stop = if ($saved -match "(^|;)$type=([^;]+)") { $Matches[2] } else { '' }
      $after = 0
      while ($true) {
        $data = if ($first) { $first } else { & $ask $link $type $after }
        $first = $null
        if ($data -is [string] -or -not $data.list) { break }
        $pulls += $data.list | Select-Object @{ n = 'gacha_type'; e = { "$type" } }, id, time, item_id, name, rank_type
        $after = @($data.list)[-1].id; $uid = "$(@($data.list)[-1].uid)"
        $zone = if ($null -ne $data.region_time_zone) { $data.region_time_zone } else { $data.region }
        Write-Host "\`rRead $($pulls.Count) so far" -NoNewline
        # One pull older than the saved ones shows that nothing is missing in between
        if (@($data.list)[-1].time -lt $stop) { break }
        Start-Sleep -Milliseconds 200
      }
      if ($data -is [string]) { break }
    }
    Write-Host ''
  }
  if ($data -eq 'failed') { Write-Host 'HoYoverse did not answer. Wait a minute, then try again.'; return }
  if ($data -is [string]) {
    Write-Host "HoYoverse refused the history links ($($links.Count) found, newest cache from $($caches[0].LastWriteTime.ToString('MMM d, HH:mm'))). It said: $data"
    Write-Host 'Close the history, open it again, turn a page and wait 10 seconds. Then try again while it is open.'
    return
  }
  if (-not $pulls) { Write-Host 'The game shows no history yet.'; return }

  # 4. Copy the finished list. The key isn't in it
  $list = @{ kind = '${KIND}'; game = '${shared.game}'; uid = $uid; zone = $zone; list = $pulls } | ConvertTo-Json -Depth 4 -Compress
  try { Set-Clipboard $list -ErrorAction Stop; Write-Host "Copied $($pulls.Count). Go back to the planner and paste." }
  catch { $to = "$env:USERPROFILE\\Downloads\\${KIND}.json"; [IO.File]::WriteAllText($to, $list); Write-Host "Could not copy, so the list is saved in $to. Open it in the planner." }
}`;
}

/** True for text that the script copied, or saved to a file. */
export const isCopied = (text) => new RegExp(`"kind"\\s*:\\s*"${KIND}"`).test(text);

/** Reads what the script copied, in the shape history.js describes. Throws a message fit to show. */
export function readCopied(text, cfg) {
  if (/authkey=/.test(text)) throw new Error("That's a history link, which holds a key to your records. Don't share it. Copy the script here, run it, and paste what it copies.");
  if (!text.trim()) throw new Error("There's nothing to paste yet. Run the script first, and wait until it says Copied.");
  let json;
  try { json = JSON.parse(text.trim().replace(/^\uFEFF/, "")); } catch { /* handled below */ }
  if (json?.kind !== KIND || !Array.isArray(json.list)) {
    throw new Error(/Select-String|Set-Clipboard|\biwr\b/.test(text) ? "That's the line for PowerShell. Paste it there and press Enter. When it says Copied, paste here."
      : "That isn't what the script copies. Run it again, wait until it says Copied, then paste here.");
  }
  if (json.game !== cfg.shared.game) throw new Error(`This history is from ${GAMES[json.game] || "another game"}. Pick that game at the top first.`);
  // Genshin's server sends names without numbers.
  const list = json.list.map((p) => ({ ...p, item_id: p.item_id || cfg.official.idOf?.(String(p.name || "")) || "" }));
  const timezone = Number.isFinite(Number(json.zone ?? NaN)) ? Number(json.zone) : HOURS[json.zone] ?? 8;
  return { ...readFile(JSON.stringify({ [json.game]: [{ uid: json.uid, timezone, list }] }), cfg), source: "the game" };
}
