// Seeded maze generation: recursive backtracker + braiding (loops), then
// shift gates and cracked walls placed on real walls. The base maze is always
// fully connected with every gate CLOSED, so a wall shift can open a shortcut
// or close one, but can never seal the player in. That invariant is the game.
export const NORTH = 1, EAST = 2, SOUTH = 4, WEST = 8;
export const DIRS = [
  { bit: NORTH, dx: 0, dy: -1, opp: SOUTH, name: "north" },
  { bit: EAST, dx: 1, dy: 0, opp: WEST, name: "east" },
  { bit: SOUTH, dx: 0, dy: 1, opp: NORTH, name: "south" },
  { bit: WEST, dx: -1, dy: 0, opp: EAST, name: "west" },
];

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function nextRandom() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function cellIndex(cols, x, y) { return y * cols + x; }
export function cellXY(cols, i) { return { x: i % cols, y: Math.floor(i / cols) }; }

export function generateMaze(cols, rows, seed, gateCount, crackedCount) {
  const rand = mulberry32(seed);
  const walls = new Uint8Array(cols * rows).fill(15);
  const seen = new Uint8Array(cols * rows);
  const stack = [0];
  seen[0] = 1;
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const { x, y } = cellXY(cols, cur);
    const options = DIRS.filter((d) => {
      const nx = x + d.dx, ny = y + d.dy;
      return nx >= 0 && ny >= 0 && nx < cols && ny < rows && !seen[cellIndex(cols, nx, ny)];
    });
    if (!options.length) { stack.pop(); continue; }
    const d = options[Math.floor(rand() * options.length)];
    const nxt = cellIndex(cols, x + d.dx, y + d.dy);
    walls[cur] &= ~d.bit;
    walls[nxt] &= ~d.opp;
    seen[nxt] = 1;
    stack.push(nxt);
  }
  // Braid: knock through ~18% of remaining internal walls so routes loop and
  // a wrong turn is a detour with a price, not a dead corridor every time.
  const internalWalls = [];
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const i = cellIndex(cols, x, y);
    if (x + 1 < cols && (walls[i] & EAST)) internalWalls.push({ a: i, b: i + 1, bit: EAST, opp: WEST });
    if (y + 1 < rows && (walls[i] & SOUTH)) internalWalls.push({ a: i, b: i + cols, bit: SOUTH, opp: NORTH });
  }
  shuffle(internalWalls, rand);
  const braidCount = Math.floor(internalWalls.length * 0.16);
  for (let k = 0; k < braidCount; k++) {
    const w = internalWalls[k];
    walls[w.a] &= ~w.bit;
    walls[w.b] &= ~w.opp;
  }
  // Shift gates + cracked walls live on walls that survived braiding.
  const rest = internalWalls.slice(braidCount);
  const gates = rest.slice(0, gateCount).map((w, k) => ({ ...w, phase: k % 2, id: k }));
  const cracked = rest.slice(gateCount, gateCount + crackedCount).map((w, k) => ({ ...w, id: k, broken: false }));
  return { cols, rows, walls, gates, cracked, seed };
}

function shuffle(arr, rand) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// A gate is passable when its phase matches the maze's current shift phase.
export function gateIsOpen(gate, shiftPhase) { return gate.phase === shiftPhase; }

export function edgePassable(maze, from, dir, shiftPhase) {
  const { cols, rows, walls } = maze;
  const { x, y } = cellXY(cols, from);
  const nx = x + dir.dx, ny = y + dir.dy;
  if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) return false;
  if (!(walls[from] & dir.bit)) return true;
  const to = cellIndex(cols, nx, ny);
  for (const g of maze.gates) {
    if ((g.a === from && g.b === to) || (g.a === to && g.b === from)) return gateIsOpen(g, shiftPhase);
  }
  for (const c of maze.cracked) {
    if (c.broken && ((c.a === from && c.b === to) || (c.a === to && c.b === from))) return true;
  }
  return false;
}

export function neighboursOf(maze, from, shiftPhase) {
  const out = [];
  for (const d of DIRS) {
    if (edgePassable(maze, from, d, shiftPhase)) {
      const { x, y } = cellXY(maze.cols, from);
      out.push(cellIndex(maze.cols, x + d.dx, y + d.dy));
    }
  }
  return out;
}

// Breadth-first shortest path (cell indices, inclusive) or null.
export function findPath(maze, start, goal, shiftPhase) {
  if (start === goal) return [start];
  const prev = new Int32Array(maze.cols * maze.rows).fill(-2);
  prev[start] = -1;
  const queue = [start];
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    for (const nxt of neighboursOf(maze, cur, shiftPhase)) {
      if (prev[nxt] !== -2) continue;
      prev[nxt] = cur;
      if (nxt === goal) {
        const path = [goal];
        let p = cur;
        while (p !== -1) { path.push(p); p = prev[p]; }
        return path.reverse();
      }
      queue.push(nxt);
    }
  }
  return null;
}

export function distanceField(maze, goal, shiftPhase) {
  const dist = new Int32Array(maze.cols * maze.rows).fill(-1);
  dist[goal] = 0;
  const queue = [goal];
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    for (const nxt of neighboursOf(maze, cur, shiftPhase)) {
      if (dist[nxt] !== -1) continue;
      dist[nxt] = dist[cur] + 1;
      queue.push(nxt);
    }
  }
  return dist;
}

export function isDeadEnd(maze, cell, shiftPhase) {
  return neighboursOf(maze, cell, shiftPhase).length === 1;
}
