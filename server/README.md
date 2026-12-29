# TZ Racing — multiplayer server

A tiny relay server (one file, **no dependencies**, Node.js 18 or newer). The game itself runs on every phone; the server only

* keeps the sessions ("rooms", 4-letter codes, up to 8 players each),
* forwards the cars' positions to the other players ~15 times a second,
* runs the race clock (everybody starts on the same server-timed GO) and ranks the finishers.

> **I could not host a server for you.** The game needs a server address to go online. Pick one of the options below
> (all free), then put the address in the game: **ONLINE → SERVER**, or permanently in `src/net/config.js`.

## Option 1 — Render.com (free, reachable from anywhere)
1. Upload this whole project to a GitHub repository (the same one that builds the APK).
2. Render.com → **New → Blueprint** → choose the repo. It reads `render.yaml` (root folder `server/`, free plan, health check `/health`).
3. When it is live you get an address like `tz-racing-server.onrender.com`. In the game: **ONLINE → SERVER** → type that address.
4. The free plan *sleeps after ~15 minutes without players*: the first player then waits 30–60 seconds while it wakes up
   (the game shows “Waking up the server…”). Opening the ONLINE screen already wakes it.

Any other host works the same way — Fly.io, Railway, a VPS, anything that runs Node or Docker (`Dockerfile` included).
`https://` hosts are used with `wss://` automatically.

## Option 2 — A PC on the same Wi-Fi (or the phone's hotspot)
* Windows: install Node.js (nodejs.org), double-click `start-server.bat`.   Linux / macOS: `sh start-server.sh`
* Find the PC's IP (`ipconfig` → IPv4, e.g. `192.168.1.20`) and enter  `192.168.1.20:8080`  in the game (**ONLINE → SERVER**).
  Everybody must be on the same Wi-Fi. Allow Node through the Windows firewall when asked.

## Option 3 — One phone is the server (Termux)
Install Termux, then `pkg install nodejs`, copy the `server/` folder and run `node server.js`. Turn on that phone's hotspot, connect the
other phones to it and enter the hotspot IP (usually `192.168.43.1:8080`).

## Settings (environment variables)
`PORT` (default 8080) · `MAX_CONN` (default 3000 players) · `MAX_PER_IP` (default 24) · `QUIET=1` (no log lines)

## Check it
* `http://YOUR-ADDRESS/` shows `{"online":…,"rooms":…}` in a browser, `/health` answers `ok`.
* `node test.js` runs 53 protocol tests (sessions, state relay, races, results, abuse limits).

## Notes
* Protocol version is `PROTO` in `server.js` and `NET_PROTO` in `src/net/net.js`; they must match (the game tells the player to update when not).
* Cars are simulated on each phone, so this is a **trusting** server (fine for friends; it is not cheat-proof). It does clamp finish times,
  rate-limit messages and cap connections.
* Nothing is stored: when the last player leaves, the session is gone.
