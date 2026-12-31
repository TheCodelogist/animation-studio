@echo off
rem Windows: double-click. Checks what is needed, installs on first run, opens the app in the browser.
cd /d "%~dp0"
set URL=http://127.0.0.1:4800
curl -s -o nul %URL% && (echo The app is already running: %URL% & echo If another program opens there, close that program and start again. & start "" %URL% & pause & exit /b 0)
where node >nul 2>nul || (start https://nodejs.org/en/download & echo Node.js not found. Install the LTS version and start again. & pause & exit /b 1)
node -e "const v=process.versions.node.split('.').map(Number);process.exit(v[0]>22||(v[0]==22&&v[1]>=13)?0:1)" || (start https://nodejs.org/en/download & echo Node.js is too old. Install the LTS version and start again. & pause & exit /b 1)
if exist "%USERPROFILE%\.local\bin" set "PATH=%USERPROFILE%\.local\bin;%PATH%"
rem the app starts .exe files only, not the .cmd files npm makes
where claude.exe >nul 2>nul || where codex.exe >nul 2>nul || if not exist "%LOCALAPPDATA%\agy\bin\agy.exe" echo No AI agent found. You can open and render the samples. To make your own animations, install one: README.md has the commands.
rem run it: Windows has a python.exe that only opens the Store
set PYOK=
py -3 -c "" >nul 2>nul && set PYOK=1
python -c "import sys;sys.exit(sys.version_info[0]!=3)" >nul 2>nul && set PYOK=1
if not defined PYOK (start https://www.python.org/downloads/ & echo Python 3 is needed. Install it, tick "Add python.exe to PATH" and start again. & pause & exit /b 1)
rem the kept copy of package.json shows when an update needs a new install
fc /b package.json node_modules\.installed >nul 2>nul || (
  echo First-time setup, may take a few minutes...
  call npm install --no-audit --no-fund || (echo npm install failed. The lines above say why; often it is the internet connection. & pause & exit /b 1)
  call npx playwright install chromium || (echo Could not install the browser component. & pause & exit /b 1)
  copy /y package.json node_modules\.installed >nul
)
rem rebuild every start: cheap enough, and never serves an old build after an update
call npx next build || (echo Build failed. & pause & exit /b 1)
echo Opening: %URL%  (close this window to stop)
if not defined NO_OPEN start "" /b cmd /c "ping -n 5 127.0.0.1 >nul & start %URL%"
call npx next start -H 127.0.0.1 -p 4800
pause
