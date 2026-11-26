@echo off
setlocal
set "DEST=%LOCALAPPDATA%\GNIPapaTradingLounge"
echo Installing GNI PAPA TRADING LOUNGE to %DEST% ...
if not exist "%DEST%" mkdir "%DEST%"
if exist "%DEST%\launch.vbs" del /Q "%DEST%\launch.vbs"
echo Stopping the app if it is running ...
powershell -NoProfile -Command "Get-CimInstance Win32_Process -Filter \"Name='powershell.exe'\" | Where-Object { $_.ProcessId -ne $PID -and $_.CommandLine -like '*GNIPapaTradingLounge*server.ps1*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }" >nul 2>&1
for %%F in (index.html server.ps1 icon.ico) do copy /Y "%~dp0app\%%F" "%DEST%\" >nul || goto :fail
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0app\make-shortcut.ps1" -Dest "%DEST%" || goto :fail
echo.
echo Done. Opening the app now. Next time use the desktop icon "GNI PAPA TRADING LOUNGE".
start "" /min powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "%DEST%\server.ps1"
pause
exit /b 0
:fail
echo Install failed. See the message above.
pause
exit /b 1
