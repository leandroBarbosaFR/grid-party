@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Install Node.js LTS from https://nodejs.org, then open this file again.
  pause
  exit /b 1
)
if not exist node_modules\socket.io (
  call npm ci --no-audit --no-fund
  if errorlevel 1 (
    pause
    exit /b 1
  )
)
if not defined PORT set PORT=3000
start "" "http://localhost:%PORT%"
node server.mjs
pause
