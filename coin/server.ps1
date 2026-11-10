# GNI PAPA COIN INVESTMENT - local server v1 (Windows PowerShell 5.1+, no install needed)
# Serves index.html on http://localhost:48785/ (next free port if busy) and relays requests to the allowed crypto quote sources.
# - Replaces any older running copy on start, handles several requests at once, exits ~3 minutes after the window closes.
# - Saves app settings to state.json in the install folder (restored when browser storage is empty).
# Based on the GNI PAPA TRADING LOUNGE server v8 (same port self-check, relay pool and window handling).
param([int]$Port = 48785)
$ErrorActionPreference = 'Stop'
$VERSION = '1'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
[Net.ServicePointManager]::DefaultConnectionLimit = 16
$root = $PSScriptRoot
$allowed = @('api.upbit.com','api.bithumb.com','api.coinone.co.kr','www.okx.com','api.exchange.coinbase.com','api.alternative.me')
$UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36'
$logFile = Join-Path $root 'server.log'
$stateFile = Join-Path $root 'state.json'
function Log($m) { try { Add-Content -Path $logFile -Value ("{0:yyyy-MM-dd HH:mm:ss} {1}" -f (Get-Date), $m) } catch {} }

# App window: Chrome first (own profile), else Edge InPrivate (settings come back from state.json).
function Open-Window([string]$url) {
  $chrome = @("$env:ProgramFiles\Google\Chrome\Application\chrome.exe", "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe", "$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe") | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1
  if ($chrome) { Start-Process -FilePath $chrome -ArgumentList @("--app=$url", "--user-data-dir=`"$(Join-Path $root 'chrome-profile')`"", '--no-first-run', '--no-default-browser-check'); return }
  $edge = @("${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe", "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe") | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1
  if ($edge) { Start-Process -FilePath $edge -ArgumentList @('--inprivate', "--app=$url", "--user-data-dir=`"$(Join-Path $root 'edge-profile')`"", '--no-first-run', '--no-default-browser-check'); return }
  Start-Process $url
}

# Stop older copies of this server (an old version may still hold the port).
try {
  Get-CimInstance Win32_Process -Filter "Name='powershell.exe' OR Name='pwsh.exe'" |
    Where-Object { $_.ProcessId -ne $PID -and $_.CommandLine -like '*server.ps1*' -and $_.CommandLine -like '*GNIPapaCoin*' } |
    ForEach-Object { Log "Stopping older server process $($_.ProcessId)"; Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
  Start-Sleep -Milliseconds 800
} catch { Log "Could not check older servers: $($_.Exception.Message)" }

# Open a port and confirm that requests to it really reach this server (another program may share the port).
$listener = $null; $fallback = $null
for ($p = $Port; $p -lt $Port + 10; $p++) {
  $l = New-Object System.Net.HttpListener
  $l.Prefixes.Add("http://localhost:$p/")
  try { $l.Start() } catch { $l.Close(); Log "Port $p unavailable"; continue }
  $mine = $false
  try {
    $t = $l.GetContextAsync()
    $wc = New-Object System.Net.WebClient
    $wc.Proxy = $null
    $probe = $wc.DownloadStringTaskAsync("http://localhost:$p/api/ping")
    if ($t.Wait(3000)) {
      $mine = $true
      $c = $t.Result
      $b = [Text.Encoding]::UTF8.GetBytes("GNI-COIN|$VERSION")
      $c.Response.ContentLength64 = $b.Length; $c.Response.OutputStream.Write($b, 0, $b.Length); $c.Response.OutputStream.Close()
      try { [void]$probe.Wait(2000) } catch {}
    }
  } catch { Log "Self-check error on port ${p}: $($_.Exception.Message)" }
  if ($mine) { $listener = $l; $Port = $p; break }
  Log "Port $p did not reach this server (another program may use it); trying the next port"
  try { $l.Stop(); $l.Close() } catch {}
  if (-not $fallback) { $fallback = $p }
}
if (-not $listener -and $fallback) {
  $l = New-Object System.Net.HttpListener; $l.Prefixes.Add("http://localhost:$fallback/")
  try { $l.Start(); $listener = $l; $Port = $fallback; Log "Starting on port $fallback without self-check" } catch { $l.Close() }
}
if (-not $listener) { Log "Could not open a local port ($Port-$($Port+9))."; exit 1 }
Log "Coin server v$VERSION started on port $Port (PowerShell $($PSVersionTable.PSVersion))"

# Relay runs in a pool so one slow exchange does not hold up the others.
$relay = {
  param($ctx, $allowed, $UA, $logFile)
  [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
  function Log($m) { try { Add-Content -Path $logFile -Value ("{0:yyyy-MM-dd HH:mm:ss} {1}" -f (Get-Date), $m) } catch {} }
  function Send($ctx, [int]$code, [byte[]]$bytes, [string]$ctype) {
    $res = $ctx.Response; $res.StatusCode = $code
    if ($ctype) { $res.ContentType = $ctype }
    $res.Headers.Add('Cache-Control', 'no-store')
    $res.ContentLength64 = $bytes.Length
    $res.OutputStream.Write($bytes, 0, $bytes.Length); $res.OutputStream.Close()
  }
  function SendText($ctx, [int]$code, [string]$t) { Send $ctx $code ([Text.Encoding]::UTF8.GetBytes($t)) 'text/plain; charset=utf-8' }
  try {
    $u = $ctx.Request.QueryString['u']; $uri = $null
    if (-not [Uri]::TryCreate($u, [UriKind]::Absolute, [ref]$uri) -or $uri.Scheme -ne 'https' -or ($allowed -notcontains $uri.Host)) { SendText $ctx 403 'host not allowed'; return }
    $req = [Net.HttpWebRequest]::Create($uri)
    $req.UserAgent = $UA
    $req.Accept = 'application/json, text/plain, */*'
    $req.AutomaticDecompression = [Net.DecompressionMethods]::GZip -bor [Net.DecompressionMethods]::Deflate
    $req.Timeout = 15000; $req.ReadWriteTimeout = 15000
    $resp = $null
    try { $resp = $req.GetResponse() }
    catch {
      $ex = $_.Exception
      while ($ex -and -not ($ex -is [Net.WebException])) { $ex = $ex.InnerException }
      if ($ex -and $ex.Response) { $resp = $ex.Response }
      else { Log "relay failed: $($uri.Host) - $($_.Exception.Message)"; SendText $ctx 502 'upstream unreachable'; return }
    }
    try {
      $ms = New-Object System.IO.MemoryStream
      $resp.GetResponseStream().CopyTo($ms)
      $code = [int]$resp.StatusCode
      if ($code -ge 400) { Log "relay HTTP $code : $($uri.Host)$($uri.AbsolutePath)" }
      Send $ctx $code $ms.ToArray() $resp.ContentType
    } finally { $resp.Close() }
  } catch { Log "relay error: $($_.Exception.Message)"; try { SendText $ctx 500 'server error' } catch {} }
}
$pool = [runspacefactory]::CreateRunspacePool(1, 8); $pool.Open()
$jobs = New-Object System.Collections.ArrayList

function Send($ctx, [int]$code, [byte[]]$bytes, [string]$ctype) {
  $res = $ctx.Response; $res.StatusCode = $code
  if ($ctype) { $res.ContentType = $ctype }
  $res.Headers.Add('Cache-Control', 'no-store')
  $res.ContentLength64 = $bytes.Length
  $res.OutputStream.Write($bytes, 0, $bytes.Length); $res.OutputStream.Close()
}
function SendText($ctx, [int]$code, [string]$t) { Send $ctx $code ([Text.Encoding]::UTF8.GetBytes($t)) 'text/plain; charset=utf-8' }
function SendJson($ctx, [int]$code, $obj) { Send $ctx $code ([Text.Encoding]::UTF8.GetBytes(($obj | ConvertTo-Json -Depth 8 -Compress))) 'application/json; charset=utf-8' }
function ReadBody($ctx) { $sr = New-Object IO.StreamReader($ctx.Request.InputStream, [Text.Encoding]::UTF8); $t = $sr.ReadToEnd(); $sr.Close(); return $t }
# POST endpoints accept only the app's own page (custom header blocks other websites)
function Post-Ok($ctx) { $o = $ctx.Request.Headers['Origin']; return ($ctx.Request.HttpMethod -eq 'POST') -and ($ctx.Request.Headers['X-GNI'] -eq '1') -and (-not $o -or $o -like 'http://localhost:*') }

$script:last = Get-Date
Open-Window "http://localhost:$Port/"
$task = $listener.GetContextAsync()
while ($true) {
  for ($i = $jobs.Count - 1; $i -ge 0; $i--) {
    $j = $jobs[$i]
    if ($j[1].IsCompleted) { try { $j[0].EndInvoke($j[1]) | Out-Null } catch {}; $j[0].Dispose(); $jobs.RemoveAt($i) }
  }
  if (-not $task.Wait(2000)) {
    if (((Get-Date) - $script:last).TotalSeconds -gt 180) { break }
    continue
  }
  $ctx = $task.Result
  $task = $listener.GetContextAsync()
  try {
    $path = $ctx.Request.Url.AbsolutePath
    $script:last = Get-Date
    if ($path -eq '/' -or $path -eq '/index.html') {
      Send $ctx 200 ([IO.File]::ReadAllBytes((Join-Path $root 'index.html'))) 'text/html; charset=utf-8'
    } elseif ($path -eq '/api/ping') {
      SendText $ctx 200 "GNI-COIN|$VERSION"
    } elseif ($path -eq '/api/state' -and $ctx.Request.HttpMethod -eq 'GET') {
      if (Test-Path $stateFile) { Send $ctx 200 ([IO.File]::ReadAllBytes($stateFile)) 'application/json; charset=utf-8' } else { SendJson $ctx 404 @{ error = 'no state' } }
    } elseif ($path -eq '/api/state') {
      if (-not (Post-Ok $ctx)) { SendJson $ctx 403 @{ error = 'forbidden' } }
      else { $t = ReadBody $ctx; [IO.File]::WriteAllText($stateFile, $t, (New-Object Text.UTF8Encoding($false))); SendJson $ctx 200 @{ ok = $true } }
    } elseif ($path -eq '/api/fetch') {
      $ps = [powershell]::Create(); $ps.RunspacePool = $pool
      [void]$ps.AddScript($relay).AddArgument($ctx).AddArgument($allowed).AddArgument($UA).AddArgument($logFile)
      [void]$jobs.Add(@($ps, $ps.BeginInvoke()))
    } else {
      SendText $ctx 404 'not found'
    }
  } catch {
    Log "error: $($_.Exception.Message)"
    try { SendText $ctx 500 'server error' } catch {}
  }
}
Log 'Window closed; server stopped.'
$listener.Stop(); $pool.Close()
