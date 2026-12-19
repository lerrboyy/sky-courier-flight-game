# Sky Courier — Archipelago Parcel Flight

[![make.fun bounty](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/lerrboyy/sky-courier-flight-game/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/lerrboyy/sky-courier-flight-game/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)

Five parcel deliveries across the Saffron Archipelago before dark. You fly a
cream-and-teal bush plane from Port Saffron north through Tern Cay, Brine
Hollow, Gullrest and Ember Isle to Far Lantern — threading glowing courier
rings, minding fuel and airframe, and landing on ever-shorter strips in
rising wind as golden hour slides into dusk.

## How to play

Open `game/index.html` through any static file server (ES modules need
`http://`, not `file://`). No network, no build step, no libraries.

- **W / S** — throttle up / down
- **↑ / ↓** — climb / descend
- **← → or A / D** — bank left / right
- **Hold mouse** — steer like a yoke
- **Space** — brake on the ground, slip in the air
- **C** — chase / cockpit camera · **P** pause · **M** mute · **R** restart leg

Take off, follow the green beacon and the compass bug to the target island,
thread the three rings on each leg for score and a sip of fuel, then land
gently on the lit strip and brake to a stop to deliver. Landing quality,
fuel saved and ring work all feed the score; hard arrivals bend the
airframe, stalls drop the nose, and an empty tank turns the last miles
into a glide. Landing on any other strip refuels and patches you — but the
cargo stays aboard.

## What's inside

- Seeded archipelago: twelve islands with beaches, hills, trees, houses,
  lighthouses with rotating beams, marked runways with edge lights
- Flight model with throttle, pitch/roll authority, stall, wind gusts,
  fuel burn, damage and graded landings
- Lit instrument cluster: compass tape with target bug, airspeed and
  altitude tapes, artificial horizon, vertical speed, throttle/fuel/
  airframe bars, circular minimap with the route
- Five escalating deliveries: longer legs, stronger crosswind, tighter
  strips, deeper dusk
- Procedural WebAudio engine, wind, ring chime and landing thud
- Title, pause, delivery, crash and victory screens with a score breakdown

## Source layout

- `game/src/terrain.js` — seeded islands, runways, scenery scatter
- `game/src/missions.js` — the five-delivery route, rings, landing grades
- `game/src/flight-model.js` — throttle, stall, wind, fuel, damage, landings
- `game/src/scene-render.js` — pseudo-3D projection, sky, sea, terrain mesh
- `game/src/plane-render.js` — the courier aircraft, chase and cockpit views
- `game/src/hud.js` — instruments, minimap, screens
- `game/src/input.js` — keyboard and mouse controls
- `game/src/audio.js` — procedural engine and effects
- `game/src/main.js` — game loop and mission flow (add `?shot=1`…`?shot=4`
  to stage the screenshot scenes)
- `main.ts` — copies `game/` and `screenshots/` to the output directory and
  writes `dossier.json` via `vendor/makefun-game.ts`

MIT licensed. Built for the make.fun best flight game bounty.
