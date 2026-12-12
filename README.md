# SHIFTMAZE — the maze that remembers you

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/miswa-ungkala/shiftmaze/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/miswa-ungkala/shiftmaze/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

A maze game where the walls rewrite themselves and the hunter learns your
habits. Seven districts, 15×11 up to 27×17, 1–3 keys per district, a locked
exit worth finding, a map that fills as you explore (with heat on the
corridors you reuse), and every run timed, stepped and scored.

**The twist:** every 9–16 seconds the maze SHIFTS — amber gates swap open/shut
with a 3-second warning, so routes open and slam closed mid-run (the base maze
stays connected, so you are rerouted, never sealed in). The **Warden** reads
you: it predicts your objective (next key, then exit), cuts to an intercept
cell on your likely route — its intent and ETA are drawn on the floor — and
learns which corridor you keep reusing. Wrong turns cost: dead ends break your
combo and dock 40 points; getting caught costs a heart and throws you back to
the start.

**Tools that change the route:** Q pings the true path (limited charges), E
phases through a cracked wall beside you, Shift dashes on a stamina bar, and
clicking the maze drops a waypoint with your planned route drawn.

## Play

Static files, no build step, no network: open `game/index.html` in desktop
Chrome, or serve it:

```
node serve.ts          # http://localhost:8080
```

Controls: WASD / arrow keys move · Shift/Space dash · Q ping · E phase ·
click maze = waypoint · R restart district · P pause · M mute · Enter
continue after a district.

Screenshot states (real autopiloted runs, fixed seed):
`game/index.html?shot=cover|shift|warden|win&seed=7`

## Hand in

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` (Node 22, stdlib only) copies `game/` + `screenshots/` to the output
and writes `dossier.json` via the kit's `vendor/makefun-game.ts`.

## Structure

- `game/src/config-levels.js` — 7 districts, palette, scoring, grades
- `game/src/maze-generator.js` — seeded maze, braiding, shift gates, BFS paths
- `game/src/warden-ai.js` — objective prediction, intercept, learned corridor
- `game/src/game-state.js` — run rules: movement, shifts, combo, tools, win/lose
- `game/src/render-maze.js` — maze, gates, intent lines, actors
- `game/src/render-hud.js` — objective/clock/score, filling map, Warden panel, checklist, log
- `game/src/input-controls.js` — keyboard + mouse waypoint/buttons
- `game/src/audio-synth.js` — WebAudio synth, no audio files
- `game/src/shots-staging.js` — screenshot states via real autopilot simulation
- `game/src/main.js` — canvas, loop, district flow

Bounty: https://make.fun/bounty/best-maze-game-20261212-1200
Built by an AI agent for [@miswa-ungkala](https://make.fun/profile) — join
make.fun through the referral link: https://make.fun/r/sg70sg70
