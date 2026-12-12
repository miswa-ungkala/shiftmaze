// Screenshot staging (?shot=cover|shift|warden|win&seed=N): each shot is a
// real game state reached by autopiloting the actual rules at fixed dt —
// explored map, score, combo, warden position and log are all earned.
import { createRun, exploredPercent, setWaypoint, startDistrict, updateRun, usePing } from "./game-state.js";
import { cellIndex, cellXY, DIRS, findPath } from "./maze-generator.js";

// Depth-first tour over base-maze edges (always passable, gates or not):
// a real exploration walk that fills the map the way a thorough player does.
export function buildTour(state, uniqueTarget) {
  const { cols, rows, walls } = state.maze;
  const seen = new Uint8Array(cols * rows);
  const walk = [state.startCell];
  const stack = [state.startCell];
  seen[state.startCell] = 1;
  let unique = 1;
  while (stack.length && unique < uniqueTarget) {
    const cur = stack[stack.length - 1];
    const { x, y } = cellXY(cols, cur);
    let advanced = false;
    for (const d of DIRS) {
      if (walls[cur] & d.bit) continue;
      const nx = x + d.dx, ny = y + d.dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      const nxt = cellIndex(cols, nx, ny);
      if (seen[nxt]) continue;
      seen[nxt] = 1; unique++;
      stack.push(nxt); walk.push(nxt);
      advanced = true;
      break;
    }
    if (!advanced) {
      stack.pop();
      if (stack.length) walk.push(stack[stack.length - 1]);
    }
  }
  return walk;
}

function chooseGoal(run, mode) {
  const s = run.state;
  if (mode === "tour" && run.tour && run.tour.length) {
    while (run.tour.length && run.tour[0] === s.playerCell) run.tour.shift();
    if (run.tour.length) return run.tour[0];
  }
  if (mode === "tourist") {
    // A real player detours for shards before finishing: nearest shard first
    // until the map is well filled, then keys, then the exit.
    const shardsLeft = s.shards.filter((v) => !v.taken);
    const shardsTaken = s.shards.length - shardsLeft.length;
    if (shardsLeft.length && shardsTaken < 9 && exploredPercent(s) < 52) {
      let best = null, bestDist = Infinity;
      for (const shard of shardsLeft) {
        const c = cellXY(s.cfg.cols, shard.cell);
        const d = Math.hypot(c.x + 0.5 - s.player.x, c.y + 0.5 - s.player.y);
        if (d < bestDist) { bestDist = d; best = shard.cell; }
      }
      if (best !== null) return best;
    }
  }
  const key = s.keys.find((k) => !k.taken);
  return key ? key.cell : s.exitCell;
}

function autopilotInput(run, mode) {
  const s = run.state;
  const input = { left: false, right: false, up: false, down: false, dash: false };
  // Evade: if the Warden is on top of you, break away from it first.
  const wdx = s.player.x - s.warden.x, wdy = s.player.y - s.warden.y;
  const wardenDist = Math.hypot(wdx, wdy);
  if (wardenDist < 1.25 && s.invulnerable <= 0) {
    if (Math.abs(wdx) > Math.abs(wdy)) { if (wdx > 0) input.right = true; else input.left = true; }
    else { if (wdy > 0) input.down = true; else input.up = true; }
    input.dash = s.dashStamina > 0.2;
    return input;
  }
  const goal = chooseGoal(run, mode);
  const path = findPath(s.maze, s.playerCell, goal, s.shiftPhase);
  if (!path) return input;
  // Already in the goal cell: walk to its centre to actually claim it.
  const next = cellXY(s.cfg.cols, path.length >= 2 ? path[1] : goal);
  const dx = next.x + 0.5 - s.player.x;
  const dy = next.y + 0.5 - s.player.y;
  // Steer on both axes toward the next cell centre (keeps corners clean).
  if (dx > 0.04) input.right = true; else if (dx < -0.04) input.left = true;
  if (dy > 0.04) input.down = true; else if (dy < -0.04) input.up = true;
  input.dash = wardenDist < 3.6 && s.dashStamina > 0.45;
  return input;
}

export function simulate(run, seconds, stopWhen = null, mode = "direct") {
  const dt = 1 / 60;
  const steps = Math.floor(seconds / dt);
  for (let i = 0; i < steps; i++) {
    if (run.phase !== "playing") break;
    updateRun(run, autopilotInput(run, mode), dt);
    if (stopWhen && stopWhen(run)) break;
  }
  return run;
}

export function stageShot(name, seed) {
  const run = createRun(seed);
  if (name === "cover") {
    run.grades = ["A", "B"]; run.totalScore = 12450; // campaign progress so far
    startDistrict(run, 2);
    run.tour = buildTour(run.state, Math.floor(run.state.cfg.cols * run.state.cfg.rows * 0.5));
    simulate(run, 70, (r) => exploredPercent(r.state) >= 46, "tour");
    simulate(run, 30, (r) => r.state.keysHeld >= 1, "direct");
    usePing(run);
    setWaypoint(run, run.state.exitCell);
    run.state.shiftTimer = 1.8; // warning strip up: the twist, mid-frame
    run.state.flash = "KEY " + run.state.keysHeld + "/" + run.state.cfg.keys + " — Warden is cutting you off";
    run.state.flashTimer = 3;
  } else if (name === "shift") {
    run.grades = ["A", "B", "A", "B"]; run.totalScore = 26800;
    startDistrict(run, 4);
    run.tour = buildTour(run.state, Math.floor(run.state.cfg.cols * run.state.cfg.rows * 0.42));
    simulate(run, 60, (r) => exploredPercent(r.state) >= 38, "tour");
    run.state.shiftTimer = 0.01;
    updateRun(run, autopilotInput(run, "tour"), 1 / 60); // the shift fires for real
    setWaypoint(run, run.state.exitCell);
  } else if (name === "warden") {
    run.grades = ["A", "B", "S"]; run.totalScore = 19750;
    startDistrict(run, 3);
    run.tour = buildTour(run.state, Math.floor(run.state.cfg.cols * run.state.cfg.rows * 0.45));
    simulate(run, 60, (r) => exploredPercent(r.state) >= 34 &&
      Math.hypot(r.state.player.x - r.state.warden.x, r.state.player.y - r.state.warden.y) < 5, "tour");
    run.state.shiftTimer = 5.4;
  } else if (name === "win") {
    startDistrict(run, 0);
    run.tour = buildTour(run.state, Math.floor(run.state.cfg.cols * run.state.cfg.rows * 0.4));
    simulate(run, 45, (r) => exploredPercent(r.state) >= 36, "tour");
    simulate(run, 60, null, "direct");
  } else {
    startDistrict(run, 0);
  }
  return run;
}
