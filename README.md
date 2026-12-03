# TIDELINE GP — 8 CARS, 4 LAPS, 2 TIDES: BRAKE EARLY FOR THE FLOODED HAIRPIN, DRY APEX PAYS BOOST, SLIPSTREAM HOLDS THE FIELD

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/egisiqotuje08/best-racing-game-20261202-2000/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/egisiqotuje08/best-racing-game-20261202-2000/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

TIDELINE GP is a top-down circuit racer where the track itself changes between laps. Lap 1 is dry, lap 2 floods the lagoon hairpin, and laps 3–4 bring a full flood plus a wet chicane, so the racing line you memorised stops working. Brake early — the 150/100/50 boards mark the braking zone — and thread the yellow dry line through the water to earn APEX +BOOST; carry too much speed into deep water and you AQUAPLANE wide with a rooster-tail of spray. Eight cars race four laps with slipstream (+8%) and a rubber band (±5%) holding the field together, three setups whose grip trade-offs bind in cornering, not just top speed (WET: wet grip +22%, dry grip −6%, top −4%; DRY: top +6%, dry grip +6%, wet grip −16%; BALANCED even — corner speed follows sqrt(grip), and the damp dry band inside a flooded zone favors WET, so DRY wins dry corners while WET wins the flooded sector; the start screenshot shows the measured payoff from same-seed autopilot probes: DRY RIDGE lap DRY 0:17.92 · BAL +0.42 · WET +0.83, TIDELINE flooded S2 WET 0:07.03 · BAL +0.28 · DRY +0.35), three car silhouettes (wedge, GT coupe, hatch), and a second dry circuit, DRY RIDGE, chosen on the title screen. On lap 2 a pit window opens before the flood: press P to trade about three seconds for fresh tyres (wear builds from drifting, scraping and aquaplaning), or stay out and gamble — rivals split the call, and the brave DRY-setup car that stays out pays for it in the flooded laps. Flood-depth gauges (0.6m / 1.2m) mark the deep water, and the minimap paints the flood zones blue as the tide rises.

## Play

Open `game/index.html` in a desktop browser, or run `node serve.ts` and visit `http://127.0.0.1:8080/`. Drive with arrow keys or WASD, drift with Space, boost with Shift, start with Enter, restart with R. Click a setup and circuit on the title screen, then START RACE.

## Structure

- `game/src/config.js` — constants, setups, physics tuning, HUD theme
- `game/src/track.js` — hook+lagoon and DRY RIDGE centerlines, apex zones, brake zones
- `game/src/tide.js` — tide levels per lap, surface grip, aquaplane risk
- `game/src/physics.js` — car step: accel, brake, steer, drift, boost, scrape
- `game/src/ai.js` — tide-aware dry line, rubber band, rival skill
- `game/src/pit.js` — lap-2 pit window, tyre wear, fresh-tyre grip trade-off
- `game/src/championship.js` — two-round season: DRY RIDGE opener, TIDELINE decider, points 25-18-15-12-10-8-6-4
- `game/src/chasecam.js` — broadcast chase-cam inset: second live camera framing the player battle inside the whole-track view
- `game/src/input.js` — keyboard and mouse
- `game/src/render.js` — circuit, flood water, dry line, gantry, cars
- `game/src/hud.js` — HUD, race tower, minimap, countdown, finish panel
- `game/src/fx.js` — smoke, spray, skid marks, sparks, event labels
- `game/src/audio.js` — procedural WebAudio engine, skid, spray, beeps
- `game/src/shots.js` — deterministic screenshot staging
- `game/src/main.js` — race loop, laps, checkpoints, sectors, finish

MIT licensed. Built for make.fun best-racing-game-20261202-2000.
