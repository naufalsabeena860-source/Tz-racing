# TZ Racing  (v2.2) — open-world 3D racing game

> **മലയാളം സംഗ്രഹം** താഴെ കൊടുത്തിട്ടുണ്ട് · English first.

TZ Racing is a 3D racing game with a **5 km open-world island** (town, forests, lakes, a red-mesa desert, two snow mountains with spiral
roads, an airstrip), **11 event types with medals**, and a **dealership with 22 original cars** that you buy with the money you win.
Everything is generated in code (terrain, roads, trees, buildings, cars, textures, sounds) – there are **no art or audio files**,
so the project is small (≈ 300 KB of source) and runs offline.

* Opening screen: **“TZ RACING — PRESENTS”**, then the title screen and main menu.
* Every car’s number plate reads **TZ RACING**.
* **Not an HTML page with HTML buttons**: a multi-file source project. A WebGL2 renderer draws the 3D world and the whole UI
  (menus, HUD, dealership, garage, map) is drawn in-engine on a canvas.

## What changed in v2.2 — online multiplayer
* **Online sessions for up to 8 players** in the same open world: **MAIN MENU → ONLINE MULTIPLAYER** → *Quick Match* (public session),
  *Private Session* (share the 4-letter code) or *Join with Code*. Friends' cars drive around the island with name tags, minimap dots,
  car-to-car contact (host can switch it off), quick-chat phrases and an on-screen keyboard for typing.
* **Online circuit race**: the host starts a race from the RACE flag or *Pause → Players*; everybody gets a grid slot and a countdown on the
  *server's* clock, positions update live, finish times are ranked by the server and paid out as cash + XP. Host picks laps (1–5) and weather.
* **Zero-dependency server** in [`server/`](server/README.md) (Node 18+, one file, 53 protocol tests): deploy it free on Render.com
  (`render.yaml` included), run it on a PC (`start-server.bat`) or on a phone (Termux). The game has no built-in server address: set it in
  *ONLINE → SERVER* or in `src/net/config.js`.
* Netcode: each phone simulates its own car, sends its state ~15×/s, other cars are interpolated ~170 ms in the past (Hermite), automatic
  reconnect into the same session, clock sync, Android `INTERNET` permission + cleartext (LAN `ws://`) enabled.
* Offline play is unchanged. While in a session the world never pauses (no traffic or bots online; solo events are locked until you leave).

## What changed in v2.1
* **Stability** – `src/game/safe.js`: crash-loop guard + **Safe mode** (auto-enabled after an unexpected close), adaptive resolution,
  NaN / out-of-world / stuck-car recovery, WebGL context-lost handling; Android shell recreates the WebView if its render process dies.
  Cars are now held still during race countdowns (they used to roll backwards on the grid).
* **Bigger world** – 5.12 km × 5.12 km island, **Red Mesa Desert** (dunes, mesas, cacti), **Alpine Peak** with snow and a 4.5 km spiral road,
  **Dune Camp**, **Alpine Lodge**, **Mesa Airstrip** (1.2 km runway, tower, hangars), 3 lakes, 13 fast-travel points, 1024² island map.
* **11 events** (Events hub in the main menu, gold / silver / bronze medals, scaled to the car you drive):
  Circuit Race · Time Attack · Elimination · Summit Climb · Alpine Ascent · Summit Descent · Alpine Descent · Desert Dash ·
  Airstrip Drag (half mile) · Drift Attack (90 s, x1→x5 chain multiplier) · Dune Bash (off-road gates against the clock).
* **22 original cars** in classes D → S (class + PI badge, drive-train, price ladder in the dealership). No real brands.
* **Car mods** – drop in your own `.glb` car models, see [`mods/README.md`](mods/README.md).
* **Graphics pass** – extra post-processing (grade, bloom, god-rays), terrain micro-relief, biome-aware terrain shader (sand / rock / snow), better car bodies, glass and interiors.
* **UI/UX** – new Events hub, class badges, medals page in Records, two-column map list, cleaner HUD panels, minimap fixed for the bigger map.

## Features
| | |
|---|---|
| **Graphics** | WebGL2 · PBR-style car paint (clear-coat + flakes) · dynamic sun shadows · 4× MSAA · bloom · ACES tone-mapping · height fog · water · speed blur · sunset / day / night / rain (+ dynamic weather) · 3 quality tiers + automatic quality adaption + Safe mode |
| **Open world** | 5.1 km island: town, beach, forests, desert, snow peaks, lakes, highways, coins to collect, fuel/nitro stations, drift plaza, jumps, fast-travel map |
| **Events** | 11 event types, medals, bonus cash, records |
| **Dealership & garage** | 22 cars ($0 → $520,000) · buy with race / climb / coin money · engine, nitro, tyre & brake upgrades (5 levels) · 12 paints · 5 rim styles |
| **Progression** | XP & levels, 13 challenges with cash rewards, daily bonus, records, auto-save |
| **Controls** | Touch buttons, steering wheel or **tilt** (settings) · keyboard (arrows / WASD, Space = handbrake, Shift = nitro, R = reset, C = camera, M = map, Esc = pause) · Android Back button |
| **Sound** | Fully synthesised engine, tyres, nitro, wind and music (WebAudio) |

> Car names are original (Nova GT, Bolt M4, Stallion V8, TZ Viper, Falcon 911, Dune R4, Aurora GT, Shadow R, Inferno 720, Phantom X, …) – no real brands are used.
> Online play needs a server that **you** start (see `server/README.md`) – the game cannot work without one, and I could not host one for you.

## Honest notes (please read)
* The engine is a **custom WebGL2 engine, not Unreal Engine**. Unreal projects need the Unreal Editor (tens of GB) and cannot run inside an Android WebView;
  a port would be a separate project. The look is *stylised* (Forza-Horizon-like open world, sunsets, bloom), **not photorealistic**.
* The car models are **procedural originals**. The project cannot download car files from the internet; use the mod loader to add your own licensed `.glb` cars.
* I could only test in a desktop browser with software rendering. **Real-phone performance has not been measured** – if a phone is slow, use
  Settings → Graphics → Low (or Safe mode). Tell me the phone model and what happens, and I can tune it.
* **Multiplayer has been tested with two desktop-browser clients against the local server** (join by code, remote cars, chat, race, results,
  reconnect). It has **not** been tested over the real internet, on real phones, or with more than two players at once.
* The Gradle / APK build has not been run here (no network in the build sandbox) – build it with GitHub Actions or Android Studio (below).

## Run it on a PC (to try / develop)
```bash
python3 -m http.server 8000        # in this folder
# open http://localhost:8000 in Chrome / Edge / Firefox   (index.html also works by double-click)
```
Needs a browser with **WebGL2**. The first load generates the island (a few seconds).

## Build the Android APK
The Android app (`android/`) is a thin full-screen WebView shell around the game. Two ways:

**A) GitHub (no installation needed)**
1. Create a GitHub repository and upload everything in this folder (keep the `.github` folder).
2. Open the repository → **Actions → “Build TZ Racing APK” → Run workflow** (it also runs on every push).
3. When it finishes, download the **TZRacing-apk** artifact → `app-debug.apk` → copy it to your phone and install (allow “install unknown apps”).

**B) Android Studio**
1. `python3 tools/sync_android.py` (copies `index.html`, `src/` and `mods/` into `android/app/src/main/assets/`; already done in this ZIP).
2. Open the `android/` folder in Android Studio → **Build → Build APK(s)**  (or `cd android && ./gradlew assembleDebug`).
3. APK: `android/app/build/outputs/apk/debug/app-debug.apk`.

Works on Android 5+ with an up-to-date **Android System WebView / Chrome** (WebGL2 → practically every phone since ~2017).
If you change anything in `src/` or `mods/`, run `tools/sync_android.py` again before building.

## Project layout
```
index.html                 loads the scripts below (classic <script> files, no bundler needed)
src/core/      math, noise, mesh builder, procedural textures, GLSL shaders, weather presets, WebGL2 renderer
src/world/     island data (def), terrain + biomes + LOD chunks, road network, props (trees/rocks/cacti), town, circuit, hubs (places), world/map/POIs
src/cars/      car catalogue + procedural car models, vehicle physics, AI driver, mod loader
src/game/      game loop & camera, save data, audio, particles, input, modes (free roam / race / climb), events, stability (safe.js)
src/ui/        canvas UI toolkit, in-game HUD, all screens (splash, title, menu, events, dealership, garage, settings, map…)
src/net/       online client (connection, clock sync, interpolation, sessions, online race, name tags, quick chat)
server/        multiplayer relay server (Node, no dependencies) + Dockerfile + start scripts + tests;  render.yaml = Render.com blueprint
src/main.js    start-up, Android Back / lifecycle hooks
mods/          drop-in car mods (see mods/README.md)
android/       Android Studio / Gradle project (WebView shell, icons, Gradle wrapper)
.github/       workflow that builds the APK in the cloud
tools/         headless-Chromium test scripts + sync_android.py + glb_to_mod.py
docs/screens/  screenshots
```
Handy tuning spots: car stats & prices `src/cars/cars.js` · events & medal factors `src/game/events.js` · rewards `src/game/modes.js` ·
upgrade prices `src/game/save.js` · island shape / biomes / hubs `src/world/def.js` · weather looks `src/core/weather.js` · stability limits `src/game/safe.js`.

## Tests (optional – need Python + Playwright/Chromium)
`tools/shot.py` (boot + menus) · `tools/drive.py` (free-roam, race, climb with the keyboard) · `tools/screens.py` (all menu screens) ·
`tools/soak.py` (visits every point of interest and drives randomly – NaN / out-of-world / error check) ·
`tools/ui_shots.py` (events hub + event HUDs) · `tools/drift_test.py`, `tools/event_runs.py` (scripted event runs) ·
`tools/mp_test.py` (**two-browser multiplayer test**: needs node) · `server/test.js` (53 server protocol tests, plain `node test.js`) ·
`tools/calib_events.py` (medal-time calibration for all cars) · `tools/world_check.py` (world build + map image).
Software rendering is slow (seconds per frame) – the scripts use long time-outs.

---

# മലയാളം

**TZ Racing v2.2** — 5 km ഓപ്പൺ വേൾഡ് ദ്വീപ് (ടൗൺ, കാട്, തടാകങ്ങൾ, ചുവന്ന മരുഭൂമി, മഞ്ഞുമലകൾ, എയർസ്ട്രിപ്പ്), 11 തരം ഇവന്റുകൾ (മെഡലുകളോടെ), **22 ഒറിജിനൽ കാറുകളുള്ള ഡീലർഷിപ്പ്** എന്നിവയുള്ള 3D റേസിംഗ് ഗെയിം.

* ആപ്പ് തുറക്കുമ്പോൾ ആദ്യം **“TZ RACING — PRESENTS”** വരും; എല്ലാ കാറുകളുടെയും നമ്പർ പ്ലേറ്റിൽ **TZ RACING** എന്നാണ്.
* ഫുൾ HTML പേജ് അല്ല — `src/` ഫോൾഡറിൽ വേർതിരിച്ച ഫയലുകളായുള്ള പ്രോജക്റ്റ്. 3D-യും മെനു/HUD/ഡീലർഷിപ്പ്/മാപ്പ് UI-യും എല്ലാം എൻജിൻ ക്യാൻവാസിൽ വരയ്ക്കുന്നു.
* **സ്റ്റെബിലിറ്റി:** Safe mode, ക്രാഷ്-ലൂപ്പ് ഗാർഡ്, ഓട്ടോ ക്വാളിറ്റി, കാർ കുടുങ്ങിയാൽ/ലോകത്തിന് പുറത്തുപോയാൽ റീസെറ്റ്.
* **ഇവന്റുകൾ:** സർക്യൂട്ട് റേസ്, ടൈം അറ്റാക്ക്, എലിമിനേഷൻ, സമ്മിറ്റ് ക്ലൈമ്പ്, ആൽപൈൻ അസെന്റ്, രണ്ട് ഡിസന്റുകൾ, ഡെസേർട്ട് ഡാഷ്, എയർസ്ട്രിപ്പ് ഡ്രാഗ്, ഡ്രിഫ്റ്റ് അറ്റാക്ക്, ഡ്യൂൺ ബാഷ്.
* **ഓൺലൈൻ മൾട്ടിപ്ലേയർ (v2.2):** മെയിൻ മെനു → *ONLINE MULTIPLAYER* → Quick Match / Private Session (4 അക്ഷര കോഡ് കൂട്ടുകാർക്ക് കൊടുക്കുക) / Join with Code.
  8 പേർ വരെ ഒരേ ഓപ്പൺ വേൾഡിൽ; പേര് ടാഗ്, മിനിമാപ്പിൽ കുത്തുകൾ, ക്വിക്ക് ചാറ്റ്, ഹോസ്റ്റിന് സർക്യൂട്ട് റേസ് തുടങ്ങാം (സെർവർ ക്ലോക്കിൽ കൗണ്ട്ഡൗൺ, റാങ്ക് അനുസരിച്ച് ക്യാഷ്/XP).
  **പ്രധാനം:** ഓൺലൈൻ ആകാൻ ഒരു സെർവർ വേണം — `server/` ഫോൾഡറിലുണ്ട് (Render.com-ൽ ഫ്രീ ആയി, അല്ലെങ്കിൽ PC-യിൽ `start-server.bat`). ഞാൻ ഇവിടെ നിന്ന് സെർവർ ഹോസ്റ്റ് ചെയ്യാൻ പറ്റില്ല;
  സെർവർ വിലാസം ഗെയിമിൽ *ONLINE → SERVER*-ൽ കൊടുക്കുക (വിശദമായി `server/README.md`).
* **കാർ മോഡ്സ്:** സ്വന്തം `.glb` കാർ മോഡലുകൾ `mods/` വഴി ചേർക്കാം (`mods/README.md` നോക്കുക).

**ശ്രദ്ധിക്കുക:** ഇത് Unreal Engine അല്ല — സ്വന്തം WebGL2 എൻജിനാണ്; ഗ്രാഫിക്സ് ഫോട്ടോറിയലിസ്റ്റിക് അല്ല, "stylised" ആണ്. ഇന്റർനെറ്റിൽ നിന്ന് കാർ ഫയലുകൾ ഡൗൺലോഡ് ചെയ്യാൻ എനിക്ക് കഴിയില്ല. യഥാർത്ഥ ഫോണിലെ പെർഫോമൻസ് ടെസ്റ്റ് ചെയ്തിട്ടില്ല.

**APK എങ്ങനെ കിട്ടും:** GitHub-ൽ ഈ ഫോൾഡർ മുഴുവൻ അപ്‌ലോഡ് ചെയ്ത് *Actions → Build TZ Racing APK → Run workflow* ക്ലിക്ക് ചെയ്യുക; കഴിഞ്ഞാൽ `app-debug.apk` ഡൗൺലോഡ് ചെയ്ത് ഫോണിൽ ഇൻസ്റ്റാൾ ചെയ്യാം. അല്ലെങ്കിൽ Android Studio-യിൽ `android/` ഫോൾഡർ തുറന്ന് *Build → Build APK(s)*.
കോഡിലോ `mods/`-ലോ മാറ്റം വരുത്തിയാൽ ബിൽഡിന് മുമ്പ് `python3 tools/sync_android.py` ഓടിക്കണം.
