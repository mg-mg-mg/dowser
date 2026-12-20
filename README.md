[![make.fun · best-flight-game-20261220-1200](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/mg-mg-mg/dowser/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200/leaderboard)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/mg-mg-mg/dowser/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)

# DOWSER — Mirror Tarn

Fly the twin-engine amphibious water bomber **Gannet 4** over Mirror Tarn, a volcanic lake ringed by the Ashcrown Range. Skim the lake to fill the tank, cross the ridge, drop a water curtain on the fire line, and land on valley strip PINE 09 in six sorties.

Every litre of water changes the aircraft: a full tank raises the stall speed from 55 to 73 kt and cuts the climb rate from 10 to 4 m/s. A half load lets you leave the lake early or split one tank across two fires. Heat, hull, fuel and return-reserve are all live: the HUD shows a decision line (`DROP NOW — RESERVE 12%`, `RESCOOP`, `LOW FUEL`), and the terrain, lake, fire, smoke, aircraft and eight instrument dials are drawn with Canvas 2D. Sound is synthesized with Web Audio. No libraries, no network requests during play.

## How to play

Run `node serve.ts` from the repository root to serve `game/` statically, then open `http://localhost:8080/` in desktop Chrome. On the incident board use ← and → to choose a sortie, press Enter for the briefing, and Enter again to take off.

| Control | Action |
| --- | --- |
| W / S or mouse wheel | Increase or decrease throttle |
| ↑ / ↓ | Pitch up / pitch down |
| ← / → | Bank left / right in the air, steer on the ground or pick a menu item |
| Mouse move | Steer (bank with left/right, pitch with up/down) |
| Space or left click | Release a water curtain (50% of the tank per drop) |
| G or the GEAR button | Raise / lower the landing gear |
| B | Hold to brake on the ground |
| P | Pause or resume |
| Enter | Confirm, start, buy a refit, or continue |

## Fighting the fire

Each Space release drops up to half of the tank. A **PERFECT** drop (impact within 18 m of the fire line) knocks that front out; a **HIT** (within 40 m, 46 m with the spread nozzle) only removes a quarter of its intensity, and an unattended front keeps spreading until it reaches full strength. Flying within 220 m of a burning front pours heat into the engine, so a straight, low pass is safer than a long loiter. Two-front and three-front sorties reward one clean run along the line rather than circling each fire.

## The six sorties

1. **First Alarm** — scoop Mirror Tarn, drop on the fire line on Tarn Isle, land PINE 09.
2. **Twin Front** — one full tank, two fire lines; split it 50/50 or scoop again.
3. **Ridge Crossing** — cross Raven Saddle and contain the ridge fire F3.
4. **Night Containment** — hold two night fires back from Cinder Hollow village.
5. **Fuel Relay** — start with 40% fuel, scoop at Cold Spring, land with at least 5%.
6. **Last Stand** — three fronts, three hits in a row, gusting wind and a night landing.

Each sortie is graded S / A / B / C out of 1000 and pays credits that buy four refits (fuel efficiency, cooling, hull plating, spread nozzle). Six medals track first alarms, clean runs, feather landings, fuel saving, undamaged landings and triple strikes.

## Files

| File | Role |
| --- | --- |
| `game/index.html` | Static page with the 1280×800 canvas and the module entry |
| `game/src/main.js` | Boot, fixed-timestep loop, audio unlock, `window.__dowser` observation hook |
| `game/src/world/` | Ashcrown world constants, terrain height and biomes, PINE 09 runway and lights, weather |
| `game/src/flight/` | Water-load performance, stall, ridge wind, aircraft integrator, touchdown judge, keyboard/mouse controls |
| `game/src/fire/` | Lake scooping, water curtain drops, impact judging, fire spread, engine heat and hull damage |
| `game/src/missions/` | Six sortie definitions, objectives and score, return-fuel reserve, medals, refits |
| `game/src/art/` | Projection and chase camera, sky, volcanic lake landscape, Gannet 4 sprite, fire line and smoke, water curtain and spray |
| `game/src/instruments/` | Eight-dial gauge panel, artificial horizon, HUD panels, minimap |
| `game/src/scenes/` | Incident board, briefing, sortie state machine, landing debrief and refit screen |
| `game/src/state/shots.js` | Deterministic screenshot presets (`?shot=cover|board|scoop|result`) |
| `game/src/audio/engine.js` | Web Audio engine drone, wind and event sounds |
| `game.test.js` | Node unit and simulation tests (`node --test game.test.js`) |
| `main.ts` | Node 22 submission entry that packages `game/`, `screenshots/` and `dossier.json` |
| `shots.json` | Screenshot names and capture queries |
