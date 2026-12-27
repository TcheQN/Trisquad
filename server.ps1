# Local server for Squad Planner on Windows, with nothing to install.
# Same job as server.py: static files plus a proxy for Enka.Network.
# Start it with start.bat, then open http://localhost:8000
# Listens on this computer only.
param([int]$Port = 8000)

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
$sep = [IO.Path]::DirectorySeparatorChar
$root = [IO.Path]::GetFullPath($PSScriptRoot).TrimEnd($sep) + $sep
$types = @{ '.html' = 'text/html; charset=utf-8'; '.js' = 'text/javascript; charset=utf-8'; '.css' = 'text/css; charset=utf-8'; '.json' = 'application/json'; '.png' = 'image/png'; '.jpg' = 'image/jpeg'; '.svg' = 'image/svg+xml' }
$cache = @{}
# The only lookups that are forwarded. Star Rail's and Genshin's answers include the showcase.
# ZZZ asks for the profile alone.
$enka = @{ 'hsr' = 'https://enka.network/api/hsr/uid/{0}'; 'zzz' = 'https://enka.network/api/zzz/uid/{0}?info'; 'genshin' = 'https://enka.network/api/uid/{0}' }

function Send-Bytes($context, [int]$status, [string]$type, [byte[]]$body) {
  $response = $context.Response
  $response.StatusCode = $status
  $response.ContentType = $type
  $response.Headers['Cache-Control'] = 'no-cache'
  $response.ContentLength64 = $body.Length
  if ($context.Request.HttpMethod -ne 'HEAD') { $response.OutputStream.Write($body, 0, $body.Length) }
}
function Send-Error($context, [int]$status, [string]$message, [string]$type = 'application/json') {
  Send-Bytes $context $status $type ([Text.Encoding]::UTF8.GetBytes($message))
}
function Send-Player($context, [string]$game, [string]$uid) {
  $key = "$game/$uid"
  $hit = $cache[$key]
  if ($hit -and ((Get-Date) - $hit.Time).TotalSeconds -lt 60) { Send-Bytes $context 200 'application/json' $hit.Body; return }
  try {
    $answer = Invoke-WebRequest -UseBasicParsing -TimeoutSec 20 -UserAgent 'SquadPlanner/1.0' -Uri ($enka[$game] -f $uid)
  } catch {
    $status = 502
    if ($_.Exception.Response) { $status = [int]$_.Exception.Response.StatusCode }
    Send-Error $context $status '{"error":"enka"}'
    return
  }
  $body = $answer.RawContentStream.ToArray()
  $cache[$key] = @{ Time = Get-Date; Body = $body }
  Send-Bytes $context 200 'application/json' $body
}

$listener = New-Object Net.HttpListener
$listener.Prefixes.Add("http://localhost:$Port/")
$listener.Start()
Write-Host "Squad Planner: http://localhost:$Port  (close this window to stop)"
try {
  while ($listener.IsListening) {
    $context = $listener.GetContext()
    try {
      $path = [Uri]::UnescapeDataString($context.Request.Url.AbsolutePath)
      if ($path -cmatch '^/api/(hsr|zzz|genshin)/uid/([0-9]{9,10})$') { Send-Player $context $Matches[1] $Matches[2] }
      elseif ($path.StartsWith('/api/')) { Send-Error $context 400 '{"error":"bad request"}' }
      else {
        if ($path.EndsWith('/')) { $path += 'index.html' }
        $file = [IO.Path]::GetFullPath((Join-Path $root $path.TrimStart('/')))
        $type = $types[[IO.Path]::GetExtension($file).ToLower()]
        if ($type -and $file.StartsWith($root) -and [IO.File]::Exists($file)) { Send-Bytes $context 200 $type ([IO.File]::ReadAllBytes($file)) }
        else { Send-Error $context 404 'Not found' 'text/plain' }
      }
    } catch { Write-Host "Request failed: $_" }
    finally { try { $context.Response.Close() } catch { } }
  }
} finally { $listener.Close() }
