@echo off
set "DEST=%LOCALAPPDATA%\GNIPapaCoin"
del /Q "%USERPROFILE%\Desktop\GNI PAPA COIN INVESTMENT.lnk" 2>nul
powershell -NoProfile -Command "Remove-Item -LiteralPath ([Environment]::GetFolderPath(Desktop) + \GNI PAPA COIN INVESTMENT.lnk) -ErrorAction SilentlyContinue"
if exist "%DEST%" rmdir /S /Q "%DEST%"
echo GNI PAPA COIN INVESTMENT removed.
pause
