@echo off
setlocal
set "DEST=%LOCALAPPDATA%\GNIPapaCoin"
echo Installing GNI PAPA COIN INVESTMENT to %DEST% ...
if not exist "%DEST%" mkdir "%DEST%"
copy /Y "%~dp0coin\index.html" "%DEST%\" >nul || goto :fail
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0coin\make-coin-shortcut.ps1" -Dest "%DEST%" || goto :fail
echo.
echo Done. Next time use the desktop icon "GNI PAPA COIN INVESTMENT".
pause
exit /b 0
:fail
echo Install failed. See the message above.
pause
exit /b 1
