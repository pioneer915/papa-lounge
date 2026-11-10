# GNI PAPA COIN INVESTMENT - desktop shortcut (Chrome app window, else Edge)
param([string]$Dest)
$cands = @("$env:ProgramFiles\Google\Chrome\Application\chrome.exe", "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe", "$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe", "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe", "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe")
$exe = $cands | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1
if (-not $exe) { Write-Error 'Chrome or Edge not found'; exit 1 }
$url = 'file:///' + (($Dest -replace '\\','/') + '/index.html')
$lnk = Join-Path ([Environment]::GetFolderPath('Desktop')) 'GNI PAPA COIN INVESTMENT.lnk'
$s = (New-Object -ComObject WScript.Shell).CreateShortcut($lnk)
$s.TargetPath = $exe
$s.Arguments = "--app=`"$url`" --user-data-dir=`"$Dest\profile`""
$s.WorkingDirectory = $Dest
$s.Save()
Start-Process -FilePath $exe -ArgumentList $s.Arguments
