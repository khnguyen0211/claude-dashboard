@echo off
rem Start the dashboard, or restart it if one is already running (double-click, or run from any terminal).
rem 1. stops the server listening on the dashboard port (PORT, default 4317) with scripts\autostart\stop-dashboard.ps1
rem 2. waits until the port is free
rem 3. runs `npm start` (build web/ + start) in THIS window: logs stay visible, Ctrl+C stops it.
rem Keep this file ASCII.
setlocal
cd /d "%~dp0"
if "%PORT%"=="" set PORT=4317
title Claude Account Dashboard - port %PORT%

powershell -NoProfile -ExecutionPolicy Bypass -File "scripts\autostart\stop-dashboard.ps1"

rem The old process may hold the port for a moment after it is killed
set /a tries=0
:wait_port
powershell -NoProfile -Command "if (Get-NetTCPConnection -LocalPort %PORT% -State Listen -ErrorAction SilentlyContinue) { exit 1 }"
if errorlevel 1 (
  set /a tries+=1
  if %tries% geq 20 (
    echo Port %PORT% is still in use after 20 seconds. Close the program that uses it, then run this again.
    pause
    exit /b 1
  )
  timeout /t 1 /nobreak >nul
  goto wait_port
)

echo Building and starting the server at http://localhost:%PORT% ...
call npm start
echo.
echo The server has stopped.
pause
