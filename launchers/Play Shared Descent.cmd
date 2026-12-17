@echo off
cd /d "%~dp0.." || exit /b 1
echo Development only. After Vite starts, open a fresh browser profile at
echo http://127.0.0.1:5196/?descentTrial=8^&seed=1001
echo Trial 8. For an earlier save, use its original Trial address.
echo Reed slot 1 depth first, slot 2 full first. Ctrl+C stops this server.
node node_modules/vite/bin/vite.js --host 127.0.0.1 --port 5196 --strictPort
if errorlevel 1 (
  echo Startup failed. If port 5196 is busy, leave the existing server alone and check which window owns it.
  pause
)
