#!/bin/bash
# Mac: double-click. Linux: bash StartOnLinux.sh. Checks what is needed, installs on first run, opens the app in the browser.
cd "$(dirname "$0")" || exit 1
URL=http://127.0.0.1:4800
say() { printf "\n\033[1m%s\033[0m\n" "$1"; }
mac() { [ "$(uname)" = Darwin ]; }
browse() { [ -n "$NO_OPEN" ] || if mac; then open "$1"; else xdg-open "$1" >/dev/null 2>&1; fi; }
fail() { printf "\n\033[31m%s\033[0m\n" "$1"; read -r -p "Press Enter to close…"; exit 1; }

if curl -s -o /dev/null "$URL"; then
  say "The app is already running: $URL"
  echo "If another program opens there, close that program and start again."
  browse "$URL"; exit 0
fi
command -v node >/dev/null || { browse "https://nodejs.org/en/download"; fail "Node.js not found. Install the LTS version from https://nodejs.org and start again."; }
node -e "const [a,b]=process.versions.node.split(\".\").map(Number);process.exit(a>22||(a===22&&b>=13)?0:1)" || fail "Node.js is too old. Install the LTS version from https://nodejs.org and start again."
export PATH="$HOME/.local/bin:$PATH"
command -v claude >/dev/null || command -v codex >/dev/null || command -v agy >/dev/null || say "No AI agent found. You can open and render the samples. To make your own animations, install one: README.md has the commands."
if ! python3 -c 1 2>/dev/null; then
  mac || fail "Python 3 is needed. Install it (Ubuntu, Debian: sudo apt install python3) and start again."
  xcode-select --install 2>/dev/null; fail "Python 3 is needed. Click 'Install' in the window that opened, wait until it is done and start again."
fi

if [ ! -d node_modules ] || [ package.json -nt node_modules/.installed ]; then
  say "First-time setup (may take a few minutes)…"
  npm install --no-audit --no-fund || fail "npm install failed. The lines above say why; often it is the internet connection."
  # Linux also needs system libraries for the browser; that asks for your password (Ubuntu and Debian only)
  { ! mac && npx playwright install --with-deps chromium; } || npx playwright install chromium || fail "Could not install the browser component."
  touch node_modules/.installed
fi
if [ ! -f .next/BUILD_ID ] || [ -n "$(find src kit styles story package.json -newer .next/BUILD_ID -type f 2>/dev/null | head -1)" ]; then
  say "Preparing the app…"; npx next build || fail "Build failed."
fi
say "Opening: $URL  (close this window to stop)"
(sleep 3; browse "$URL") &
npx next start -H 127.0.0.1 -p 4800 || fail "The app stopped."
