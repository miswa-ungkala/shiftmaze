import { CHAMBERS, RELIC_NAMES } from "./chamber-table.js";
import { T, generateChamber, bfs, tracePath } from "./maze-generator.js";

// One run: 9 chambers, hearts, score/combo, tools, tide + wardens per chamber.
export function newRun(seedBase) {
  return {
    seedBase, chamberIdx: 0, hearts: 3, score: 0, combo: 0, bestCombo: 0,
    totalSteps: 0, totalTime: 0, grades: [], relicsTotal: 0,
    feed: ["The tide is coming in. Ink the map, beat the flood."],
    state: "play", chamber: null, p: null, wardens: [],
    keysHeld: 0, keysGot: [], doorsOpen: new Set(), chalk: null,
    lantern: false, stamina: 100, air: 100, steps: 0, time: 0,
    mapped: new Set(), visited: new Set(), lastDir: [1, 0], dirHist: [],
    msg: "", msgT: 0, shake: 0,
  };
}

export function loadChamber(run, idx) {
  const ch = CHAMBERS[idx];
  run.chamberIdx = idx;
  run.chamber = generateChamber(ch, run.seedBase + idx * 7919);
  run.p = { x: run.chamber.start[0], y: run.chamber.start[1], px: run.chamber.start[0], py: run.chamber.start[1] };
  run.keysHeld = 0; run.keysGot = []; run.doorsOpen = new Set();
  run.chalk = null; run.steps = 0; run.time = 0; run.air = 100; run.stamina = 100;
  run.mapped = new Set(); run.visited = new Set(); run.dirHist = [];
  run.wardens = [];
  const c = run.chamber;
  const far = [];
  const onPath = new Set(c.path.map(([x, y]) => y * c.w + x));
  for (let y = 1; y < c.h - 1; y++) for (let x = 1; x < c.w - 1; x++)
    if (c.grid[y * c.w + x] !== T.WALL && c.dist[y * c.w + x] > (c.path.length * 0.55) && !onPath.has(y * c.w + x)) far.push([x, y]);
  for (let i = 0; i < ch.wardens && far.length; i++) {
    const [wx, wy] = far[Math.floor(far.length * (i + 1) / (ch.wardens + 1))];
    run.wardens.push({ x: wx, y: wy, intent: [wx, wy], mood: "PATROL", read: "" });
  }
  reveal(run);
  feed(run, `${ch.name} — par ${ch.par} steps, tide ${ch.tideSec}s.`);
  return run;
}

export function feed(run, text) {
  run.feed.unshift(text);
  if (run.feed.length > 6) run.feed.pop();
}

export function tideLevel(run) {
  const ch = CHAMBERS[run.chamberIdx];
  return Math.min(1, run.time / ch.tideSec);
}
export function isFlooded(run, x, y) {
  const c = run.chamber;
  return c.grid[y * c.w + x] !== T.WALL && c.elev[y * c.w + x] < tideLevel(run) * 0.92;
}
export function gateOpen(run) {
  // Tide gates breathe: open 8s, shut 6s.
  return (run.time % 14) < 8;
}
function passable(run) {
  return t => t !== T.WALL && t !== T.DOOR && (t !== T.GATE || gateOpen(run));
}
export function reveal(run) {
  const c = run.chamber, r = run.lantern ? 5 : 3;
  for (let y = run.p.y - r; y <= run.p.y + r; y++)
    for (let x = run.p.x - r; x <= run.p.x + r; x++)
      if (x >= 0 && y >= 0 && x < c.w && y < c.h) run.mapped.add(y * c.w + x);
  run.visited.add(run.p.y * c.w + run.p.x);
}

// The warden "reads you": it predicts your next tile from your recent
// direction habits and intercepts instead of chasing your current tile.
export function wardenIntent(run, w) {
  const hist = run.dirHist.slice(-6);
  const counts = {};
  for (const d of hist) counts[d] = (counts[d] || 0) + 1;
  const fav = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
  const dirs = { "1,0": "east", "-1,0": "west", "0,1": "south", "0,-1": "north" };
  let tx = run.p.x, ty = run.p.y;
  if (fav && fav[1] >= 3) {
    const [dx, dy] = fav[0].split(",").map(Number);
    tx += dx * 2; ty += dy * 2;
    w.read = `READS YOU: ${fav[1]}× ${dirs[fav[0]]} — cuts you off`;
    w.mood = "INTERCEPT";
  } else { w.read = "tracking your ink trail"; w.mood = "HUNT"; }
  const c = run.chamber;
  tx = Math.max(1, Math.min(c.w - 2, tx)); ty = Math.max(1, Math.min(c.h - 2, ty));
  if (c.grid[ty * c.w + tx] === T.WALL) { tx = run.p.x; ty = run.p.y; }
  w.intent = [tx, ty];
  return w.intent;
}

function moveWardens(run) {
  const c = run.chamber;
  for (const w of run.wardens) {
    const [tx, ty] = wardenIntent(run, w);
    const path = tracePath(c.grid, c.w, c.h, w.x, w.y, tx, ty, passable(run));
    if (path.length > 1) { w.x = path[1][0]; w.y = path[1][1]; }
    if (w.x === run.p.x && w.y === run.p.y && run.steps - (run._grace || 0) > 14) hurt(run, "A warden dragged you back to the intake!");
  }
}

export function hurt(run, why) {
  run.hearts--; run.combo = 0; run.shake = 14; run._grace = run.steps;
  feed(run, why + ` Hearts ${Math.max(0, run.hearts)}/3.`);
  // Knockback to your chalk mark if set, else the intake; wardens retreat.
  const back = run.chalk || run.chamber.start;
  run.p.x = back[0]; run.p.y = back[1];
  run.air = 100;
  if (run.hearts <= 0) { run.state = "dead"; }
}

export function gradeFor(run) {
  const ch = CHAMBERS[run.chamberIdx];
  const ratio = run.steps / ch.par;
  if (ratio <= 1 && tideLevel(run) < 0.75) return "S";
  if (ratio <= 1.35) return "A";
  if (ratio <= 1.8) return "B";
  return "C";
}

// One grid step. Returns event string for audio/feed.
export function step(run, dx, dy) {
  if (run.state !== "play") return "";
  const c = run.chamber;
  const nx = run.p.x + dx, ny = run.p.y + dy;
  if (nx < 0 || ny < 0 || nx >= c.w || ny >= c.h) return "bump";
  const t = c.grid[ny * c.w + nx];
  if (t === T.WALL) { run.shake = Math.max(run.shake, 3); return "bump"; }
  if (t === T.DOOR && !run.doorsOpen.has(ny * c.w + nx)) {
    if (run.keysHeld > 0) {
      run.keysHeld--; run.doorsOpen.add(ny * c.w + nx);
      feed(run, "Brass key turns — locked door open.");
      run.score += 150;
      run.p.px = run.p.x; run.p.py = run.p.y; run.p.x = nx; run.p.y = ny;
      run.steps++; run.totalSteps++; reveal(run);
      return "door";
    }
    run.msg = "LOCKED — find a brass key"; run.msgT = 90; return "locked";
  }
  if (t === T.GATE && !gateOpen(run)) { run.msg = "TIDE GATE SHUT — wait for the ebb"; run.msgT = 90; return "locked"; }
  run.p.px = run.p.x; run.p.py = run.p.y;
  run.p.x = nx; run.p.y = ny;
  run.steps++; run.totalSteps++;
  run.lastDir = [dx, dy];
  run.dirHist.push(`${dx},${dy}`);
  if (run.dirHist.length > 24) run.dirHist.shift();
  reveal(run);
  let ev = "step";
  // Pickups
  c.keys.forEach((k, i) => {
    if (k[0] === nx && k[1] === ny && !run.keysGot.includes(i)) {
      run.keysGot.push(i); run.keysHeld++; run.score += 100;
      feed(run, `Brass key ${run.keysGot.length}/${c.keys.length} — doors can open.`);
      ev = "key";
    }
  });
  c.relics.forEach((r, i) => {
    if (!r.taken && r.x === nx && r.y === ny) {
      r.taken = true; run.relicsTotal++; run.combo++;
      run.bestCombo = Math.max(run.bestCombo, run.combo);
      run.score += 400 + run.combo * 50;
      feed(run, `Relic: ${RELIC_NAMES[i]} (+${400 + run.combo * 50}).`);
      ev = "relic";
    }
  });
  if (t === T.TRAP) {
    run.combo = 0; run.score = Math.max(0, run.score - 120);
    feed(run, "Snare trap! −120, combo lost. Wrong turns cost.");
    ev = "trap";
  }
  const cur = c.currents.find(k => k.x === nx && k.y === ny);
  if (cur) {
    const d = [[1, 0], [-1, 0], [0, 1], [0, -1]][cur.dir];
    const cx = nx + d[0], cy = ny + d[1];
    if (c.grid[cy * c.w + cx] !== T.WALL && c.grid[cy * c.w + cx] !== T.DOOR &&
        !(cx === run.p.px && cy === run.p.py)) {
      run.p.x = cx; run.p.y = cy; reveal(run);
      feed(run, "Current shoves you sideways!");
      ev = "current";
    }
  }
  if (isFlooded(run, run.p.x, run.p.y)) {
    run.air -= 9;
    if (run.air <= 0) hurt(run, "The flood took your air!");
    else if (run.air < 40) feed(run, `Floodwater — air ${Math.ceil(run.air)}%!`);
  } else run.air = Math.min(100, run.air + 4);
  if (run.steps % 6 === 0) moveWardens(run);
  if (t === T.EXIT) {
    const g = gradeFor(run);
    run.grades.push(g);
    const bonus = Math.round((1 - tideLevel(run)) * 600) + (g === "S" ? 500 : g === "A" ? 300 : 100);
    run.score += bonus;
    feed(run, `Chamber clear — grade ${g}, tide bonus +${bonus}.`);
    if (run.chamberIdx >= CHAMBERS.length - 1) run.state = "won";
    else { run.hearts = Math.min(3, run.hearts + 1); loadChamber(run, run.chamberIdx + 1); }
    return "exit";
  }
  return ev;
}

export function tick(run, dt) {
  if (run.state !== "play") return;
  run.time += dt; run.totalTime += dt;
  if (run.msgT > 0) run.msgT--;
  if (run.shake > 0) run.shake--;
  if (tideLevel(run) >= 1 && !run._drowned) {
    run._drowned = true;
    hurt(run, "The chamber drowned!");
    run.time = CHAMBERS[run.chamberIdx].tideSec * 0.55; run._drowned = false;
  }
}

export function compass(run) {
  const c = run.chamber;
  const path = tracePath(c.grid, c.w, c.h, run.p.x, run.p.y, c.exit[0], c.exit[1],
    t => t !== T.WALL);
  const dx = c.exit[0] - run.p.x, dy = c.exit[1] - run.p.y;
  const names = ["E", "SE", "S", "SW", "W", "NW", "N", "NE"];
  const ang = Math.atan2(dy, dx);
  const dir = names[Math.round(((ang * 180 / Math.PI) + 360) % 360 / 45) % 8];
  return { dir, tiles: path.length ? path.length - 1 : -1, angle: ang };
}
export function mappedPct(run) {
  const c = run.chamber;
  let floors = 0, inked = 0;
  for (let i = 0; i < c.grid.length; i++) {
    if (c.grid[i] === T.WALL) continue;
    floors++;
    if (run.mapped.has(i)) inked++;
  }
  return Math.round(100 * inked / Math.max(1, floors));
}
