@echo off
REM MacReady launcher: runs the bundled Electron binary directly,
REM so Node.js/npm do not need to be installed on the host.
REM   MacReady.bat              normal launch
REM   MacReady.bat --debug      launch with debug logging (%APPDATA%\MacReady\visualizer.log)
REM   MacReady.bat --selftest   run backend/Lemonade link checks and exit
cd /d "%~dp0"
if /I "%~1"=="--selftest" (
    "node_modules\electron\dist\electron.exe" . --no-sandbox --selftest
    exit /b %ERRORLEVEL%
)
start "" "node_modules\electron\dist\electron.exe" . --no-sandbox %*
exit
