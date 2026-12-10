@echo off
setlocal
cd /d "%~dp0"
set "PATH=%~dp0.tools\node;%~dp0.tools\pnpm;%PATH%"
set "npm_config_cache=%~dp0.tools\npm-cache"
if not exist ".tools\node\node.exe" (echo Portable Node.js is missing. & pause & exit /b 1)
if not exist ".tools\pnpm\pnpm.cmd" (
  echo Installing pnpm for this project...
  call ".tools\node\npm.cmd" install --global --prefix "%~dp0.tools\pnpm" pnpm@10.30.3
  if errorlevel 1 (pause & exit /b 1)
)
if not exist "backend\.env" copy "backend\.env.example" "backend\.env" >nul
if not exist "frontend\.env.local" copy "frontend\.env.example" "frontend\.env.local" >nul
if not exist "node_modules\.modules.yaml" (
  echo Installing project dependencies. Please wait...
  call pnpm.cmd install --frozen-lockfile --store-dir "%~dp0.tools\pnpm-store"
  if errorlevel 1 (pause & exit /b 1)
)
echo.
echo Open http://localhost:3000 after the services start.
echo Keep this terminal open. Press Ctrl+C to stop.
call pnpm.cmd dev
pause
