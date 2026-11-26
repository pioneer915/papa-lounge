param([Parameter(Mandatory=$true)][string]$Dest)
# Desktop shortcut that starts the local server with PowerShell directly (VBScript is being removed from Windows).
$desk = [Environment]::GetFolderPath('Desktop')
$s = (New-Object -ComObject WScript.Shell).CreateShortcut((Join-Path $desk 'GNI PAPA TRADING LOUNGE.lnk'))
$s.TargetPath = Join-Path $env:WINDIR 'System32\WindowsPowerShell\v1.0\powershell.exe'
$s.Arguments = '-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "' + (Join-Path $Dest 'server.ps1') + '"'
$s.WorkingDirectory = $Dest
$s.WindowStyle = 7
$ico = Join-Path $Dest 'icon.ico'
if (Test-Path $ico) { $s.IconLocation = $ico + ',0' } else { $s.IconLocation = (Join-Path $env:WINDIR 'System32\imageres.dll') + ',-1023' }   # app icon (2026-11-26: GP candles)
$s.Description = 'GNI PAPA TRADING LOUNGE'
$s.Save()
Write-Host "Shortcut created on $desk"
