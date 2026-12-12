// The Warden: a hunter that reads you. It predicts your objective (next key,
// then the exit), walks to an intercept cell on your likely route instead of
// chasing your tail, and remembers which corridors you keep reusing.
import { cellXY, findPath } from "./maze-generator.js";

export function predictPlayerTarget(state) {
  const missing = state.keys.filter((k) => !k.taken);
  if (missing.length) {
    let best = null, bestLen = Infinity;
    for (const k of missing) {
      const p = findPath(state.maze, state.playerCell, k.cell, state.shiftPhase);
      if (p && p.length < bestLen) { bestLen = p.length; best = { cell: k.cell, label: "KEY " + (k.id + 1), path: p }; }
    }
    if (best) return best;
  }
  const p = findPath(state.maze, state.playerCell, state.exitCell, state.shiftPhase);
  return { cell: state.exitCell, label: "EXIT", path: p || [state.playerCell] };
}

export function chooseIntercept(state) {
  const target = predictPlayerTarget(state);
  const path = target.path;
  // Cut you off ~45% of the way to your objective; if it cannot beat you
  // there, fall back to hunting your current cell directly.
  const cutIndex = Math.max(1, Math.floor(path.length * 0.45));
  const intercept = path[Math.min(cutIndex, path.length - 1)];
  const wardenPath = findPath(state.maze, state.warden.cell, intercept, state.shiftPhase);
  const playerSteps = cutIndex;
  const wardenSteps = wardenPath ? wardenPath.length - 1 : Infinity;
  if (wardenSteps <= playerSteps + 4 && intercept !== state.warden.cell) {
    return { cell: intercept, mode: "INTERCEPT", targetLabel: target.label, path: wardenPath, eta: wardenSteps };
  }
  const huntPath = findPath(state.maze, state.warden.cell, state.playerCell, state.shiftPhase);
  return { cell: state.playerCell, mode: "HUNT", targetLabel: "YOU", path: huntPath, eta: huntPath ? huntPath.length - 1 : 0 };
}

// The corridor you reuse most is the one the Warden learns to watch.
export function learnedCorridor(state) {
  let bestCell = -1, bestCount = 1;
  for (let i = 0; i < state.visitHeat.length; i++) {
    if (state.visitHeat[i] > bestCount) { bestCount = state.visitHeat[i]; bestCell = i; }
  }
  if (bestCell < 0) return null;
  const { x, y } = cellXY(state.maze.cols, bestCell);
  const side = x < state.maze.cols / 3 ? "west" : x > (2 * state.maze.cols) / 3 ? "east" : "central";
  const band = y < state.maze.rows / 3 ? "north" : y > (2 * state.maze.rows) / 3 ? "south" : "middle";
  return { cell: bestCell, count: bestCount, label: band + "-" + side + " corridor" };
}

export function wardenIntentText(state) {
  const w = state.warden;
  if (w.mode === "INTERCEPT") return "READS YOU: cutting to " + w.targetLabel + " intercept, " + w.eta + " cells out";
  if (w.mode === "HUNT") return "READS YOU: too late to intercept — hunting you, " + w.eta + " cells out";
  return "READS YOU: re-routing after the shift";
}
