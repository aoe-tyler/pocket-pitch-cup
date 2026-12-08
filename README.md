# Pocket Pitch Cup

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/aoe-tyler/pocket-pitch-cup/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/aoe-tyler/pocket-pitch-cup/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

An original 7v7 arcade soccer game that runs entirely offline in a desktop
browser from static files — no build step, no network requests. Crimson
Comets (you) take on the Azure Waves over a 90-minute match clock that plays
out in about two real minutes.

## Play

Open `game/index.html` in a desktop browser (or serve `game/` with any
static file server) and click the pitch to start.

- **WASD / arrow keys** — move the gold-ringed player (control switches to
  your teammate nearest the ball)
- **Space** — pass to a teammate
- **J or mouse click** — shoot toward the mouse pointer
- **K** — tackle when defending
- **Shift** — sprint, while the stamina bar lasts
- **P** — pause, **R** — restart after full time

Goalkeepers dive, tackles are judged, goals bring confetti and a kickoff
reset, and the scoreboard tracks the score, the clock and the shot count
until the full-time panel settles the match. Sound effects (whistle, kicks,
crowd) are synthesized with WebAudio — there are no audio files.

## Layout

- `game/` — the game itself: `index.html` plus one module per job in
  `game/src/` (pitch, players, ball, ai, match, input, audio, render, …)
- `main.ts` — the make.fun entry program: copies `game/` and `screenshots/`
  to the output directory and writes `dossier.json` with the kit's
  `buildDossier` (`vendor/makefun-game.ts`, the kit's copy, unchanged)
- `screenshots/` — real renders of the game in a browser, taken through the
  game's own deterministic `?shot=` scenes (see `shots.json`)

Entry for the make.fun bounty: https://make.fun/bounty/best-soccer-game-20261207-1600
