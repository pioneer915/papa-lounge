@echo off
setlocal
set "DEST=%LOCALAPPDATA%\GNIPapaCoin"
echo Installing GNI PAPA COIN INVESTMENT to %DEST% ...
if not exist "%DEST%" mkdir "%DEST%"
echo Stopping the app if it is running ...
powershell -NoProfile -Command "Get-CimInstance Win32_Process -Filter \"Name='powershell.exe'\" | Where-Object { $_.ProcessId -ne $PID -and $_.CommandLine -like '*GNIPapaCoin*server.ps1*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }" >nul 2>&1
for %%F in (index.html server.ps1) do copy /Y "%~dp0coin\%%F" "%DEST%\" >nul || goto :fail
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0coin\make-coin-shortcut.ps1" -Dest "%DEST%" || goto :fail
echo.
echo Done. Opening the app now. Next time use the desktop icon "GNI PAPA COIN INVESTMENT".
start "" /min powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "%DEST%\server.ps1"
pause
exit /b 0
:fail
echo Install failed. See the message above.
pause
exit /b 1
