@echo off
powershell -NoProfile -Command "Unregister-ScheduledTask -TaskName 'GNI PAPA Daily Signal' -Confirm:$false -ErrorAction SilentlyContinue" >nul 2>&1
powershell -NoProfile -Command "Get-CimInstance Win32_Process -Filter \"Name='powershell.exe'\" | Where-Object { $_.ProcessId -ne $PID -and $_.CommandLine -like '*GNIPapaTradingLounge*server.ps1*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }"
powershell -NoProfile -Command "Remove-Item -LiteralPath (Join-Path ([Environment]::GetFolderPath('Desktop')) 'GNI PAPA TRADING LOUNGE.lnk') -ErrorAction SilentlyContinue"
rmdir /S /Q "%LOCALAPPDATA%\GNIPapaTradingLounge"
echo Removed.
pause
