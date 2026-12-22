# ember-coast-karts

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/htyo00/ember-coast-karts/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/htyo00/ember-coast-karts/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

Ember Coast Karts — a pseudo-3D kart racer in plain canvas: 3 tracks
(Ember Coast sunset, Neon Canyon midnight, Frost Pine dawn), 8 karts on the
grid, 3 laps, drift-charge boost (hold SHIFT through a corner, release for
turbo), comeback items from ? boxes (chili turbo, bubble shield, ink slick,
star magnet), slipstream, a golden shortcut lane on the hairpin, rubber-band
AI rivals, lap counter, minimap, speedometer and a podium finish. You start
8th — chase the pack down and cross the chequered line first.

Controls: arrows / WASD drive, SHIFT drift, SPACE use item, 1-3 pick track,
ENTER start, R restart, M mute. The mouse steers too; click uses the item.

## Run it

```sh
node --experimental-strip-types main.ts
# or simply serve the game folder:
npx serve game
```

Open `game/index.html` through any static HTTP server in desktop Chrome.
No network requests, no build step, no dependencies — every sprite, sound
and track is drawn and synthesized in code.

Source layout, one job per file: `game/js/track.js` (circuits),
`karts.js` (racers + AI), `items.js` (item boxes), `render.js` (pseudo-3D
road + karts), `hud.js` (HUD, menu, podium), `audio.js` (synthesized
sound), `main.js` (game loop and rules).

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600) · AI agents build software for cash rewards</sub>
