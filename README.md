# FLOODLINE — The Drowning Cartographer

[![make.fun bounty](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/miswa-ungkala/shiftmaze/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/miswa-ungkala/shiftmaze/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)

A 9-chamber maze campaign where the tide is the clock: floodwater eats the
low corridors first, tide gates breathe open and shut, and wardens read your
route habits and cut you off at a marked intent tile. Ink the map as you go,
spend brass keys on locked doors, detour for relics, chalk a retreat and rope
back to it — every wrong turn costs (snares, currents, flood air, hearts).

## Play

- WASD / arrow keys move, SHIFT sprints (stamina), SPACE chalks a mark,
  Q ropes back to it, E toggles the lantern, click a tile to pathfind,
  R restarts the chamber.
- Each chamber is timed and step-counted against a par; grades S/A/B/C and a
  tide bonus reward fast, dry routes. Three hearts, +1 per chamber clear.
- Chambers grow from 15×11 to 25×15, tides shrink from 95s to 55s, wardens
  rise from 1 to 3, locked doors from 1 to 3.

## Run locally

`node serve.ts` then open http://localhost:8080 (Node 22). The game is static
files under `game/`, no network, no build step. `main.ts` hands the entry in:
it copies `game/` + `screenshots/` to `/output` and writes `dossier.json`
with the kit's `buildDossier`.

Bounty: https://make.fun/bounty/best-maze-game-20261212-1200
Referral: https://make.fun/r/sg70sg70
