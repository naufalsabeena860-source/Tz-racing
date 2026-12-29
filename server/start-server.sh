#!/bin/sh
# TZ Racing server for Linux / macOS / Termux (needs Node.js 18+).   sh start-server.sh
cd "$(dirname "$0")" || exit 1
echo "Starting TZ Racing server on port ${PORT:-8080}"
echo "Players on the same Wi-Fi enter:  ws://YOUR-IP:${PORT:-8080}"
exec node server.js
