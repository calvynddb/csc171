@echo off
setlocal
cd /d "%~dp0.." || goto failed
node -e "const s=require('node:net').createServer();s.on('error',e=>{console.error(e.message);process.exit(1)});s.listen(5187,'127.0.0.1',()=>s.close())"
if errorlevel 1 (
  echo Cannot reserve port 5187. If the game is running, use its existing window.
  goto failed
)
set "OUT=node_modules/.cache/below-the-bell-5187"
echo Building Below the Bell...
call npm.cmd run build -- --outDir "%OUT%"
if errorlevel 1 goto failed

echo Keep this window open during play. The game loads sprites as you enter rooms.
echo For a fresh pair, use a new Chrome Incognito session.
echo Press Ctrl+C here to stop. Open the Local URL only after Vite prints it.
call ".\node_modules\.bin\vite.cmd" preview --outDir "%OUT%" --host 127.0.0.1 --port 5187 --strictPort
if errorlevel 1 goto failed
exit /b 0

:failed
echo Below the Bell could not start. Check the error above.
pause
exit /b 1
