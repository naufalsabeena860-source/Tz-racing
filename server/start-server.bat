@echo off
REM TZ Racing server for Windows (needs Node.js from nodejs.org). Double-click this file.
echo Starting TZ Racing server on port 8080 ...
echo Players on the same Wi-Fi enter:  ws://YOUR-PC-IP:8080   (run "ipconfig" to see the IPv4 address)
node server.js
pause
