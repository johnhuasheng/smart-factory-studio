@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Please install Node.js 24 LTS, then launch again.
  pause
  exit /b 1
)
if not exist "dist\index.html" (
  call npm ci
  if errorlevel 1 goto fail
  call npm run build
  if errorlevel 1 goto fail
)
if /i "%~1"=="--no-open" (
  node scripts\serve.mjs
) else (
  node scripts\serve.mjs --open
)
if errorlevel 1 goto fail
exit /b 0
:fail
echo Startup failed. Check the message above.
pause
exit /b 1

