import { makeRng, rngInt, shuffle } from "./seeded-random.js";

// Tile codes
export const T = { WALL: 0, FLOOR: 1, EXIT: 2, DOOR: 3, GATE: 4, TRAP: 5, CURRENT: 6 };
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

// Recursive-backtracker maze on odd grid, then braid loops, place exit far from
// start, key + locked doors on the solution path, tide gates on shortcuts,
// traps/currents/relics on dead ends and branches. Elevation rises with BFS
// distance from start so the flood eats the early maze first.
export function generateChamber(ch, seed) {
  const rng = makeRng(seed);
  const { w, h } = ch;
  const grid = new Array(w * h).fill(T.WALL);
  const at = (x, y) => y * w + x;
  const stack = [[1, 1]];
  grid[at(1, 1)] = T.FLOOR;
  while (stack.length) {
    const [cx, cy] = stack[stack.length - 1];
    const opts = DIRS.map(([dx, dy]) => [cx + dx * 2, cy + dy * 2, cx + dx, cy + dy])
      .filter(([nx, ny]) => nx > 0 && ny > 0 && nx < w - 1 && ny < h - 1 && grid[at(nx, ny)] === T.WALL);
    if (!opts.length) { stack.pop(); continue; }
    const [nx, ny, mx, my] = opts[rngInt(rng, opts.length)];
    grid[at(mx, my)] = T.FLOOR; grid[at(nx, ny)] = T.FLOOR;
    stack.push([nx, ny]);
  }
  // Braid: knock extra walls so routes (and wrong turns) exist.
  let braids = Math.floor(w * h / 28);
  while (braids-- > 0) {
    const x = 1 + rngInt(rng, w - 2), y = 1 + rngInt(rng, h - 2);
    if (grid[at(x, y)] === T.WALL &&
        ((grid[at(x - 1, y)] !== T.WALL && grid[at(x + 1, y)] !== T.WALL) ||
         (grid[at(x, y - 1)] !== T.WALL && grid[at(x, y + 1)] !== T.WALL)))
      grid[at(x, y)] = T.FLOOR;
  }
  const dist = bfs(grid, w, h, 1, 1);
  let exit = [w - 2, h - 2], best = -1;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++)
    if (grid[at(x, y)] === T.FLOOR && dist[at(x, y)] + x + y > best) { best = dist[at(x, y)] + x + y; exit = [x, y]; }
  grid[at(exit[0], exit[1])] = T.EXIT;
  const path = tracePath(grid, w, h, 1, 1, exit[0], exit[1]);
  // Locked doors sit ON the solution path; keys sit off it, earlier.
  const doors = [], keys = [];
  for (let i = 0; i < ch.doors; i++) {
    const idx = Math.floor(path.length * (0.45 + 0.18 * i));
    const [dx, dy] = path[Math.min(idx, path.length - 2)];
    if (grid[at(dx, dy)] === T.FLOOR) { grid[at(dx, dy)] = T.DOOR; doors.push([dx, dy]); }
  }
  const offPath = [];
  const onPath = new Set(path.map(([x, y]) => at(x, y)));
  // Keys/relics must be reachable WITHOUT opening a door, or the chamber locks itself.
  const reach = bfs(grid, w, h, 1, 1, t => t !== T.WALL && t !== T.DOOR);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++)
    if (grid[at(x, y)] === T.FLOOR && !onPath.has(at(x, y)) && dist[at(x, y)] > 4 && reach[at(x, y)] >= 0) offPath.push([x, y]);
  shuffle(rng, offPath);
  if (offPath.length < ch.doors + 3) {
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++)
      if (grid[at(x, y)] === T.FLOOR && reach[at(x, y)] > 3 && !(x === 1 && y === 1))
        offPath.push([x, y]);
    shuffle(rng, offPath);
  }
  for (let i = 0; i < ch.doors && offPath.length; i++) keys.push(offPath.pop());
  // Tide gates: shortcut tiles that open/close with the tide cycle.
  const gates = [];
  for (let i = 0; i < 3 && offPath.length; i++) {
    const [gx, gy] = offPath.pop();
    grid[at(gx, gy)] = T.GATE; gates.push([gx, gy]);
  }
  // Traps + currents scattered on floors away from start.
  const floors = [];
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++)
    if (grid[at(x, y)] === T.FLOOR && dist[at(x, y)] > 6) floors.push([x, y]);
  shuffle(rng, floors);
  const traps = [];
  for (let i = 0; i < ch.traps && floors.length; i++) {
    const [tx, ty] = floors.pop(); grid[at(tx, ty)] = T.TRAP; traps.push([tx, ty]);
  }
  const currents = [];
  for (let i = 0; i < 4 && floors.length; i++) {
    const [cx, cy] = floors.pop(); grid[at(cx, cy)] = T.CURRENT;
    currents.push({ x: cx, y: cy, dir: rngInt(rng, 4) });
  }
  // Relics reward detours: farthest off-path floors.
  const relics = offPath.slice(0, 3).map(([x, y]) => ({ x, y, taken: false }));
  // Elevation 0..1 from BFS distance: flood arrives from the intake.
  const maxD = Math.max(...dist.filter(d => d >= 0));
  const elev = dist.map(d => (d < 0 ? 1 : d / maxD));
  return { grid, w, h, start: [1, 1], exit, path, doors, keys, gates, traps, currents, relics, elev, dist };
}

export function bfs(grid, w, h, sx, sy, passable) {
  const dist = new Array(w * h).fill(-1);
  const q = [[sx, sy]]; dist[sy * w + sx] = 0;
  const ok = passable || (t => t !== T.WALL);
  while (q.length) {
    const [x, y] = q.shift();
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      if (dist[ny * w + nx] >= 0 || !ok(grid[ny * w + nx])) continue;
      dist[ny * w + nx] = dist[y * w + x] + 1; q.push([nx, ny]);
    }
  }
  return dist;
}

export function tracePath(grid, w, h, sx, sy, tx, ty, passable) {
  const prev = new Map(); const seen = new Set([sy * w + sx]);
  const q = [[sx, sy]];
  const ok = passable || (t => t !== T.WALL);
  while (q.length) {
    const [x, y] = q.shift();
    if (x === tx && y === ty) break;
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy, k = ny * w + nx;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h || seen.has(k) || !ok(grid[k], nx, ny)) continue;
      seen.add(k); prev.set(k, y * w + x); q.push([nx, ny]);
    }
  }
  if (!seen.has(ty * w + tx)) return [];
  const path = []; let k = ty * w + tx;
  while (k !== undefined) { path.push([k % w, Math.floor(k / w)]); k = prev.get(k); }
  return path.reverse();
}
