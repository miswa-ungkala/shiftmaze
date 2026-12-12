// SHIFTMAZE run state and rules. Pure logic (no DOM): the browser wires
// input/rendering around this, and the Node test plays whole runs through it.
import { DISTRICTS, SCORE, gradeFor } from "./config-levels.js";
import {
  cellIndex, cellXY, distanceField, edgePassable, findPath, generateMaze,
  isDeadEnd, mulberry32, DIRS,
} from "./maze-generator.js";
import { chooseIntercept, learnedCorridor } from "./warden-ai.js";

export function createRun(seed = 7) {
  return {
    seed, districtIndex: 0, totalScore: 0, grades: [], phase: "playing",
    message: "", log: [], state: null,
  };
}

export function startDistrict(run, index) {
  const cfg = DISTRICTS[index];
  const maze = generateMaze(cfg.cols, cfg.rows, run.seed * 1000 + index * 97 + 13, cfg.gates, cfg.cracked);
  const rand = mulberry32(run.seed * 7919 + index * 104729);
  const startCell = cellIndex(cfg.cols, 0, cfg.rows - 1);
  const exitCell = cellIndex(cfg.cols, cfg.cols - 1, 0);
  const distFromStart = distanceField(maze, startCell, 0);
  const farCells = [];
  for (let i = 0; i < cfg.cols * cfg.rows; i++) {
    if (i !== startCell && i !== exitCell && distFromStart[i] > cfg.cols * 0.7) farCells.push(i);
  }
  farCells.sort((a, b) => distFromStart[b] - distFromStart[a]);
  const keys = [];
  for (let k = 0; k < cfg.keys; k++) {
    const pick = farCells[Math.floor((k + 0.5) * farCells.length / cfg.keys)] ?? farCells[k];
    keys.push({ id: k, cell: pick, taken: false });
  }
  const used = new Set([startCell, exitCell, ...keys.map((k) => k.cell)]);
  const scatter = (count, minDist) => {
    const out = [];
    let guard = 0;
    while (out.length < count && guard++ < 4000) {
      const c = Math.floor(rand() * cfg.cols * cfg.rows);
      if (used.has(c) || distFromStart[c] < minDist) continue;
      used.add(c); out.push(c);
    }
    return out;
  };
  const shards = scatter(cfg.shards, 3).map((cell, id) => ({ id, cell, taken: false }));
  const timeOrbs = scatter(3, 6).map((cell, id) => ({ id, cell, taken: false }));
  const heartCell = scatter(1, 8)[0];
  const parPath = findPath(maze, startCell, keys[0].cell, 0);
  const state = {
    cfg, maze, startCell, exitCell, keys, shards, timeOrbs,
    heartPickup: heartCell === undefined ? null : { cell: heartCell, taken: false },
    player: { x: 0.5, y: cfg.rows - 0.5, vx: 0, vy: 0, facing: 1 },
    playerCell: startCell,
    warden: { x: cfg.cols - 0.5, y: cfg.rows - 0.5, cell: cellIndex(cfg.cols, cfg.cols - 1, cfg.rows - 1), path: [], mode: "HUNT", targetLabel: "YOU", eta: 0, repath: 0 },
    hearts: 3, score: 0, combo: 0, comboTimer: 0, bestCombo: 0,
    timeLeft: cfg.time, elapsed: 0, steps: 0, distance: 0,
    shiftPhase: 0, shiftTimer: cfg.shiftEvery, shifts: 0,
    visited: new Uint8Array(cfg.cols * cfg.rows), visitHeat: new Uint8Array(cfg.cols * cfg.rows),
    explored: 0, deadEndsHit: 0, keysHeld: 0,
    pingsLeft: cfg.pings, phasesLeft: cfg.phases, pingPath: null, pingTimer: 0,
    dashStamina: 1, dashing: 0, invulnerable: 0, waypoint: null, waypointPath: null,
    parSteps: parPath ? parPath.length : 40, finished: false, won: false,
    flash: "", flashTimer: 0, shake: 0,
  };
  state.visited[startCell] = 1;
  state.visitHeat[startCell] = 1;
  state.explored = 1;
  run.state = state;
  run.districtIndex = index;
  run.phase = "playing";
  pushLog(run, "District " + (index + 1) + " " + cfg.name + ": " + cfg.keys + " key(s), exit locked");
  refreshWardenIntent(run);
  return state;
}

export function pushLog(run, text) {
  run.log.push(text);
  if (run.log.length > 5) run.log.shift();
}

export function exploredPercent(state) {
  return Math.round(100 * state.explored / (state.cfg.cols * state.cfg.rows));
}

export function refreshWardenIntent(run) {
  const state = run.state;
  const plan = chooseIntercept(state);
  state.warden.mode = plan.mode;
  state.warden.targetLabel = plan.targetLabel;
  state.warden.eta = plan.eta;
  state.warden.interceptCell = plan.cell;
  state.warden.path = plan.path || [];
  state.learned = learnedCorridor(state);
}

const PLAYER_SPEED = 4.6; // cells per second
const PLAYER_RADIUS = 0.30;

export function updateRun(run, input, dt) {
  const s = run.state;
  if (!s || s.finished || run.phase !== "playing") return;
  s.elapsed += dt;
  s.timeLeft -= dt;
  if (s.timeLeft <= 0) { s.timeLeft = 0; return loseDistrict(run, "TIME UP — the shift sealed the vault"); }
  if (s.comboTimer > 0) { s.comboTimer -= dt; if (s.comboTimer <= 0) s.combo = 0; }
  if (s.invulnerable > 0) s.invulnerable -= dt;
  if (s.flashTimer > 0) s.flashTimer -= dt;
  if (s.shake > 0) s.shake = Math.max(0, s.shake - dt * 3);
  if (s.pingTimer > 0) { s.pingTimer -= dt; if (s.pingTimer <= 0) s.pingPath = null; }

  // Wall shift countdown: gates swap phases, warden re-reads you.
  s.shiftTimer -= dt;
  if (s.shiftTimer <= 0) {
    s.shiftPhase = 1 - s.shiftPhase;
    s.shifts++;
    s.shiftTimer = s.cfg.shiftEvery;
    s.flash = "SHIFT! " + s.maze.gates.filter((g) => g.phase === s.shiftPhase).length + " gates open, " +
      s.maze.gates.filter((g) => g.phase !== s.shiftPhase).length + " slam shut";
    s.flashTimer = 2.2; s.shake = 0.6;
    pushLog(run, "Walls shifted (#" + s.shifts + ") — routes rewritten");
    refreshWardenIntent(run);
    if (input.onEvent) input.onEvent("shift");
  }

  movePlayer(run, input, dt);
  moveWarden(run, dt);
  checkPickups(run, input);
  checkWardenCatch(run, input);
  checkExit(run, input);
}

function movePlayer(run, input, dt) {
  const s = run.state;
  let dx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  let dy = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  if (dx && dy) { dx *= Math.SQRT1_2; dy *= Math.SQRT1_2; }
  s.dashStamina = Math.min(1, s.dashStamina + dt * 0.45);
  let speed = PLAYER_SPEED;
  if (input.dash && s.dashStamina > 0.25 && (dx || dy)) {
    speed *= 1.75; s.dashing = 0.18; s.dashStamina -= dt * 2.2;
  } else if (s.dashing > 0) { s.dashing -= dt; speed *= 1.5; }
  const oldX = s.player.x, oldY = s.player.y;
  s.player.x += dx * speed * dt;
  s.player.y += dy * speed * dt;
  collideWithWalls(s);
  s.distance += Math.hypot(s.player.x - oldX, s.player.y - oldY);
  if (dx) s.player.facing = dx > 0 ? 1 : -1;
  const cell = cellIndex(s.cfg.cols,
    Math.max(0, Math.min(s.cfg.cols - 1, Math.floor(s.player.x))),
    Math.max(0, Math.min(s.cfg.rows - 1, Math.floor(s.player.y))));
  if (cell !== s.playerCell) {
    s.playerCell = cell;
    s.steps++;
    s.visitHeat[cell] = Math.min(255, s.visitHeat[cell] + 1);
    if (!s.visited[cell]) { s.visited[cell] = 1; s.explored++; }
    if (isDeadEnd(s.maze, cell, s.shiftPhase) && cell !== s.startCell) {
      s.deadEndsHit++;
      s.combo = 0;
      s.score = Math.max(0, s.score - SCORE.deadEndPenalty);
      s.flash = "DEAD END -" + SCORE.deadEndPenalty + " · combo broken";
      s.flashTimer = 1.4;
      pushLog(run, "Dead end #" + s.deadEndsHit + " — wrong turn costs " + SCORE.deadEndPenalty);
      if (input.onEvent) input.onEvent("deadend");
    }
    if (s.waypoint !== null) s.waypointPath = findPath(s.maze, cell, s.waypoint, s.shiftPhase);
  }
}

// Circle-vs-wall-segment collision with push-out: the player slides along
// walls and around corners instead of snagging on segment endpoints.
function collideWithWalls(s) {
  const p = s.player;
  for (let pass = 0; pass < 3; pass++) {
    const cx = Math.floor(p.x), cy = Math.floor(p.y);
    for (let gy = cy - 1; gy <= cy + 1; gy++) for (let gx = cx - 1; gx <= cx + 1; gx++) {
      if (gx < 0 || gy < 0 || gx >= s.cfg.cols || gy >= s.cfg.rows) continue;
      const cell = cellIndex(s.cfg.cols, gx, gy);
      for (const d of DIRS) {
        if (edgePassable(s.maze, cell, d, s.shiftPhase)) continue;
        let x1, y1, x2, y2;
        if (d.bit === 1) { x1 = gx; y1 = gy; x2 = gx + 1; y2 = gy; }
        else if (d.bit === 4) { x1 = gx; y1 = gy + 1; x2 = gx + 1; y2 = gy + 1; }
        else if (d.bit === 8) { x1 = gx; y1 = gy; x2 = gx; y2 = gy + 1; }
        else { x1 = gx + 1; y1 = gy; x2 = gx + 1; y2 = gy + 1; }
        const nearX = Math.max(x1, Math.min(x2, p.x));
        const nearY = Math.max(y1, Math.min(y2, p.y));
        const ox = p.x - nearX, oy = p.y - nearY;
        const dist = Math.hypot(ox, oy);
        if (dist > 0.0001 && dist < PLAYER_RADIUS) {
          p.x = nearX + ox / dist * PLAYER_RADIUS;
          p.y = nearY + oy / dist * PLAYER_RADIUS;
        } else if (dist <= 0.0001) {
          p.y += PLAYER_RADIUS;
        }
      }
    }
  }
  p.x = Math.max(PLAYER_RADIUS, Math.min(s.cfg.cols - PLAYER_RADIUS, p.x));
  p.y = Math.max(PLAYER_RADIUS, Math.min(s.cfg.rows - PLAYER_RADIUS, p.y));
}

function moveWarden(run, dt) {
  const s = run.state;
  const w = s.warden;
  w.repath -= dt;
  if (w.repath <= 0) { w.repath = 0.9; refreshWardenIntent(run); }
  if (!w.path || w.path.length < 2) return;
  const next = w.path[1];
  const { x, y } = cellXY(s.cfg.cols, next);
  const tx = x + 0.5, ty = y + 0.5;
  const dx = tx - w.x, dy = ty - w.y;
  const dist = Math.hypot(dx, dy);
  const step = s.cfg.wardenSpeed * dt;
  if (dist <= step) {
    w.x = tx; w.y = ty; w.cell = next;
    w.path = w.path.slice(1);
  } else {
    w.x += dx / dist * step;
    w.y += dy / dist * step;
    w.cell = cellIndex(s.cfg.cols,
      Math.max(0, Math.min(s.cfg.cols - 1, Math.floor(w.x))),
      Math.max(0, Math.min(s.cfg.rows - 1, Math.floor(w.y))));
  }
}

function playerNearCell(s, cell, radius = 0.45) {
  const { x, y } = cellXY(s.cfg.cols, cell);
  return Math.hypot(s.player.x - (x + 0.5), s.player.y - (y + 0.5)) < radius;
}

function checkPickups(run, input) {
  const s = run.state;
  for (const shard of s.shards) {
    if (!shard.taken && playerNearCell(s, shard.cell)) {
      shard.taken = true;
      s.combo++; s.bestCombo = Math.max(s.bestCombo, s.combo); s.comboTimer = 6;
      const gain = SCORE.shard + (s.combo - 1) * SCORE.comboStep;
      s.score += gain;
      s.flash = "+" + gain + " shard · combo x" + s.combo;
      s.flashTimer = 1.2;
      if (input.onEvent) input.onEvent("shard");
    }
  }
  for (const key of s.keys) {
    if (!key.taken && playerNearCell(s, key.cell)) {
      key.taken = true; s.keysHeld++;
      s.score += SCORE.key;
      s.flash = "KEY " + s.keysHeld + "/" + s.cfg.keys + " +" + SCORE.key +
        (s.keysHeld >= s.cfg.keys ? " — EXIT UNLOCKED" : "");
      s.flashTimer = 2;
      pushLog(run, "Key " + s.keysHeld + "/" + s.cfg.keys + " taken" +
        (s.keysHeld >= s.cfg.keys ? " — exit unlocked!" : ""));
      refreshWardenIntent(run);
      if (input.onEvent) input.onEvent("key");
    }
  }
  for (const orb of s.timeOrbs) {
    if (!orb.taken && playerNearCell(s, orb.cell)) {
      orb.taken = true; s.timeLeft += 8; s.score += SCORE.timeOrb;
      s.flash = "+8s time orb"; s.flashTimer = 1.4;
      if (input.onEvent) input.onEvent("orb");
    }
  }
  if (s.heartPickup && !s.heartPickup.taken && playerNearCell(s, s.heartPickup.cell)) {
    s.heartPickup.taken = true;
    s.hearts = Math.min(5, s.hearts + 1);
    s.flash = "+1 heart"; s.flashTimer = 1.4;
    if (input.onEvent) input.onEvent("heart");
  }
}

function checkWardenCatch(run, input) {
  const s = run.state;
  if (s.invulnerable > 0) return;
  if (Math.hypot(s.player.x - s.warden.x, s.player.y - s.warden.y) < 0.55) {
    s.hearts--;
    s.combo = 0;
    s.invulnerable = 2.5;
    s.shake = 1;
    s.flash = "WARDEN CAUGHT YOU — " + s.hearts + " heart(s) left";
    s.flashTimer = 2;
    pushLog(run, "Warden caught you (" + s.hearts + " hearts left)");
    // Knocked back to the start of the district: a wrong route costs dearly.
    const { x, y } = cellXY(s.cfg.cols, s.startCell);
    s.player.x = x + 0.5; s.player.y = y + 0.5; s.playerCell = s.startCell;
    if (input.onEvent) input.onEvent("caught");
    if (s.hearts <= 0) loseDistrict(run, "CAUGHT — the Warden keeps the vault");
  }
}

function checkExit(run, input) {
  const s = run.state;
  if (s.finished) return;
  if (playerNearCell(s, s.exitCell, 0.5)) {
    if (s.keysHeld < s.cfg.keys) {
      if (s.flashTimer <= 0) {
        s.flash = "EXIT LOCKED — " + (s.cfg.keys - s.keysHeld) + " key(s) still missing";
        s.flashTimer = 1.6;
      }
      return;
    }
    winDistrict(run);
    if (input.onEvent) input.onEvent("win");
  }
}

export function districtBonus(s) {
  return SCORE.exitBase + Math.floor(s.timeLeft) * SCORE.perSecondLeft + s.hearts * SCORE.perHeart;
}

export function projectedGrade(s) {
  const shardsTaken = s.shards.filter((x) => x.taken).length;
  const ratio = 0.45 * Math.min(1, s.timeLeft / s.cfg.time) +
    0.3 * (s.shards.length ? shardsTaken / s.shards.length : 1) +
    0.25 * Math.min(1, s.hearts / 3);
  return gradeFor(ratio);
}

function winDistrict(run) {
  const s = run.state;
  s.finished = true; s.won = true;
  s.bonus = districtBonus(s);
  s.score += s.bonus;
  s.grade = projectedGrade(s);
  run.totalScore += s.score;
  run.grades[run.districtIndex] = s.grade;
  run.phase = run.districtIndex >= DISTRICTS.length - 1 ? "campaign-won" : "district-won";
  run.message = run.phase === "campaign-won"
    ? "VAULT OPEN — all 7 districts cleared"
    : "DISTRICT CLEARED — grade " + s.grade;
  pushLog(run, "Exit reached in " + s.elapsed.toFixed(1) + "s, grade " + s.grade + ", +" + s.bonus + " bonus");
}

function loseDistrict(run, why) {
  const s = run.state;
  s.finished = true; s.won = false;
  run.phase = "lost";
  run.message = why;
  pushLog(run, why);
}

// Tools that change the route: ping reveals the true path, phase breaks a
// cracked wall beside you, mouse waypoint draws your planned route.
export function usePing(run) {
  const s = run.state;
  if (!s || s.finished || s.pingsLeft <= 0) return false;
  const target = s.keys.find((k) => !k.taken);
  const goal = target ? target.cell : s.exitCell;
  s.pingPath = findPath(s.maze, s.playerCell, goal, s.shiftPhase);
  s.pingTimer = 4;
  s.pingsLeft--;
  pushLog(run, "Ping: true path to " + (target ? "key" : "exit") + " shown (" +
    (s.pingPath ? s.pingPath.length - 1 : "?") + " steps)");
  return true;
}

export function usePhase(run) {
  const s = run.state;
  if (!s || s.finished || s.phasesLeft <= 0) return false;
  const wall = s.maze.cracked.find((c) => !c.broken && (c.a === s.playerCell || c.b === s.playerCell));
  if (!wall) { s.flash = "No cracked wall beside you"; s.flashTimer = 1.2; return false; }
  wall.broken = true;
  s.phasesLeft--;
  s.flash = "PHASED through a cracked wall";
  s.flashTimer = 1.6;
  pushLog(run, "Cracked wall phased — new shortcut opened");
  refreshWardenIntent(run);
  return true;
}

export function setWaypoint(run, cell) {
  const s = run.state;
  if (!s || cell < 0 || cell >= s.cfg.cols * s.cfg.rows) return;
  s.waypoint = cell;
  s.waypointPath = findPath(s.maze, s.playerCell, cell, s.shiftPhase);
}
