& {
  # Honkai: Star Rail. Reads your warp history from HoYoverse and copies it for Trisquad.
  # It changes nothing in the game.
  [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12

  Write-Host 'Looking for your Honkai: Star Rail warp history'

  # 1. Find where the game is installed, from its own logs. Older logs can name an older place, so keep them all
  $log = "$env:USERPROFILE\AppData\LocalLow\Cognosphere\Star Rail\Player*.log"
  $games = @(Select-String -Path $log -Pattern '[A-Z]:[^:"]+?[/\\]StarRail_Data' -ErrorAction SilentlyContinue |
    ForEach-Object { $_.Matches[0].Value } | Select-Object -Unique)
  if (-not $games) { Write-Host 'Game not found. Open Honkai: Star Rail once, then try again.'; return }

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
  $links = @($links | Sort-Object { if ($_ -match '[?&]timestamp=(\d+)') { [long]$Matches[1] } else { 0 } } -Descending |
    Where-Object { $_ -match '[?&]authkey=([^&#]+)' -and -not $seen[$Matches[1]] } | ForEach-Object { $seen[$Matches[1]] = $true; $_ })
  if (-not $links) {
    Write-Host "No history link found in $(@($caches).Count) cache files."
    Write-Host 'In Honkai: Star Rail, go to Warp, then View Details, then the Records tab, turn a page, wait 10 seconds and leave it open. Then try again.'
    return
  }

  # 3. Ask HoYoverse's server for the history, 20 at a time.
  # The planner's line can say up to when each type is already saved
  $saved = "$warp"
  Set-Variable warp $null -Scope 1
  $web = New-Object Net.WebClient
  $web.Encoding = [Text.Encoding]::UTF8
  $ask = {
    param($link, $type, $after)
    # Everything the game's own link says, except what is set below
    $key = @(($link -replace '^[^?]+\?|#.*$').Split('&') -notmatch '^(lang|size|page|game_biz|gacha_type|real_gacha_type|end_id|begin_id)=') -join '&' -replace '\+', '%2B'
    foreach ($try in 1..5) {
      $url = 'https://public-operation-hkrpg-sg.hoyoverse.com/common/gacha_record/api/getGachaLog'
      if ($link -match '/hkrpg_gacha_record/') { $url = 'https://public-operation-hkrpg-sg.hoyoverse.com/common/hkrpg_gacha_record/api/getGachaLog' }
      if ($type -in 21, 22) { $url = $url -replace 'getGachaLog', 'getLdGachaLog' }
      try { $answer = $web.DownloadString("${url}?$key&lang=en&game_biz=hkrpg_global&size=20&gacha_type=$type&end_id=$after") | ConvertFrom-Json } catch { $answer = $null }
      if ($answer.retcode -eq 0) { return $answer.data }
      # -110 means too many requests, so wait and try again
      if ($answer -and $answer.retcode -ne -110) { return "$($answer.retcode) $($answer.message)".Trim() }
      Start-Sleep -Seconds $try
    }
    'failed'
  }
  $link = $null
  foreach ($one in $links) {
    $data = & $ask $one 11 0
    if ($data -isnot [string]) { $link = $one; break }
    if ($data -eq 'failed') { break }
    Start-Sleep -Milliseconds 200
  }
  $first = $data; $pulls = @(); $uid = ''; $zone = $null
  if ($link) {
    foreach ($type in 11, 12, 21, 22, 1) {
      $stop = if ($saved -match "(^|;)$type=([^;]+)") { $Matches[2] } else { '' }
      $after = 0
      while ($true) {
        $data = if ($first) { $first } else { & $ask $link $type $after }
        $first = $null
        if ($data -is [string] -or -not $data.list) { break }
        $pulls += $data.list | Select-Object @{ n = 'gacha_type'; e = { "$type" } }, id, time, item_id, name, rank_type
        $after = @($data.list)[-1].id; $uid = "$(@($data.list)[-1].uid)"
        $zone = if ($null -ne $data.region_time_zone) { $data.region_time_zone } else { $data.region }
        Write-Host "`rRead $($pulls.Count) so far" -NoNewline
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
  $list = @{ kind = 'trisquad-pulls'; game = 'hkrpg'; uid = $uid; zone = $zone; list = $pulls } | ConvertTo-Json -Depth 4 -Compress
  try { Set-Clipboard $list -ErrorAction Stop; Write-Host "Copied $($pulls.Count). Go back to the planner and paste." }
  catch { $to = "$env:USERPROFILE\Downloads\trisquad-pulls.json"; [IO.File]::WriteAllText($to, $list); Write-Host "Could not copy, so the list is saved in $to. Open it in the planner." }
}
