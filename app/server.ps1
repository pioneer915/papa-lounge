# GNI PAPA TRADING LOUNGE - local quote server v5 (Windows PowerShell 5.1+, no install needed)
# Serves index.html on http://localhost:48765/ (next free port if busy) and relays requests to free public quote sources.
# - Replaces any older running copy on start, handles several requests at once, exits ~3 minutes after the window closes.
# - Confirms the port really reaches this server (self-check without proxy); opens the app in its own browser profile.
# - v6: Telegram daily signal report. '-Report' runs the app without a window (headless browser), sends the report, then exits.
param([int]$Port = 48765, [switch]$Report)
if ($Report) { $Port = 48775 }   # report runs on its own ports so it never disturbs the open app
$ErrorActionPreference = 'Stop'
$VERSION = '8'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
[Net.ServicePointManager]::DefaultConnectionLimit = 16
$root = $PSScriptRoot
$allowed = @('fchart.stock.naver.com','api.finance.naver.com','ac.stock.naver.com','m.stock.naver.com','news.google.com','translate.googleapis.com','query1.finance.yahoo.com','query2.finance.yahoo.com','stooq.com','stooq.pl','api.nasdaq.com','api.frankfurter.dev','api.frankfurter.app','production.dataviz.cnn.io','companiesmarketcap.com','stockanalysis.com','data.sec.gov','www.sec.gov','api.openfigi.com','disclosures-clerk.house.gov')
$UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36 Edg/130.0.0.0'
$logFile = Join-Path $root 'server.log'
$cfgFile = Join-Path $root 'telegram.json'
$stateFile = Join-Path $root 'state.json'
$TaskName = 'GNI PAPA Daily Signal'
function Log($m) { try { Add-Content -Path $logFile -Value ("{0:yyyy-MM-dd HH:mm:ss} {1}" -f (Get-Date), $m) } catch {} }

function Find-Browser {
  $cands = @(
    "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
    "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe",
    "$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
    "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe",
    "$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe")
  foreach ($c in $cands) { if ($c -and (Test-Path $c)) { return $c } }
  return $null
}
# App window: Chrome first (no automatic Windows work/school account sign-in).
# Edge opens InPrivate so it never tries to sign in with the device's work/school account
# (that caused the "work or school account problem - sign in again" banner). App data is restored from the server (state.json).
function Open-Window([string]$url) {
  $chrome = @("$env:ProgramFiles\Google\Chrome\Application\chrome.exe", "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe", "$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe") | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1
  if ($chrome) { Start-Process -FilePath $chrome -ArgumentList @("--app=$url", "--user-data-dir=`"$(Join-Path $root 'chrome-profile')`"", '--no-first-run', '--no-default-browser-check'); return }
  $edge = @("${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe", "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe") | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1
  if ($edge) { Start-Process -FilePath $edge -ArgumentList @('--inprivate', "--app=$url", "--user-data-dir=`"$(Join-Path $root 'edge-profile')`"", '--no-first-run', '--no-default-browser-check'); return }
  Start-Process $url
}

# ---------- Telegram ----------
function Get-TgConfig {
  if (Test-Path $cfgFile) { try { return (Get-Content -Path $cfgFile -Raw -Encoding UTF8 | ConvertFrom-Json) } catch { Log "telegram.json unreadable: $($_.Exception.Message)" } }
  return $null
}
function Split-Text([string]$t, [int]$n) {
  $out = New-Object System.Collections.ArrayList; $cur = ''
  foreach ($line in ($t -split "`n")) {
    if (($cur.Length + $line.Length + 1) -gt $n -and $cur) { [void]$out.Add($cur); $cur = '' }
    $cur += $line + "`n"
  }
  if ($cur) { [void]$out.Add($cur) }
  return ,$out
}
function Send-Telegram([string]$token, [string]$chat, [string]$text) {
  foreach ($part in (Split-Text $text 3800)) {
    $body = @{ chat_id = $chat; text = $part; parse_mode = 'HTML'; disable_web_page_preview = $true } | ConvertTo-Json -Compress
    Invoke-RestMethod -Uri "https://api.telegram.org/bot$token/sendMessage" -Method Post -ContentType 'application/json; charset=utf-8' -Body ([Text.Encoding]::UTF8.GetBytes($body)) -TimeoutSec 20 | Out-Null
  }
}
function Tg-ErrorText($e) {
  $m = $e.Exception.Message
  try { $r = $e.Exception.Response; if ($r) { $sr = New-Object IO.StreamReader($r.GetResponseStream()); $j = $sr.ReadToEnd() | ConvertFrom-Json; if ($j.description) { $m = $j.description } } } catch {}
  if ($m -match 'Unauthorized') { return '봇 토큰이 올바르지 않습니다.' }
  if ($m -match 'chat not found') { return 'Chat ID를 찾을 수 없습니다. 봇에게 먼저 메시지를 보냈는지 확인하세요.' }
  return $m
}
function Task-Info {
  try {
    $null = Get-ScheduledTask -TaskName $TaskName -ErrorAction Stop
    $i = Get-ScheduledTaskInfo -TaskName $TaskName -ErrorAction Stop
    $next = ''; $last = ''
    if ($i.NextRunTime) { $next = $i.NextRunTime.ToString('MM-dd HH:mm') }
    if ($i.LastRunTime -and $i.LastRunTime.Year -gt 2000) { $last = $i.LastRunTime.ToString('MM-dd HH:mm') }
    return @{ exists = $true; next = $next; last = $last }
  } catch { return @{ exists = $false } }
}
function Register-Report($times) {
  $on = @($times | Where-Object { $_.on })
  if ($on.Count -eq 0) { Unregister-ScheduledTask -TaskName $TaskName -Confirm:$false -ErrorAction SilentlyContinue; return }
  $psExe = Join-Path $env:WINDIR 'System32\WindowsPowerShell\v1.0\powershell.exe'
  $arg = '-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "' + (Join-Path $root 'server.ps1') + '" -Report'
  $action = New-ScheduledTaskAction -Execute $psExe -Argument $arg -WorkingDirectory $root
  $trg = @()
  foreach ($t in $on) {
    if ($t.market -eq 'US') { $days = @('Tuesday','Wednesday','Thursday','Friday','Saturday') } else { $days = @('Monday','Tuesday','Wednesday','Thursday','Friday') }
    $trg += New-ScheduledTaskTrigger -Weekly -DaysOfWeek $days -At ([datetime]::ParseExact($t.time, 'HH:mm', $null))
  }
  $set = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Minutes 15) -MultipleInstances IgnoreNew
  Register-ScheduledTask -TaskName $TaskName -Action $action -Trigger $trg -Settings $set -Description 'GNI PAPA TRADING LOUNGE - daily signal report to Telegram' -Force | Out-Null
}
function Tg-Public($c) {
  $masked = ''
  if ($c -and $c.token) { $t = [string]$c.token; if ($t.Length -gt 8) { $masked = $t.Substring(0, 4) + '…' + $t.Substring($t.Length - 4) } else { $masked = '****' } }
  $times = @(@{ market = 'US'; time = '07:10'; on = $true }, @{ market = 'KR'; time = '16:10'; on = $true })
  $include = @{ holdings = $true; watch = $true; top = $false }
  if ($c -and $c.times) { $times = $c.times }
  if ($c -and $c.include) { $include = $c.include }
  return @{ configured = [bool]($c -and $c.token -and $c.chatId); tokenMasked = $masked; chatId = $(if ($c) { [string]$c.chatId } else { '' }); times = $times; include = $include; task = (Task-Info) }
}

# Stop any other copy of this server (older versions kept running and blocked updates). Report runs are left alone.
if (-not $Report) { try {
  Get-CimInstance Win32_Process -Filter "Name='powershell.exe' OR Name='pwsh.exe'" |
    Where-Object { $_.ProcessId -ne $PID -and $_.CommandLine -like '*server.ps1*' -and $_.CommandLine -like '*GNIPapaTradingLounge*' -and $_.CommandLine -notlike '*-Report*' } |
    ForEach-Object { Log "Stopping older server process $($_.ProcessId)"; Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
  Start-Sleep -Milliseconds 800
} catch { Log "Could not check older servers: $($_.Exception.Message)" } }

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
    $wc.Proxy = $null                      # never send the self-check through a company proxy
    $probe = $wc.DownloadStringTaskAsync("http://localhost:$p/api/ping")
    if ($t.Wait(3000)) {                   # our own listener received the check -> this port is ours
      $mine = $true
      $c = $t.Result
      $b = [Text.Encoding]::UTF8.GetBytes("GNI-PAPA|$VERSION")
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
  # Self-check could not confirm any port: start anyway on the first free port rather than doing nothing.
  $l = New-Object System.Net.HttpListener; $l.Prefixes.Add("http://localhost:$fallback/")
  try { $l.Start(); $listener = $l; $Port = $fallback; Log "Starting on port $fallback without self-check" } catch { $l.Close() }
}
if (-not $listener) { Log "Could not open a local port ($Port-$($Port+9))."; exit 1 }
Log "Server v$VERSION started on port $Port$(if ($Report) { ' (report run)' }) (PowerShell $($PSVersionTable.PSVersion))"

# Relay runs in a pool so one slow source does not hold up the others.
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
    $req.Accept = 'application/json, text/plain, text/csv, */*'
    $req.Headers.Add('Accept-Language', 'ko-KR,ko;q=0.9,en-US;q=0.8,en;q=0.7')
    $req.AutomaticDecompression = [Net.DecompressionMethods]::GZip -bor [Net.DecompressionMethods]::Deflate
    $req.Timeout = 12000; $req.ReadWriteTimeout = 12000
    switch -Wildcard ($uri.Host) {
      '*naver.com'                { $req.Referer = 'https://finance.naver.com/' }
      'api.nasdaq.com'            { $req.Referer = 'https://www.nasdaq.com/'; $req.Headers.Add('Origin', 'https://www.nasdaq.com') }
      '*yahoo.com'                { $req.Referer = 'https://finance.yahoo.com/' }
      'production.dataviz.cnn.io' { $req.Referer = 'https://edition.cnn.com/markets/fear-and-greed'; $req.Headers.Add('Origin', 'https://edition.cnn.com') }
    }
    # SEC asks for an app name + contact e-mail (entered in the app, kept on this PC only)
    $ua2 = $ctx.Request.QueryString['ua']
    if ($ua2 -and $uri.Host -like '*sec.gov') { $req.UserAgent = $ua2 }
    # OpenFIGI CUSIP -> ticker lookup is a POST with a small JSON body
    $bd = $ctx.Request.QueryString['b']
    if ($bd -and $uri.Host -eq 'api.openfigi.com') {
      $req.Method = 'POST'; $req.ContentType = 'application/json'
      $bb = [Text.Encoding]::UTF8.GetBytes($bd); $req.ContentLength = $bb.Length
      $rs = $req.GetRequestStream(); $rs.Write($bb, 0, $bb.Length); $rs.Close()
    }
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
$script:reportDone = $false
$reportProfile = Join-Path $root 'report-profile'
if ($Report) {
  $b = Find-Browser
  if (-not $b) {
    Log 'Report: no Edge/Chrome found'
    $c = Get-TgConfig; if ($c -and $c.token -and $c.chatId) { try { Send-Telegram $c.token $c.chatId 'GNI PAPA 일일 시그널: Edge 또는 Chrome 브라우저를 찾지 못해 리포트를 만들지 못했습니다.' } catch {} }
    $listener.Stop(); exit 1
  }
  Start-Process -FilePath $b -ArgumentList @('--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--mute-audio', "--user-data-dir=`"$reportProfile`"", "http://localhost:$Port/#report") | Out-Null
  $deadline = (Get-Date).AddMinutes(8)
} else {
  Open-Window "http://localhost:$Port/"
}
$task = $listener.GetContextAsync()
while ($true) {
  if ($script:reportDone) { Start-Sleep -Milliseconds 500; break }
  if ($Report -and (Get-Date) -gt $deadline) { Log 'Report: timed out'; break }
  # tidy finished relay jobs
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
      SendText $ctx 200 "GNI-PAPA|$VERSION"
    } elseif ($path -eq '/api/state' -and $ctx.Request.HttpMethod -eq 'GET') {
      if (Test-Path $stateFile) { Send $ctx 200 ([IO.File]::ReadAllBytes($stateFile)) 'application/json; charset=utf-8' } else { SendJson $ctx 404 @{ error = 'no state' } }
    } elseif ($path -eq '/api/state') {
      if (-not (Post-Ok $ctx)) { SendJson $ctx 403 @{ error = 'forbidden' } }
      else { $t = ReadBody $ctx; [IO.File]::WriteAllText($stateFile, $t, (New-Object Text.UTF8Encoding($false))); SendJson $ctx 200 @{ ok = $true } }
    } elseif ($path -eq '/api/telegram' -and $ctx.Request.HttpMethod -eq 'GET') {
      SendJson $ctx 200 (Tg-Public (Get-TgConfig))
    } elseif ($path -like '/api/telegram*' -or $path -like '/api/report/*' -or $path -eq '/api/notify') {
      if (-not (Post-Ok $ctx)) { SendJson $ctx 403 @{ error = 'forbidden' } }
      else {
        $in = $null; $raw = ReadBody $ctx; if ($raw) { try { $in = $raw | ConvertFrom-Json } catch {} }
        $c = Get-TgConfig
        try {
          switch ($path) {
            '/api/telegram' {
              $token = [string]$in.token; if (-not $token -and $c) { $token = [string]$c.token }
              if (-not $token) { SendJson $ctx 400 @{ error = '봇 토큰을 입력하세요.' }; break }
              $new = [ordered]@{ token = $token; chatId = [string]$in.chatId; times = $in.times; include = $in.include }
              [IO.File]::WriteAllText($cfgFile, ($new | ConvertTo-Json -Depth 6), (New-Object Text.UTF8Encoding($false)))
              $taskError = ''
              try { Register-Report $in.times } catch { $taskError = $_.Exception.Message; Log "schedule failed: $taskError" }
              $pub = Tg-Public (Get-TgConfig); $pub.taskError = $taskError
              SendJson $ctx 200 $pub
            }
            '/api/telegram/detect' {
              $token = [string]$in.token; if (-not $token -and $c) { $token = [string]$c.token }
              if (-not $token) { SendJson $ctx 400 @{ error = '봇 토큰을 먼저 입력하세요.' }; break }
              $r = Invoke-RestMethod -Uri "https://api.telegram.org/bot$token/getUpdates" -TimeoutSec 15
              $chats = @(); $seen = @{}
              foreach ($u in $r.result) {
                $m = $null; if ($u.message) { $m = $u.message } elseif ($u.channel_post) { $m = $u.channel_post }
                if ($m -and -not $seen.ContainsKey([string]$m.chat.id)) {
                  $seen[[string]$m.chat.id] = 1
                  $nm = [string]$m.chat.title; if (-not $nm) { $nm = ("$($m.chat.first_name) $($m.chat.last_name)").Trim() }
                  $chats += @{ id = [string]$m.chat.id; name = $nm }
                }
              }
              SendJson $ctx 200 @{ chats = $chats }
            }
            '/api/telegram/test' {
              if (-not ($c -and $c.token -and $c.chatId)) { SendJson $ctx 400 @{ error = '먼저 저장하세요.' }; break }
              Send-Telegram $c.token $c.chatId "<b>GNI PAPA TRADING LOUNGE</b>`n텔레그램 알림이 연결되었습니다. 매일 신호 요약을 이 대화로 보내드립니다."
              SendJson $ctx 200 @{ ok = $true }
            }
            '/api/notify' {
              if (-not ($c -and $c.token -and $c.chatId)) { SendJson $ctx 400 @{ error = 'not configured' }; break }
              Send-Telegram $c.token $c.chatId ([string]$in.text); Log 'Report sent to Telegram'
              SendJson $ctx 200 @{ ok = $true }
            }
            '/api/report/run' {
              if (-not ($c -and $c.token -and $c.chatId)) { SendJson $ctx 400 @{ error = '먼저 저장하세요.' }; break }
              $psExe = Join-Path $env:WINDIR 'System32\WindowsPowerShell\v1.0\powershell.exe'
              Start-Process -FilePath $psExe -WindowStyle Hidden -ArgumentList @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-File', "`"$(Join-Path $root 'server.ps1')`"", '-Report') | Out-Null
              SendJson $ctx 200 @{ ok = $true }
            }
            '/api/report/done' { $script:reportDone = $true; SendJson $ctx 200 @{ ok = $true } }
            '/api/telegram/secret' {
              # GitHub auto-send helper: the app copies these to the clipboard so the user can paste them into GitHub secrets (local page only)
              if (-not $c -or -not $c.token -or -not $c.chatId) { SendJson $ctx 400 @{ error = '먼저 위에서 텔레그램 토큰과 Chat ID를 저장하세요.' } }
              else { SendJson $ctx 200 @{ token = [string]$c.token; chatId = [string]$c.chatId } }
            }
            '/api/telegram/reset' {
              if (Test-Path $cfgFile) { Remove-Item -LiteralPath $cfgFile -Force }
              Unregister-ScheduledTask -TaskName $TaskName -Confirm:$false -ErrorAction SilentlyContinue
              Log 'Telegram settings reset'
              SendJson $ctx 200 (Tg-Public $null)
            }
            default { SendJson $ctx 404 @{ error = 'not found' } }
          }
        } catch { $msg = Tg-ErrorText $_; Log "telegram: $msg"; try { SendJson $ctx 502 @{ error = $msg } } catch {} }
      }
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
if ($Report) {
  if (-not $script:reportDone) {
    $c = Get-TgConfig
    if ($c -and $c.token -and $c.chatId) { try { Send-Telegram $c.token $c.chatId 'GNI PAPA 일일 시그널: 시간 안에 리포트를 만들지 못했습니다. 바탕화면 앱의 연결 진단을 확인하세요.' } catch {} }
  }
  # close the headless browser used for the report
  try {
    Get-CimInstance Win32_Process -Filter "Name='msedge.exe' OR Name='chrome.exe'" |
      Where-Object { $_.CommandLine -like '*report-profile*' } |
      ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
  } catch {}
  Log 'Report run finished.'
} else { Log 'Window closed; server stopped.' }
$listener.Stop(); $pool.Close()
