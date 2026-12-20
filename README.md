# Glacier Light Rescue

[![make.fun competition](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/qiu1213888/glacier-light-rescue/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/qiu1213888/glacier-light-rescue/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)

A polar-night rescue flight under the aurora, built for the
[make.fun "Make the best flight game" competition](https://make.fun/bounty/best-flight-game-20261220-1200).
It plays offline in a desktop browser from static files — no build step,
no network requests, no image or audio assets: the snow ridges, frozen
river, cabin lights, the red-and-white ski plane and every sound are
drawn and synthesized in code.

![Climbing toward beacon 1 under the aurora](screenshots/1-cover.jpg)

## The rescue

Eight parties are stranded in the valley, each burning a flare. Take
off from the frozen-lake strip in the little ski plane, thread the
eight amber beacon rings in order to drop their supply pods, then land
northbound back on the ice.

- **Take off:** hold `W` for full throttle; near 62 knots ease `↑` and
  the skis leave the ice. `S` brings the throttle back.
- **Fly:** `←`/`→` (or `A`/`D`) bank the wings and she turns as she
  banks; `↑` climbs, `↓` descends. Hold the mouse and drag to steer.
- **Mind the gauges:** altitude, airspeed, vertical speed and fuel on
  the lit dashboard, heading on the compass tape, attitude ball beside
  the throttle, and a valley minimap with every flare marked. Too slow
  and steep and she stalls; the tank is not bottomless.
- **Land:** after beacon 8, line up with the lamp-lit strip, slow
  below 82 knots, flare gently and touch down near the centreline.
  `Space` is the ski brake.
- `H` help · `M` mute · `P`/`Esc` pause · `R` restart the rescue.

Scoring: 1,000 points a beacon, 250 more for threading its centre,
then centreline-landing, time and fuel bonuses at touchdown. Deep
snow, a ridge, or a heavy arrival ends the run.

## Run it

Serve the `game/` folder with any static HTTP server and open
`game/index.html`, or from the repository root:

```sh
node serve.ts   # then open http://localhost:8080/
```

Add `?seed=<number>` to reshuffle the pines, cabins and stars. The
entry program is `main.ts` (Node 22, standard library only): it copies
`game/` and `screenshots/` to the output directory and writes
`dossier.json` via `vendor/makefun-game.ts`.

## Layout

- `game/` — the playable game (`index.html`, `style.css`, `src/*.js`)
- `main.ts` — the hand-in program; `serve.ts` — local static server
- `screenshots/` — four real renders of play; `shots.json` — their staging
- `vendor/makefun-game.ts` — the competition kit's dossier builder, verbatim

MIT licensed; see `LICENSE`.
