@echo off
setlocal
cd /d "%~dp0.." || exit /b 1
node scripts/play-paired-study.mjs
if errorlevel 1 pause
