param([Parameter(Mandatory=$true)][string]$Dest)
# GNI PAPA COIN INVESTMENT - desktop shortcut that starts the local server (server.ps1) with PowerShell, window hidden.
$desk = [Environment]::GetFolderPath('Desktop')
$s = (New-Object -ComObject WScript.Shell).CreateShortcut((Join-Path $desk 'GNI PAPA COIN INVESTMENT.lnk'))
$s.TargetPath = Join-Path $env:WINDIR 'System32\WindowsPowerShell\v1.0\powershell.exe'
$s.Arguments = '-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "' + (Join-Path $Dest 'server.ps1') + '"'
$s.WorkingDirectory = $Dest
$s.WindowStyle = 7
$s.IconLocation = (Join-Path $env:WINDIR 'System32\imageres.dll') + ',-1023'
$s.Description = 'GNI PAPA COIN INVESTMENT'
$s.Save()
Write-Host "Shortcut created on $desk"
