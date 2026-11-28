#!/bin/bash
cd "$(dirname "$0")" || exit 1
if ! command -v node >/dev/null 2>&1; then
  echo "Install Node.js LTS from https://nodejs.org, then open this file again."
  read -r -p "Press Enter to close. "
  exit 1
fi
if [ ! -d node_modules/socket.io ]; then
  npm ci --no-audit --no-fund || exit 1
fi
node server.mjs &
game_pid=$!
trap 'kill "$game_pid" 2>/dev/null' EXIT INT TERM
sleep 1
if kill -0 "$game_pid" 2>/dev/null; then
  open "http://localhost:${PORT:-3000}"
  wait "$game_pid"
else
  read -r -p "The game could not start. Read the error above. Press Enter to close. "
fi
