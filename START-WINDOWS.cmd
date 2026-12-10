@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (echo Please install Node.js 22 LTS first. & pause & exit /b 1)
where pnpm >nul 2>nul
if errorlevel 1 (echo Please run: npm install -g pnpm@10.30.3 & pause & exit /b 1)
if not exist backend\.env copy backend\.env.example backend\.env >nul
if not exist frontend\.env.local copy frontend\.env.example frontend\.env.local >nul
if not exist node_modules call pnpm install --frozen-lockfile
if errorlevel 1 (pause & exit /b 1)
echo Open http://localhost:3000 after both services start. Press Ctrl+C to stop.
call pnpm dev
pause
