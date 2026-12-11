# GNI PAPA TRADING LOUNGE - local quote server v5 (Windows PowerShell 5.1+, no install needed)
# Serves index.html on http://localhost:48765/ (next free port if busy) and relays requests to free public quote sources.
# - Replaces any older running copy on start, handles several requests at once, exits ~3 minutes after the window closes.
# - Confirms the port really reaches this server (self-check without proxy); opens the app in its own browser profile.
# - v6: Telegram daily signal report. '-Report' runs the app without a window (headless browser), sends the report, then exits.
param([int]$Port = 48765, [switch]$Report, [switch]$Auto, [string]$Mkt = 'US')
# v12: '-Auto' = automatic US trading run (Kiwoom) without a window, like '-Report' (scheduled Mon-Fri 23:45)
if ($Auto) { $Report = $true; $Port = 48776; if ($Mkt -eq 'KR') { $Port = 48777 } } elseif ($Report) { $Port = 48775 }   # report runs on its own ports so it never disturbs the open app
$ErrorActionPreference = 'Stop'
$VERSION = '20'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
[Net.ServicePointManager]::DefaultConnectionLimit = 16
$root = $PSScriptRoot
$allowed = @('fchart.stock.naver.com','api.finance.naver.com','ac.stock.naver.com','m.stock.naver.com','news.google.com','translate.googleapis.com','query1.finance.yahoo.com','query2.finance.yahoo.com','stooq.com','stooq.pl','api.nasdaq.com','api.frankfurter.dev','api.frankfurter.app','production.dataviz.cnn.io','companiesmarketcap.com','stockanalysis.com','data.sec.gov','www.sec.gov','api.openfigi.com','disclosures-clerk.house.gov','fred.stlouisfed.org')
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

# ---------- Kiwoom REST API (2026-11-26 auto-trading step 2: US stocks, semi-automatic) ----------
# Keys are kept only on this PC, encrypted with Windows DPAPI for the current user (kiwoom.json). The app never receives them back.
# Only a short allow-list of US-stock calls is relayed; orders are limit/LOC only, capped per order, and real-account orders stay locked until enabled.
$kwFile = Join-Path $root 'kiwoom.json'
$kwLog = Join-Path $root 'kiwoom-orders.log'
$script:kwTok = @{}
$KW_BASE = @{ demo = 'https://mockapi.kiwoom.com'; real = 'https://api.kiwoom.com' }
$KW_IDS = @{ ka00001 = '/api/dostk/acnt'; kt00001 = '/api/dostk/acnt'; kt00018 = '/api/dostk/acnt'; ka10075 = '/api/dostk/acnt'; kt10000 = '/api/dostk/ordr'; kt10001 = '/api/dostk/ordr'; ust21070 = '/api/us/acnt'; ust21110 = '/api/us/acnt'; ust21050 = '/api/us/acnt'; ust31490 = '/api/us/ordr'; ust20000 = '/api/us/ordr'; ust20001 = '/api/us/ordr' }
function Kw-Load { if (Test-Path $kwFile) { try { return (Get-Content -Path $kwFile -Raw -Encoding UTF8 | ConvertFrom-Json) } catch { Log "kiwoom.json unreadable: $($_.Exception.Message)" } }; return $null }
function Kw-Cfg { $n = [ordered]@{ broker = 'kiwoom'; demo = $null; real = $null; kisDemo = $null; kisReal = $null; geoBlock = $true; allowReal = $false; autoReal = $false; maxUsd = 3000; maxKrw = 3000000 }; $c = Kw-Load; if ($c) { foreach ($q in $c.PSObject.Properties) { $n[$q.Name] = $q.Value } }; return $n }
function Kw-Save($n) { [IO.File]::WriteAllText($kwFile, ($n | ConvertTo-Json -Depth 5), (New-Object Text.UTF8Encoding($false))) }
function Kw-Protect([string]$v) { return (ConvertTo-SecureString -String $v -AsPlainText -Force | ConvertFrom-SecureString) }
function Kw-Plain([string]$enc) { $ss = ConvertTo-SecureString -String $enc; $p = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($ss); try { return [Runtime.InteropServices.Marshal]::PtrToStringBSTR($p) } finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($p) } }
$AutoTask = 'GNI PAPA Auto Trade'
$AutoTaskKR = 'GNI PAPA Auto Trade KR'
$kwLast = Join-Path $root 'kiwoom-last.json'
function Kw-TaskInfo([string]$name) {
  try {
    $null = Get-ScheduledTask -TaskName $name -ErrorAction Stop; $i = Get-ScheduledTaskInfo -TaskName $name -ErrorAction Stop
    $next = ''; $last = ''
    if ($i.NextRunTime) { $next = $i.NextRunTime.ToString('MM-dd HH:mm') }
    if ($i.LastRunTime -and $i.LastRunTime.Year -gt 2000) { $last = $i.LastRunTime.ToString('MM-dd HH:mm') }
    return @{ exists = $true; next = $next; last = $last }
  } catch { return @{ exists = $false } }
}
function Kw-Schedule([bool]$on) {
  if (-not $on) { foreach ($t in @($AutoTask, $AutoTaskKR)) { Unregister-ScheduledTask -TaskName $t -Confirm:$false -ErrorAction SilentlyContinue }; return }
  $psExe = Join-Path $env:WINDIR 'System32\WindowsPowerShell\v1.0\powershell.exe'
  $set = New-ScheduledTaskSettingsSet -WakeToRun -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Minutes 15) -MultipleInstances IgnoreNew
  # US stocks Mon-Fri 23:45, Korean stocks Mon-Fri 15:10 (20 minutes before the close)
  foreach ($j in @(@($AutoTask, '23:45', '', 'US'), @($AutoTaskKR, '15:10', ' -Mkt KR', 'Korean'))) {
    $arg = '-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "' + (Join-Path $root 'server.ps1') + '" -Auto' + $j[2]
    $action = New-ScheduledTaskAction -Execute $psExe -Argument $arg -WorkingDirectory $root
    $trg = New-ScheduledTaskTrigger -Weekly -DaysOfWeek @('Monday','Tuesday','Wednesday','Thursday','Friday') -At ([datetime]::ParseExact($j[1], 'HH:mm', $null))
    Register-ScheduledTask -TaskName $j[0] -Action $action -Trigger $trg -Settings $set -Description ('GNI PAPA TRADING LOUNGE - automatic ' + $j[3] + ' stock trading, Mon-Fri ' + $j[1]) -Force | Out-Null
  }
}
function Kw-Status {
  $n = Kw-Cfg; $last = $null
  if (Test-Path $kwLast) { try { $last = Get-Content -Path $kwLast -Raw -Encoding UTF8 | ConvertFrom-Json } catch {} }
  $bk = Kw-Broker; $hasD = [bool]$n.demo; $hasR = [bool]$n.real; if ($bk -eq 'kis') { $hasD = [bool]$n.kisDemo; $hasR = [bool]$n.kisReal }
  return @{ broker = $bk; geoBlock = [bool]$n.geoBlock; geo = $script:kwGeo; demo = $hasD; real = $hasR; allowReal = [bool]$n.allowReal; autoReal = [bool]$n.autoReal; maxUsd = [double]$n.maxUsd; maxKrw = [double]$n.maxKrw; task = (Kw-TaskInfo $AutoTask); taskKR = (Kw-TaskInfo $AutoTaskKR); last = $last }
}
# Overseas access block (2026-11-28): before any broker call, check where this PC is on the internet; outside Korea (or unknown) = blocked
$script:kwGeo = $null
function Kw-GeoCc {
  $g = $script:kwGeo
  if ($g -and $g.cc -and $g.until -gt (Get-Date)) { return $g.cc }
  $cc = ''
  try { $t = (Invoke-WebRequest -Uri 'https://www.cloudflare.com/cdn-cgi/trace' -UseBasicParsing -TimeoutSec 8).Content; if ($t -match '(?m)^loc=([A-Z]{2})') { $cc = $Matches[1] } } catch {}
  if (-not $cc) { try { $j = Invoke-RestMethod -Uri 'https://api.country.is/' -TimeoutSec 8; if ([string]$j.country -match '^[A-Z]{2}$') { $cc = [string]$j.country } } catch {} }
  $ttl = 10; if (-not $cc) { $ttl = 1 }
  $script:kwGeo = @{ cc = $cc; at = (Get-Date).ToString('HH:mm'); until = (Get-Date).AddMinutes($ttl) }
  return $cc
}
function Kw-GeoGuard {
  $n = Kw-Cfg; if ($n.geoBlock -eq $false) { return }
  $cc = Kw-GeoCc
  if ($cc -ne 'KR') {
    $w = $cc; if (-not $w) { $w = '확인 안 됨' }
    Log "geo block: $w"
    throw ('해외 접속 차단: 지금 이 PC의 인터넷 위치가 한국이 아니라서(' + $w + ') 증권사 연결을 막았어요.')
  }
}
function Kw-Broker { $n = Kw-Cfg; if ([string]$n.broker -eq 'kis') { return 'kis' }; return 'kiwoom' }

# ---------- Korea Investment & Securities (KIS) Open API (2026-11-28: second broker, same app logic) ----------
# The app keeps speaking the Kiwoom-style ids (ust21110 ...); Kis-Call translates them to KIS calls and answers in the same shape.
$KIS_BASE = @{ demo = 'https://openapivts.koreainvestment.com:29443'; real = 'https://openapi.koreainvestment.com:9443' }
$script:kisTok = @{}
function Kis-Key([string]$mode) { $n = Kw-Cfg; if ($mode -eq 'real') { return $n.kisReal }; return $n.kisDemo }
function Kis-Num($v) { $d = 0.0; [void][double]::TryParse(([string]$v).Replace(',', '').Trim(), [ref]$d); return $d }
function Kis-Acct([string]$mode) {
  $k = Kis-Key $mode; if (-not $k) { throw '먼저 한국투자증권 앱 키와 계좌번호를 저장하세요.' }
  $a = (Kw-Plain ([string]$k.acct)) -replace '\D', ''; if ($a.Length -ne 10) { throw '계좌번호가 10자리가 아닙니다. 다시 저장하세요.' }
  return @{ cano = $a.Substring(0, 8); prd = $a.Substring(8, 2) }
}
function Kis-Http([string]$method, [string]$url, $headers, [string]$json) {
  try {
    if ($method -eq 'GET') { return Invoke-RestMethod -Uri $url -Method Get -Headers $headers -ContentType 'application/json; charset=utf-8' -TimeoutSec 20 }
    return Invoke-RestMethod -Uri $url -Method Post -Headers $headers -ContentType 'application/json; charset=utf-8' -Body ([Text.Encoding]::UTF8.GetBytes($json)) -TimeoutSec 20
  } catch {
    # v17: KIS answers errors with HTTP 500 + a JSON body (rt_cd/msg_cd/msg1). PowerShell 5.1 has already read that body,
    # so take it from ErrorDetails (or rewind the stream) instead of showing only "(500) internal server error".
    $er = $_; if (-not $er.Exception.Response) { throw }   # no answer at all (network): keep the original message
    $txt = ''; $code = ''
    try { $code = [string][int]$er.Exception.Response.StatusCode } catch {}
    if ($er.ErrorDetails -and $er.ErrorDetails.Message) { $txt = [string]$er.ErrorDetails.Message }
    if (-not $txt -and $er.Exception.Response) { try { $st = $er.Exception.Response.GetResponseStream(); if ($st.CanSeek) { $st.Position = 0 }; $sr = New-Object IO.StreamReader($st, [Text.Encoding]::UTF8); $txt = $sr.ReadToEnd(); $sr.Close() } catch {} }
    if ($txt) {
      try { $j = $txt | ConvertFrom-Json; if ($j) { return $j } } catch {}
      $t = $txt.Trim(); if ($t.Length -gt 200) { $t = $t.Substring(0, 200) }
      throw ('한투 서버 오류 (HTTP ' + $code + '): ' + $t)
    }
    throw ('한투 서버가 요청을 거절했어요 (HTTP ' + $code + ', 이유 없음) [HTTP' + $code + ']')
  }
}
function Kis-Token([string]$mode) {
  $t = $script:kisTok[$mode]; if ($t -and $t.exp -gt (Get-Date).AddMinutes(10)) { return $t.tok }
  $k = Kis-Key $mode; if (-not $k) { throw '먼저 한국투자증권 앱 키와 계좌번호를 저장하세요.' }
  $body = @{ grant_type = 'client_credentials'; appkey = (Kw-Plain ([string]$k.appkey)); appsecret = (Kw-Plain ([string]$k.secretkey)) } | ConvertTo-Json -Compress
  $r = Kis-Http 'POST' ($KIS_BASE[$mode] + '/oauth2/tokenP') @{} $body
  if (-not $r.access_token) { $m = [string]$r.error_description; if (-not $m) { $m = [string]$r.msg1 }; throw ('토큰 발급 실패: ' + $m + ' [' + [string]$r.error_code + [string]$r.msg_cd + ']') }
  $exp = (Get-Date).AddHours(20); try { $exp = [datetime]::ParseExact([string]$r.access_token_token_expired, 'yyyy-MM-dd HH:mm:ss', $null) } catch {}
  $script:kisTok[$mode] = @{ tok = [string]$r.access_token; exp = $exp }
  return [string]$r.access_token
}
function Kis-Req([string]$mode, [string]$method, [string]$path, [string]$tr, $data) {
  $k = Kis-Key $mode; $r = $null
  for ($try = 0; $try -lt 3; $try++) {
    $h = @{ 'authorization' = ('Bearer ' + (Kis-Token $mode)); 'appkey' = (Kw-Plain ([string]$k.appkey)); 'appsecret' = (Kw-Plain ([string]$k.secretkey)); 'tr_id' = $tr; 'custtype' = 'P' }
    if ($mode -eq 'demo') { Start-Sleep -Milliseconds 1000 }   # mock accounts allow far fewer calls per second
    $url = $KIS_BASE[$mode] + $path
    try {
      if ($method -eq 'GET') { $q = (@($data.Keys) | ForEach-Object { $_ + '=' + [uri]::EscapeDataString([string]$data[$_]) }) -join '&'; $r = Kis-Http 'GET' ($url + '?' + $q) $h '' }
      else { $r = Kis-Http 'POST' $url $h ($data | ConvertTo-Json -Compress) }
    } catch {
      $em = $_.Exception.Message
      if ($try -lt 2 -and $em -match 'HTTP5') { Start-Sleep -Milliseconds 1500; continue }   # empty 5xx: wait and try again
      Log "KIS $tr failed: $em"; throw ($em + ' (' + $tr + ')')
    }
    $mc = [string]$r.msg_cd
    if ([string]$r.rt_cd -ne '0') { Log "KIS $tr -> $mc $([string]$r.msg1)" }
    if ($mc -match 'EGW0012[0-9]') { $script:kisTok.Remove($mode); continue }
    if ($mc -eq 'EGW00201') { Start-Sleep -Milliseconds 1500; continue }
    break
  }
  return $r
}
function Kis-Ok($r) { if ([string]$r.rt_cd -ne '0') { $m = ([string]$r.msg1).Trim(); if (-not $m) { $m = [string]$r.error_description }; if (-not $m) { $m = '응답 없음' }; throw ($m + ' [' + [string]$r.msg_cd + [string]$r.error_code + ']') } }
function Kis-Ex([string]$s) { if ($s -eq 'NY') { return 'NYSE' }; if ($s -eq 'NA') { return 'AMEX' }; return 'NASD' }
function Kis-ExName([string]$c) { if ($c -like 'NYS*') { return '뉴욕' }; if ($c -like 'AMS*' -or $c -like 'AME*') { return '아멕스' }; return '나스닥' }
function Kis-Call([string]$mode, [string]$id, $body) {
  $a = Kis-Acct $mode; $V = ($mode -eq 'demo')
  if ($id -eq 'ka00001') { return @{ return_code = 0; acctNo = ($a.cano + $a.prd) } }
  if ($id -eq 'kt00001') {
    # qry_tp '3' = cash for Korean stocks (domestic orderable cash); otherwise (US path) no won is counted for KIS
    if ([string]$body.qry_tp -ne '3') { return @{ return_code = 0; entr = '0' } }
    $tr = 'TTTC8908R'; if ($V) { $tr = 'VTTC8908R' }
    $r = Kis-Req $mode 'GET' '/uapi/domestic-stock/v1/trading/inquire-psbl-order' $tr ([ordered]@{ CANO = $a.cano; ACNT_PRDT_CD = $a.prd; PDNO = '005930'; ORD_UNPR = ''; ORD_DVSN = '01'; CMA_EVLU_AMT_ICLD_YN = 'N'; OVRS_ICLD_YN = 'N' })
    Kis-Ok $r; $c = Kis-Num $r.output.ord_psbl_cash
    return @{ return_code = 0; entr = [string]$c; ord_alow_amt = [string]$c }
  }
  if ($id -eq 'kt00018') {
    $tr = 'TTTC8434R'; if ($V) { $tr = 'VTTC8434R' }
    $r = Kis-Req $mode 'GET' '/uapi/domestic-stock/v1/trading/inquire-balance' $tr ([ordered]@{ CANO = $a.cano; ACNT_PRDT_CD = $a.prd; AFHR_FLPR_YN = 'N'; OFL_YN = ''; INQR_DVSN = '02'; UNPR_DVSN = '01'; FUND_STTL_ICLD_YN = 'N'; FNCG_AMT_AUTO_RDPT_YN = 'N'; PRCS_DVSN = '00'; CTX_AREA_FK100 = ''; CTX_AREA_NK100 = '' })
    Kis-Ok $r
    $list = New-Object System.Collections.ArrayList
    foreach ($x in @($r.output1)) { if ($x -and (Kis-Num $x.hldg_qty) -gt 0) { [void]$list.Add(@{ stk_cd = ([string]$x.pdno).Trim(); stk_nm = [string]$x.prdt_name; rmnd_qty = [string]$x.hldg_qty; trde_able_qty = [string]$x.ord_psbl_qty; cur_prc = [string]$x.prpr; evlt_amt = [string]$x.evlu_amt; prft_rt = [string]$x.evlu_pfls_rt }) } }
    return @{ return_code = 0; acnt_evlt_remn_indv_tot = @($list) }
  }
  if ($id -eq 'ka10075') {
    $tr = 'TTTC0081R'; if ($V) { $tr = 'VTTC0081R' }
    $d = (Get-Date).ToString('yyyyMMdd')
    $r = Kis-Req $mode 'GET' '/uapi/domestic-stock/v1/trading/inquire-daily-ccld' $tr ([ordered]@{ CANO = $a.cano; ACNT_PRDT_CD = $a.prd; INQR_STRT_DT = $d; INQR_END_DT = $d; SLL_BUY_DVSN_CD = '00'; PDNO = ([string]$body.stk_cd); CCLD_DVSN = '02'; INQR_DVSN = '00'; INQR_DVSN_3 = '00'; ORD_GNO_BRNO = ''; ODNO = ''; INQR_DVSN_1 = ''; CTX_AREA_FK100 = ''; CTX_AREA_NK100 = ''; EXCG_ID_DVSN_CD = 'KRX' })
    Kis-Ok $r
    $list = New-Object System.Collections.ArrayList
    foreach ($x in @($r.output1)) { if ($x -and (Kis-Num $x.rmn_qty) -gt 0 -and [string]$x.cncl_yn -ne 'Y') { [void]$list.Add(@{ stk_cd = ([string]$x.pdno).Trim(); oso_qty = [string]$x.rmn_qty }) } }
    return @{ return_code = 0; oso = @($list) }
  }
  if ($id -eq 'kt10000' -or $id -eq 'kt10001') {
    $buy = ($id -eq 'kt10000')
    if ($buy) { $tr = 'TTTC0012U'; if ($V) { $tr = 'VTTC0012U' } } else { $tr = 'TTTC0011U'; if ($V) { $tr = 'VTTC0011U' } }
    $sll = ''; if (-not $buy) { $sll = '01' }
    $p = [ordered]@{ CANO = $a.cano; ACNT_PRDT_CD = $a.prd; PDNO = ([string]$body.stk_cd); ORD_DVSN = '00'; ORD_QTY = ([string]$body.ord_qty); ORD_UNPR = ([string]$body.ord_uv); EXCG_ID_DVSN_CD = 'KRX'; SLL_TYPE = $sll; CNDT_PRIC = '' }
    $r = Kis-Req $mode 'POST' '/uapi/domestic-stock/v1/trading/order-cash' $tr $p
    $m = ([string]$r.msg1).Trim(); if ($r.msg_cd) { $m = $m + ' [' + [string]$r.msg_cd + ']' }
    $no = ''; if ($r.output) { $no = [string]$r.output.ODNO }
    $rc = 1; if ([string]$r.rt_cd -eq '0') { $rc = 0 }
    return @{ return_code = $rc; return_msg = $m; ord_no = $no }
  }
  if ($id -eq 'ust31490') { return @{ return_code = 0; krw_ord_rqst_yn = '' } }
  if ($id -eq 'ust21110') {
    $tr = 'TTTS3007R'; if ($V) { $tr = 'VTTS3007R' }
    $r = Kis-Req $mode 'GET' '/uapi/overseas-stock/v1/trading/inquire-psamount' $tr ([ordered]@{ CANO = $a.cano; ACNT_PRDT_CD = $a.prd; OVRS_EXCG_CD = 'NASD'; OVRS_ORD_UNPR = '100'; ITEM_CD = 'QQQ' })
    Kis-Ok $r; $o = $r.output; $amt = 0.0
    foreach ($f in @('ord_psbl_frcr_amt', 'ovrs_ord_psbl_amt', 'frcr_ord_psbl_amt1')) { $v = Kis-Num $o.$f; if ($v -gt $amt) { $amt = $v } }
    return @{ return_code = 0; krw_entra = '0'; result_list = @(@{ crnc_code = 'USD'; fc_ord_alowa = [string]$amt }) }
  }
  if ($id -eq 'ust21070') {
    $tr = 'TTTS3012R'; if ($V) { $tr = 'VTTS3012R' }
    $exs = @('NASD'); if ($V) { $exs = @('NASD', 'NYSE', 'AMEX') }
    $list = New-Object System.Collections.ArrayList; $seen = @{}
    foreach ($ex in $exs) {
      $r = Kis-Req $mode 'GET' '/uapi/overseas-stock/v1/trading/inquire-balance' $tr ([ordered]@{ CANO = $a.cano; ACNT_PRDT_CD = $a.prd; OVRS_EXCG_CD = $ex; TR_CRCY_CD = 'USD'; CTX_AREA_FK200 = ''; CTX_AREA_NK200 = '' })
      Kis-Ok $r
      foreach ($x in @($r.output1)) {
        if (-not $x) { continue }; $sym = ([string]$x.ovrs_pdno).Trim(); if (-not $sym -or $seen[$sym]) { continue }; $seen[$sym] = 1
        [void]$list.Add(@{ stk_cd = $sym; frgn_stk_nm = [string]$x.ovrs_item_name; poss_qty = [string]$x.ovrs_cblc_qty; sell_alowq = [string]$x.ord_psbl_qty; now_pric = [string]$x.now_pric2; evlt_amt = [string]$x.ovrs_stck_evlu_amt; pl_rt = [string]$x.evlu_pfls_rt; stex_nm = (Kis-ExName ([string]$x.ovrs_excg_cd)) })
      }
    }
    return @{ return_code = 0; result_list = @($list) }
  }
  if ($id -eq 'ust21050') {
    # open (unfilled) orders of the current US trading day: order history (inquire-ccnl works for real and mock) filtered by unfilled qty
    $tr = 'TTTS3035R'; if ($V) { $tr = 'VTTS3035R' }
    $et = (Get-Date).AddHours(-14); try { $et = [TimeZoneInfo]::ConvertTimeBySystemTimeZoneId([datetime]::UtcNow, 'Eastern Standard Time') } catch {}
    $d = $et.ToString('yyyyMMdd'); $all = '%'; if ($V) { $all = '' }
    $r = Kis-Req $mode 'GET' '/uapi/overseas-stock/v1/trading/inquire-ccnl' $tr ([ordered]@{ CANO = $a.cano; ACNT_PRDT_CD = $a.prd; PDNO = $all; ORD_STRT_DT = $d; ORD_END_DT = $d; SLL_BUY_DVSN = '00'; CCLD_NCCS_DVSN = '00'; OVRS_EXCG_CD = $all; SORT_SQN = 'DS'; ORD_DT = ''; ORD_GNO_BRNO = ''; ODNO = ''; CTX_AREA_NK200 = ''; CTX_AREA_FK200 = '' })
    Kis-Ok $r
    $list = New-Object System.Collections.ArrayList
    foreach ($x in @($r.output)) { if ($x -and (Kis-Num $x.nccs_qty) -gt 0 -and ([string]$x.prcs_stat_name) -notmatch '거부|취소') { [void]$list.Add(@{ stk_cd = ([string]$x.pdno).Trim(); ord_remnq = [string]$x.nccs_qty }) } }
    return @{ return_code = 0; result_list = @($list) }
  }
  if ($id -eq 'ust20000' -or $id -eq 'ust20001') {
    $buy = ($id -eq 'ust20000')
    if ($buy) { $tr = 'TTTT1002U'; if ($V) { $tr = 'VTTT1002U' } } else { $tr = 'TTTT1006U'; if ($V) { $tr = 'VTTT1001U' } }
    $sll = '00'; if ($buy) { $sll = '' }
    $p = [ordered]@{ CANO = $a.cano; ACNT_PRDT_CD = $a.prd; OVRS_EXCG_CD = (Kis-Ex ([string]$body.stex_tp)); PDNO = ([string]$body.stk_cd); ORD_QTY = ([string]$body.ord_qty); OVRS_ORD_UNPR = ([string]$body.ord_uv); CTAC_TLNO = ''; MGCO_APTM_ODNO = ''; SLL_TYPE = $sll; ORD_SVR_DVSN_CD = '0'; ORD_DVSN = '00' }
    $r = Kis-Req $mode 'POST' '/uapi/overseas-stock/v1/trading/order' $tr $p
    $m = ([string]$r.msg1).Trim(); if ($r.msg_cd) { $m = $m + ' [' + [string]$r.msg_cd + ']' }
    $no = ''; if ($r.output) { $no = [string]$r.output.ODNO }
    $rc = 1; if ([string]$r.rt_cd -eq '0') { $rc = 0 }
    return @{ return_code = $rc; return_msg = $m; ord_no = $no }
  }
  throw "허용되지 않은 요청입니다: $id"
}
function Kw-Token([string]$mode) {
  $t = $script:kwTok[$mode]; if ($t -and $t.exp -gt (Get-Date).AddMinutes(5)) { return $t.tok }
  $n = Kw-Cfg; $k = $n[$mode]; if (-not $k) { throw '먼저 앱 키를 저장하세요.' }
  $body = @{ grant_type = 'client_credentials'; appkey = (Kw-Plain ([string]$k.appkey)); secretkey = (Kw-Plain ([string]$k.secretkey)) } | ConvertTo-Json -Compress
  $r = Invoke-RestMethod -Uri ($KW_BASE[$mode] + '/oauth2/token') -Method Post -ContentType 'application/json;charset=UTF-8' -Body ([Text.Encoding]::UTF8.GetBytes($body)) -TimeoutSec 20
  if (-not $r.token) { throw ('토큰 발급 실패: ' + [string]$r.return_msg) }
  $exp = (Get-Date).AddHours(6); try { $exp = [datetime]::ParseExact([string]$r.expires_dt, 'yyyyMMddHHmmss', $null) } catch {}
  $script:kwTok[$mode] = @{ tok = [string]$r.token; exp = $exp }
  return [string]$r.token
}
function Kw-Call([string]$mode, [string]$id, $body) {
  $url = $KW_IDS[$id]; if (-not $url) { throw "허용되지 않은 요청입니다: $id" }
  if ((Kw-Broker) -eq 'kis') { return (Kis-Call $mode $id $body) }
  $json = '{}'; if ($body) { $json = $body | ConvertTo-Json -Depth 5 -Compress }
  $r = $null
  for ($try = 0; $try -lt 2; $try++) {
    $h = @{ 'api-id' = $id; 'authorization' = ('Bearer ' + (Kw-Token $mode)) }
    $r = Invoke-RestMethod -Uri ($KW_BASE[$mode] + $url) -Method Post -Headers $h -ContentType 'application/json;charset=UTF-8' -Body ([Text.Encoding]::UTF8.GetBytes($json)) -TimeoutSec 20
    if ($try -eq 0 -and (([string]$r.return_code -eq '8005') -or ([string]$r.return_msg -match '8005'))) { $script:kwTok.Remove($mode); continue }
    break
  }
  return $r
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

# ---------- App lock (2026-12-08): password before the app opens ----------
# lock.json keeps only a salted PBKDF2 hash (never the password), the Gmail address for reset codes and its app password (DPAPI).
# The server itself refuses data/relay/broker calls while locked, so skipping the lock screen does not help. Scheduled -Report/-Auto runs are not locked.
$lockFile = Join-Path $root 'lock.json'
$script:lkSess = @{}; $script:lkCode = $null
function Lk-Cfg {
  $n = [ordered]@{ salt = $null; hash = $null; autoMin = 30; email = ''; gmailPass = $null; fails = 0; until = '' }
  if (Test-Path $lockFile) { try { $o = Get-Content -Path $lockFile -Raw -Encoding UTF8 | ConvertFrom-Json; foreach ($k in @($n.Keys)) { if ($o.PSObject.Properties[$k]) { $n[$k] = $o.$k } } } catch { Log "lock.json unreadable: $($_.Exception.Message)" } }
  return $n
}
function Lk-Save($n) { [IO.File]::WriteAllText($lockFile, ($n | ConvertTo-Json -Depth 4), (New-Object Text.UTF8Encoding($false))) }
function Lk-Rand([int]$len) { $b = New-Object byte[] $len; $r = [Security.Cryptography.RandomNumberGenerator]::Create(); $r.GetBytes($b); $r.Dispose(); return ,$b }
function Lk-Hash([string]$pw, [string]$salt) { $d = New-Object Security.Cryptography.Rfc2898DeriveBytes($pw, [Convert]::FromBase64String($salt), 100000); try { return [Convert]::ToBase64String($d.GetBytes(32)) } finally { $d.Dispose() } }
function Lk-On { $n = Lk-Cfg; return [bool]$n.hash }
function Lk-Token($ctx) { $c = $ctx.Request.Cookies['gni_s']; if ($c) { return [string]$c.Value }; return '' }
function Lk-Valid($ctx) {
  $t = Lk-Token $ctx; if (-not $t -or -not $script:lkSess.ContainsKey($t)) { return $false }
  $m = [int](Lk-Cfg).autoMin; if ($m -gt 0 -and ((Get-Date) - $script:lkSess[$t]).TotalMinutes -gt ($m + 1)) { $script:lkSess.Remove($t); return $false }
  return $true
}
function Lk-NewSession($ctx) { $t = -join ((Lk-Rand 24) | ForEach-Object { $_.ToString('x2') }); $script:lkSess[$t] = Get-Date; $ctx.Response.AppendHeader('Set-Cookie', "gni_s=$t; Path=/; HttpOnly; SameSite=Strict") }
function Lk-SetPw($n, [string]$pw) { $s = [Convert]::ToBase64String((Lk-Rand 16)); $n.salt = $s; $n.hash = Lk-Hash $pw $s; $n.fails = 0; $n.until = '' }
function Lk-Mask([string]$e) { if ($e -notmatch '^(.)(.*)(@.+)$') { return '' }; return $Matches[1] + ('*' * [Math]::Min(6, [Math]::Max(2, $Matches[2].Length))) + $Matches[3] }
function Lk-Tg { $c = Get-TgConfig; if ($c -and $c.token -and $c.chatId) { return $c }; return $null }
function Lk-TgSay([string]$t) { $c = Lk-Tg; if ($c) { try { Send-Telegram $c.token $c.chatId $t } catch { Log "lock telegram: $($_.Exception.Message)" } } }
function Lk-Mail([string]$addr, [string]$pass, [string]$subj, [string]$body) {
  $smtp = New-Object Net.Mail.SmtpClient('smtp.gmail.com', 587); $smtp.EnableSsl = $true; $smtp.Timeout = 20000
  $smtp.Credentials = New-Object Net.NetworkCredential($addr, $pass)
  $m = New-Object Net.Mail.MailMessage($addr, $addr, $subj, $body); $m.BodyEncoding = [Text.Encoding]::UTF8; $m.SubjectEncoding = [Text.Encoding]::UTF8
  try { $smtp.Send($m) } finally { $m.Dispose(); $smtp.Dispose() }
}
function Lk-Status($ctx) {
  $n = Lk-Cfg; $on = [bool]$n.hash -and -not $Report
  return @{ on = $on; unlocked = ((-not $on) -or (Lk-Valid $ctx)); min = [int]$n.autoMin; email = (Lk-Mask ([string]$n.email)); tg = [bool](Lk-Tg) }
}

# Stop any other copy of this server (older versions kept running and blocked updates). Report runs are left alone.
if (-not $Report) { try {
  Get-CimInstance Win32_Process -Filter "Name='powershell.exe' OR Name='pwsh.exe'" |
    Where-Object { $_.ProcessId -ne $PID -and $_.CommandLine -like '*server.ps1*' -and $_.CommandLine -like '*GNIPapaTradingLounge*' -and $_.CommandLine -notlike '*-Report*' -and $_.CommandLine -notlike '*-Auto*' } |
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
    # FRED graph CSV (2026-12-08): plain app name instead of a browser name, 30s, then Windows curl.exe as a second try
    $isFred = ($uri.Host -eq 'fred.stlouisfed.org'); $fredUA = 'GNI-PAPA-Lounge/1.0 (personal app)'
    if ($isFred) { $req.UserAgent = $fredUA; $req.Accept = 'text/csv, text/plain, */*'; $req.Timeout = 30000; $req.ReadWriteTimeout = 30000 }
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
    if ($isFred) {
      function Fred-IsCsv([byte[]]$b) { if (-not $b -or $b.Length -lt 20) { return $false }; $h = [Text.Encoding]::ASCII.GetString($b, 0, [Math]::Min(60, $b.Length)); return ($h -match '(observation_date|DATE),') }
      $why = ''; $body = $null
      try {
        $r1 = $req.GetResponse()
        try { $m1 = New-Object System.IO.MemoryStream; $r1.GetResponseStream().CopyTo($m1); $b1 = $m1.ToArray() } finally { $r1.Close() }
        if (Fred-IsCsv $b1) { $body = $b1 } else { $why = 'not csv' }
      } catch {
        $ex = $_.Exception
        while ($ex -and -not ($ex -is [Net.WebException])) { $ex = $ex.InnerException }
        if ($ex -and $ex.Response) { $why = 'HTTP ' + [int]$ex.Response.StatusCode; try { $ex.Response.Close() } catch {} }
        elseif ($ex) { $why = [string]$ex.Status } else { $why = $_.Exception.Message }
      }
      if (-not $body) {
        Log "fred direct failed: $why"
        $cx = Join-Path $env:SystemRoot 'System32\curl.exe'
        if (Test-Path $cx) {
          $tmp = [IO.Path]::GetTempFileName()
          try {
            & $cx -s -L --max-time 60 -A $fredUA -o $tmp $uri.AbsoluteUri 2>$null | Out-Null
            $ec = $LASTEXITCODE; $b2 = [IO.File]::ReadAllBytes($tmp)
            if (Fred-IsCsv $b2) { $body = $b2 } else { $why = "$why / curl $ec" }
          } catch { $why = "$why / curl error" } finally { Remove-Item $tmp -ErrorAction SilentlyContinue }
        } else { $why = "$why / no curl" }
      }
      if ($body) { Send $ctx 200 $body 'text/csv; charset=utf-8'; return }
      Log "fred failed: $why"; SendText $ctx 502 ("FRED " + $why); return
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
$reportProfile = Join-Path $root $(if ($Auto) { 'auto-profile' } else { 'report-profile' })
if ($Report) {
  $b = Find-Browser
  if (-not $b) {
    Log 'Report: no Edge/Chrome found'
    $c = Get-TgConfig; if ($c -and $c.token -and $c.chatId) { try { Send-Telegram $c.token $c.chatId 'GNI PAPA 일일 시그널: Edge 또는 Chrome 브라우저를 찾지 못해 리포트를 만들지 못했습니다.' } catch {} }
    $listener.Stop(); exit 1
  }
  Start-Process -FilePath $b -ArgumentList @('--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--mute-audio', "--user-data-dir=`"$reportProfile`"", ("http://localhost:$Port/#" + $(if ($Auto) { $(if ($Mkt -eq 'KR') { 'auto-kr' } else { 'auto' }) } else { 'report' }))) | Out-Null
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
    # app lock: while locked only the page, ping and the lock calls answer (2026-12-08)
    if (-not $Report -and $path -notlike '/api/lock/*' -and @('/', '/index.html', '/api/ping', '/favicon.ico') -notcontains $path -and (Lk-On) -and -not (Lk-Valid $ctx)) {
      SendJson $ctx 401 @{ locked = $true; error = '잠겨 있어요' }
    } elseif ($path -eq '/' -or $path -eq '/index.html') {
      Send $ctx 200 ([IO.File]::ReadAllBytes((Join-Path $root 'index.html'))) 'text/html; charset=utf-8'
    } elseif ($path -eq '/api/ping') {
      SendText $ctx 200 "GNI-PAPA|$VERSION"
    } elseif ($path -eq '/api/state' -and $ctx.Request.HttpMethod -eq 'GET') {
      if (Test-Path $stateFile) { Send $ctx 200 ([IO.File]::ReadAllBytes($stateFile)) 'application/json; charset=utf-8' } else { SendJson $ctx 404 @{ error = 'no state' } }
    } elseif ($path -eq '/api/state') {
      if (-not (Post-Ok $ctx)) { SendJson $ctx 403 @{ error = 'forbidden' } }
      else { $t = ReadBody $ctx; [IO.File]::WriteAllText($stateFile, $t, (New-Object Text.UTF8Encoding($false))); SendJson $ctx 200 @{ ok = $true } }
    } elseif ($path -eq '/api/gn' -and $ctx.Request.HttpMethod -eq 'GET') {
      # 🌟 지니 추천 모의 포트폴리오 기록 (2026-12-11) - app and scheduled report share this file
      $gf = Join-Path $root 'gn.json'
      if (Test-Path $gf) { Send $ctx 200 ([IO.File]::ReadAllBytes($gf)) 'application/json; charset=utf-8' } else { Send $ctx 200 ([Text.Encoding]::UTF8.GetBytes('{}')) 'application/json; charset=utf-8' }
    } elseif ($path -eq '/api/gn') {
      if (-not (Post-Ok $ctx)) { SendJson $ctx 403 @{ error = 'forbidden' } }
      else { $t = ReadBody $ctx; if ($t.Length -gt 3000000) { SendJson $ctx 413 @{ error = 'too large' } } else { [IO.File]::WriteAllText((Join-Path $root 'gn.json'), $t, (New-Object Text.UTF8Encoding($false))); SendJson $ctx 200 @{ ok = $true } } }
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
    } elseif ($path -like '/api/kiwoom/*') {
      if (-not (Post-Ok $ctx)) { SendJson $ctx 403 @{ error = 'forbidden' } }
      else {
        $in = $null; $raw = ReadBody $ctx; if ($raw) { try { $in = $raw | ConvertFrom-Json } catch {} }
        try {
          $mode = [string]$in.mode; if ($mode -ne 'real') { $mode = 'demo' }
          switch ($path) {
            '/api/kiwoom/status' { SendJson $ctx 200 (Kw-Status) }
            '/api/kiwoom/keys' {
              Kw-GeoGuard
              $ak = ([string]$in.appkey).Trim(); $sk = ([string]$in.secretkey).Trim()
              if (-not $ak -or -not $sk) { SendJson $ctx 400 @{ error = '앱 키와 시크릿 키를 모두 넣으세요.' }; break }
              if ((Kw-Broker) -eq 'kis') {
                $ac = ([string]$in.acct) -replace '\D', ''; if ($ac.Length -eq 8) { $ac = $ac + '01' }
                if ($ac.Length -ne 10) { SendJson $ctx 400 @{ error = '계좌번호 10자리(앞 8자리 + 뒤 2자리, 예: 12345678-01)를 넣으세요.' }; break }
                $slot = 'kisDemo'; $other = 'real'; $oslot = 'kisReal'; if ($mode -eq 'real') { $slot = 'kisReal'; $other = 'demo'; $oslot = 'kisDemo' }
                $n = Kw-Cfg; $n[$slot] = @{ appkey = (Kw-Protect $ak); secretkey = (Kw-Protect $sk); acct = (Kw-Protect $ac) }; Kw-Save $n; $script:kisTok = @{}
                try { $null = Kis-Token $mode; Log "KIS $mode key saved (token ok)"; SendJson $ctx 200 (Kw-Status) }
                catch {
                  $em = $_.Exception.Message
                  # a mock key does not work on the real server and vice versa: try the other one and move the key there if it works
                  $n2 = Kw-Cfg; $n2[$oslot] = $n2[$slot]; $n2[$slot] = $null; Kw-Save $n2
                  try { $null = Kis-Token $other; Log "KIS key moved $mode -> $other (token ok)"; $st = Kw-Status; $st.moved = $other; SendJson $ctx 200 $st }
                  catch { $n3 = Kw-Cfg; $n3[$slot] = $n3[$oslot]; $n3[$oslot] = $null; Kw-Save $n3; $script:kisTok = @{}; Log "KIS $mode key saved (token failed)"; $st = Kw-Status; $st.warn = ('저장했지만 연결 확인 실패: ' + $em); SendJson $ctx 200 $st }
                }
                break
              }
              $n = Kw-Cfg; $n[$mode] = @{ appkey = (Kw-Protect $ak); secretkey = (Kw-Protect $sk) }; Kw-Save $n; $script:kwTok.Remove($mode)
              try { $null = Kw-Token $mode; Log "Kiwoom $mode key saved (token ok)"; SendJson $ctx 200 (Kw-Status) }
              catch {
                $em = $_.Exception.Message
                if ($em -match '8030') {
                  # 8030 = key belongs to the other account type (real vs mock): move it there and try again (orders on real stay locked)
                  $other = 'real'; if ($mode -eq 'real') { $other = 'demo' }
                  $n2 = Kw-Cfg; $n2[$other] = $n2[$mode]; $n2[$mode] = $null; Kw-Save $n2; $script:kwTok.Remove($mode); $script:kwTok.Remove($other)
                  try { $null = Kw-Token $other; Log "Kiwoom key moved $mode -> $other (token ok)"; $st = Kw-Status; $st.moved = $other; SendJson $ctx 200 $st }
                  catch { Log "Kiwoom key moved $mode -> $other (token failed)"; $st = Kw-Status; $st.moved = $other; $st.warn = ('연결 확인 실패: ' + $_.Exception.Message); SendJson $ctx 200 $st }
                } else { Log "Kiwoom $mode key saved (token failed)"; $st = Kw-Status; $st.warn = ('저장했지만 연결 확인 실패: ' + $em); SendJson $ctx 200 $st }
              }
            }
            '/api/kiwoom/settings' {
              $n = Kw-Cfg
              if ([string]$in.broker -eq 'kis' -or [string]$in.broker -eq 'kiwoom') { $n.broker = [string]$in.broker; $script:kwTok = @{}; $script:kisTok = @{} }
              if ($in.geoBlock -eq $true) { $n.geoBlock = $true } elseif ($in.geoBlock -eq $false) { $n.geoBlock = $false }
              if ($in.geoCheck -eq $true) { $script:kwGeo = $null; $null = Kw-GeoCc }
              if ($null -ne $in.maxKrw) { $m = [double]$in.maxKrw; if ($m -ge 10000 -and $m -le 100000000) { $n.maxKrw = $m } }
              if ($null -ne $in.maxUsd) { $m = [double]$in.maxUsd; if ($m -gt 0 -and $m -le 100000) { $n.maxUsd = $m } }
              if ($in.allowReal -eq $true) { if ([string]$in.confirm -ne '실전') { SendJson $ctx 400 @{ error = "실전을 열려면 '실전'이라고 입력하세요." }; break }; $n.allowReal = $true }
              elseif ($in.allowReal -eq $false) { $n.allowReal = $false; $n.autoReal = $false }
              if ($in.autoReal -eq $true) { if ([string]$in.confirm -ne '실전 자동') { SendJson $ctx 400 @{ error = "실전 자동을 켜려면 '실전 자동'이라고 입력하세요." }; break }; if (-not $n.allowReal) { SendJson $ctx 400 @{ error = '먼저 실전 열기를 하세요.' }; break }; $n.autoReal = $true }
              elseif ($in.autoReal -eq $false) { $n.autoReal = $false }
              Kw-Save $n; Log "Kiwoom settings: broker=$($n.broker) geoBlock=$($n.geoBlock) allowReal=$($n.allowReal) autoReal=$($n.autoReal) maxUsd=$($n.maxUsd) maxKrw=$($n.maxKrw)"; SendJson $ctx 200 (Kw-Status)
            }
            '/api/kiwoom/schedule' { Kw-Schedule ($in.on -eq $true); Log "Kiwoom auto schedule: $($in.on -eq $true)"; SendJson $ctx 200 (Kw-Status) }
            '/api/kiwoom/last' {
              if ($in.rec) { [IO.File]::WriteAllText($kwLast, ($in.rec | ConvertTo-Json -Depth 5), (New-Object Text.UTF8Encoding($false))) }
              SendJson $ctx 200 @{ ok = $true }
            }
            '/api/kiwoom/reset' {
              # removes only the keys of the chosen broker (settings stay)
              $n = Kw-Cfg; if ((Kw-Broker) -eq 'kis') { $n.kisDemo = $null; $n.kisReal = $null } else { $n.demo = $null; $n.real = $null }
              Kw-Save $n; $script:kwTok = @{}; $script:kisTok = @{}; Log "$(Kw-Broker) keys removed"; SendJson $ctx 200 (Kw-Status)
            }
            '/api/kiwoom/call' {
              Kw-GeoGuard
              $id = [string]$in.id; $b = $in.body
              if ($id -eq 'ust20000' -or $id -eq 'ust20001' -or $id -eq 'kt10000' -or $id -eq 'kt10001') {
                $dom = ($id -like 'kt1000*')
                $n = Kw-Cfg
                if ($mode -eq 'real' -and -not $n.allowReal) { SendJson $ctx 403 @{ error = '실전 주문이 잠겨 있습니다.' }; break }
                $isAuto = ($in.auto -eq $true)
                if ($mode -eq 'real' -and $isAuto -and -not $n.autoReal) { SendJson $ctx 403 @{ error = '실전 자동 주문이 꺼져 있습니다.' }; break }
                $tp = [string]$b.trde_tp; $amt = [double]$b.ord_qty * [double]$b.ord_uv
                if ($dom) {
                  if ($tp -ne '0') { SendJson $ctx 400 @{ error = '지정가 주문만 허용됩니다.' }; break }
                  if (-not ($amt -gt 0) -or $amt -gt [double]$n.maxKrw) { SendJson $ctx 400 @{ error = ('국내 1회 주문 한도 초과 (최대 ' + $n.maxKrw + '원)') }; break }
                } else {
                  if ($tp -ne '00' -and $tp -ne '30') { SendJson $ctx 400 @{ error = '지정가·LOC 주문만 허용됩니다.' }; break }
                  if (-not ($amt -gt 0) -or $amt -gt [double]$n.maxUsd) { SendJson $ctx 400 @{ error = ('1회 주문 한도 초과 (최대 $' + $n.maxUsd + ')') }; break }
                }
                $r = Kw-Call $mode $id $b
                try { Add-Content -Path $kwLog -Value ("{0:yyyy-MM-dd HH:mm:ss} {1} {2} {3} {4}x{5} -> {6} {7}" -f (Get-Date), ((Kw-Broker) + '/' + $mode + $(if ($isAuto) { '/auto' } else { '' })), $id, [string]$b.stk_cd, [string]$b.ord_qty, [string]$b.ord_uv, [string]$r.return_code, [string]$r.return_msg) } catch {}
                SendJson $ctx 200 $r
              } else { SendJson $ctx 200 (Kw-Call $mode $id $b) }
            }
            default { SendJson $ctx 404 @{ error = 'not found' } }
          }
        } catch { $m = $_.Exception.Message; Log "kiwoom: $m"; try { SendJson $ctx 502 @{ error = $m } } catch {} }
      }
    } elseif ($path -like '/api/lock/*') {
      if ($path -eq '/api/lock/status') { SendJson $ctx 200 (Lk-Status $ctx) }
      elseif (-not (Post-Ok $ctx)) { SendJson $ctx 403 @{ error = 'forbidden' } }
      else {
        $in = $null; $raw = ReadBody $ctx; if ($raw) { try { $in = $raw | ConvertFrom-Json } catch {} }
        try {
          $n = Lk-Cfg; $on = [bool]$n.hash; $ok = (-not $on) -or (Lk-Valid $ctx)
          switch ($path) {
            '/api/lock/unlock' {
              if (-not $on) { SendJson $ctx 200 @{ ok = $true }; break }
              if ($n.until) { $w = [int]([datetime]::Parse([string]$n.until) - (Get-Date)).TotalSeconds; if ($w -gt 0) { SendJson $ctx 429 @{ error = "5번 틀려서 잠시 막혔어요. $([Math]::Ceiling($w / 60))분 뒤 다시 해 주세요." }; break } }
              if ((Lk-Hash ([string]$in.pw) ([string]$n.salt)) -eq $n.hash) { $n.fails = 0; $n.until = ''; Lk-Save $n; Lk-NewSession $ctx; SendJson $ctx 200 @{ ok = $true }; break }
              $n.fails = [int]$n.fails + 1
              if ($n.fails -ge 5) { $n.fails = 0; $n.until = (Get-Date).AddMinutes(5).ToString('o'); Lk-Save $n; Log 'lock: 5 wrong passwords'; Lk-TgSay '🔒 GNI PAPA: 앱 비밀번호가 5번 틀렸어요. 5분 동안 입력을 막았습니다. 대표님이 아니라면 PC를 확인하세요.'; SendJson $ctx 429 @{ error = '5번 틀려서 5분 동안 막았어요.' }; break }
              Lk-Save $n; SendJson $ctx 401 @{ error = "비밀번호가 맞지 않아요 ($($n.fails)/5)" }
            }
            '/api/lock/lock' { $t = Lk-Token $ctx; if ($t) { $script:lkSess.Remove($t) }; SendJson $ctx 200 @{ ok = $true } }
            '/api/lock/touch' { $t = Lk-Token $ctx; $v = $on -and (Lk-Valid $ctx); if ($v) { $script:lkSess[$t] = Get-Date }; SendJson $ctx 200 @{ ok = ((-not $on) -or $v) } }
            '/api/lock/set' {
              if (-not $ok) { SendJson $ctx 401 @{ error = '잠겨 있어요. 먼저 비밀번호로 여세요.' }; break }
              $needCur = $on -and ($in.off -eq $true -or $in.pw)
              if ($needCur -and (Lk-Hash ([string]$in.cur) ([string]$n.salt)) -ne $n.hash) { SendJson $ctx 401 @{ error = '지금 비밀번호가 맞지 않아요.' }; break }
              if ($in.off -eq $true) { Remove-Item -Path $lockFile -Force -ErrorAction SilentlyContinue; $script:lkSess = @{}; Log 'lock: turned off'; SendJson $ctx 200 (Lk-Status $ctx); break }
              if ($in.pw) { if (([string]$in.pw).Length -lt 6) { SendJson $ctx 400 @{ error = '비밀번호는 6자리 이상으로 정해 주세요.' }; break }; Lk-SetPw $n ([string]$in.pw); Log 'lock: password set' }
              if ($in -and $in.PSObject.Properties['autoMin']) { $m = [int]$in.autoMin; if (@(0, 10, 30, 60) -contains $m) { $n.autoMin = $m } }
              if ($in -and $in.PSObject.Properties['email']) {
                $e = ([string]$in.email).Trim()
                if (-not $e) { $n.email = ''; $n.gmailPass = $null }
                elseif ($e -notmatch '^[^@\s]+@[^@\s]+\.[^@\s]+$') { SendJson $ctx 400 @{ error = '이메일 주소를 확인해 주세요.' }; break }
                else { $n.email = $e; $gp = ([string]$in.gmailPass) -replace '\s', ''; if ($gp) { $n.gmailPass = Kw-Protect $gp } }
              }
              if (-not $n.hash) { SendJson $ctx 400 @{ error = '먼저 비밀번호를 정해 주세요.' }; break }
              Lk-Save $n; if ($in.pw) { $script:lkSess = @{}; Lk-NewSession $ctx }
              SendJson $ctx 200 (Lk-Status $ctx)
            }
            '/api/lock/mailtest' {
              if (-not $ok) { SendJson $ctx 401 @{ error = '잠겨 있어요.' }; break }
              $e = ([string]$in.email).Trim(); $gp = ([string]$in.gmailPass) -replace '\s', ''
              if (-not $gp -and $n.gmailPass -and $e -eq $n.email) { $gp = Kw-Plain ([string]$n.gmailPass) }
              if (-not $e -or -not $gp) { SendJson $ctx 400 @{ error = 'Gmail 주소와 앱 비밀번호(16자리)를 넣어 주세요.' }; break }
              try { Lk-Mail $e $gp 'GNI PAPA 테스트 메일' "GNI PAPA TRADING LOUNGE`r`n`r`n비밀번호 찾기용 이메일 연결이 잘 됐어요." ; SendJson $ctx 200 @{ ok = $true } }
              catch { $m = $_.Exception.Message; Log "lock mail: $m"; SendJson $ctx 502 @{ error = "메일을 보내지 못했어요 — Gmail 주소와 앱 비밀번호(구글 계정 비밀번호 아님)를 확인해 주세요. ($m)" } }
            }
            '/api/lock/forgot' {
              if (-not $on) { SendJson $ctx 400 @{ error = '잠금이 꺼져 있어요.' }; break }
              if ($script:lkCode -and ((Get-Date) - $script:lkCode.at).TotalSeconds -lt 60) { SendJson $ctx 429 @{ error = '코드를 방금 보냈어요. 1분 뒤에 다시 받을 수 있어요.' }; break }
              $code = ([BitConverter]::ToUInt32((Lk-Rand 4), 0) % 1000000).ToString('D6')
              $msg = "GNI PAPA 비밀번호 찾기 코드: $code`r`n10분 안에 앱에 입력하세요. 대표님이 요청한 게 아니라면 무시하고 PC를 확인하세요."
              if ([string]$in.via -eq 'email') {
                if (-not $n.email -or -not $n.gmailPass) { SendJson $ctx 400 @{ error = '이메일이 설정되어 있지 않아요.' }; break }
                Lk-Mail ([string]$n.email) (Kw-Plain ([string]$n.gmailPass)) 'GNI PAPA 비밀번호 찾기 코드' $msg; $to = Lk-Mask ([string]$n.email)
              } else {
                $c = Lk-Tg; if (-not $c) { SendJson $ctx 400 @{ error = '텔레그램이 연결되어 있지 않아요.' }; break }
                Send-Telegram $c.token $c.chatId ('🔑 ' + $msg); $to = '텔레그램'
              }
              $script:lkCode = @{ code = $code; at = Get-Date; tries = 0 }; Log "lock: reset code sent ($($in.via))"; SendJson $ctx 200 @{ ok = $true; to = $to }
            }
            '/api/lock/reset' {
              $k = $script:lkCode
              if (-not $k -or ((Get-Date) - $k.at).TotalMinutes -gt 10) { $script:lkCode = $null; SendJson $ctx 400 @{ error = '코드가 없거나 10분이 지났어요. 코드를 다시 받아 주세요.' }; break }
              if ([string]$in.code -ne $k.code) { $k.tries = [int]$k.tries + 1; if ($k.tries -ge 5) { $script:lkCode = $null; SendJson $ctx 400 @{ error = '코드가 5번 틀렸어요. 코드를 다시 받아 주세요.' } } else { SendJson $ctx 400 @{ error = "코드가 맞지 않아요 ($($k.tries)/5)" } }; break }
              if (([string]$in.pw).Length -lt 6) { SendJson $ctx 400 @{ error = '새 비밀번호는 6자리 이상으로 정해 주세요.' }; break }
              Lk-SetPw $n ([string]$in.pw); Lk-Save $n; $script:lkCode = $null; $script:lkSess = @{}; Lk-NewSession $ctx; Log 'lock: password reset by code'
              Lk-TgSay '🔒 GNI PAPA: 앱 비밀번호가 새로 바뀌었어요. 대표님이 아니라면 바로 확인하세요.'; SendJson $ctx 200 @{ ok = $true }
            }
            '/api/lock/wipe' {
              if ([string]$in.confirm -ne '초기화') { SendJson $ctx 400 @{ error = "확인 칸에 '초기화'를 입력해 주세요." }; break }
              # last resort: password, broker keys and automatic trading schedule all go away, so nobody can reset the lock and then place orders
              Remove-Item -Path $lockFile -Force -ErrorAction SilentlyContinue; Remove-Item -Path $kwFile -Force -ErrorAction SilentlyContinue
              try { Kw-Schedule $false } catch {}; $script:kwTok = @{}; $script:kisTok = @{}; $script:lkSess = @{}; $script:lkCode = $null
              Log 'lock: full reset (password + broker keys + auto trading schedule removed)'
              Lk-TgSay '⚠ GNI PAPA: 앱 잠금이 전체 초기화됐어요. 증권사 열쇠와 자동매매 예약도 지웠습니다. 대표님이 아니라면 PC를 확인하세요.'
              SendJson $ctx 200 @{ ok = $true }
            }
            default { SendJson $ctx 404 @{ error = 'not found' } }
          }
        } catch { $m = $_.Exception.Message; Log "lock: $m"; try { SendJson $ctx 502 @{ error = $m } } catch {} }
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
    if ($c -and $c.token -and $c.chatId) { try { if ($Auto) { Send-Telegram $c.token $c.chatId 'GNI PAPA 자동매매: 시간 안에 끝나지 않았습니다. 바탕화면 앱의 자동매매 창을 확인하세요.' } else { Send-Telegram $c.token $c.chatId 'GNI PAPA 일일 시그널: 시간 안에 리포트를 만들지 못했습니다. 바탕화면 앱의 연결 진단을 확인하세요.' } } catch {} }
  }
  # close the headless browser used for the report
  try {
    Get-CimInstance Win32_Process -Filter "Name='msedge.exe' OR Name='chrome.exe'" |
      Where-Object { $_.CommandLine -like ('*' + (Split-Path $reportProfile -Leaf) + '*') } |
      ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
  } catch {}
  Log 'Report run finished.'
} else { Log 'Window closed; server stopped.' }
$listener.Stop(); $pool.Close()
