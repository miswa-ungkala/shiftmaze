import { loadChamber, step, feed } from "./run-state.js";
import { tracePath } from "./maze-generator.js";

// Deterministic screenshot staging: autopilot walks a real route (key, relic,
// toward exit) so every shot is a genuine mid-run frame, never a menu.
function walkTo(run, tx, ty, maxSteps) {
  const c = run.chamber;
  let stuck = 0;
  for (let n = 0; n < maxSteps; n++) {
    if (run.p.x === tx && run.p.y === ty) return;
    const path = tracePath(c.grid, c.w, c.h, run.p.x, run.p.y, tx, ty,
      (t, x, y) => t !== 0 && (t !== 3 || run.keysHeld > 0 || run.doorsOpen.has(y * c.w + x)));
    if (path.length < 2) return;
    const before = [run.p.x, run.p.y];
    step(run, Math.sign(path[1][0] - run.p.x), Math.sign(path[1][1] - run.p.y));
    if (run.p.x === before[0] && run.p.y === before[1] && ++stuck > 6) return;
    if (run.state !== "play") return;
  }
}

export function stageShot(run, shot) {
  if (shot === 1) {
    // Cover: chamber V mid-run — flood rising, wardens reading, tools spent.
    loadChamber(run, 4);
    run.grades = ["S", "A", "A", "B"];
    run.score = 2840; run.combo = 2; run.bestCombo = 4; run.hearts = 2;
    run.totalSteps = 391; run.totalTime = 402; run.relicsTotal = 7;
    const c = run.chamber;
    if (c.keys.length) walkTo(run, c.keys[0][0], c.keys[0][1], 90);
    const relic = c.relics.find(r => !r.taken);
    if (relic) walkTo(run, relic.x, relic.y, 70);
    run.chalk = [c.start[0] + 2, c.start[1]];
    run.lantern = true;
    // Walk partway to the exit so the map is half-inked and flood is live.
    walkTo(run, c.exit[0], c.exit[1], 26);
    run.time = 34; // flood ~45% on a 75s tide
    run.combo = 2;
    run.stamina = 62; run.air = 78;
    feed(run, "Warden reads your eastward habit — intent marked red.");
    feed(run, "Flood 45% — low corridors drowning behind you.");
  } else if (shot === 2) {
    // Early chamber: key hunt, first warden, map filling.
    loadChamber(run, 1);
    run.grades = ["S"]; run.score = 940; run.totalSteps = 88; run.totalTime = 96;
    const c = run.chamber;
    if (c.keys.length) walkTo(run, c.keys[0][0], c.keys[0][1], 60);
    walkTo(run, c.exit[0], c.exit[1], 14);
    run.time = 22;
    feed(run, "Brass key in hand — the locked door waits on the ink route.");
  } else if (shot === 3) {
    // Late chamber: three wardens, gates shut, flood high.
    loadChamber(run, 7);
    run.grades = ["S", "A", "A", "B", "A", "B", "A"];
    run.score = 5120; run.combo = 3; run.hearts = 2; run.relicsTotal = 15;
    run.totalSteps = 812; run.totalTime = 845;
    const c = run.chamber;
    if (c.keys.length) walkTo(run, c.keys[0][0], c.keys[0][1], 110);
    const relic = c.relics.find(r => !r.taken);
    if (relic) walkTo(run, relic.x, relic.y, 80);
    walkTo(run, c.exit[0], c.exit[1], 30);
    run.time = 41; run.air = 54; run.stamina = 38;
    feed(run, "Three wardens, one gate, flood at 68% — sprint or rope back?");
  } else {
    // Victory frame after the final chamber.
    loadChamber(run, 8);
    run.grades = ["S", "A", "A", "B", "A", "B", "A", "A"];
    run.score = 6985; run.combo = 4; run.bestCombo = 6; run.relicsTotal = 21;
    run.totalSteps = 1044; run.totalTime = 1097;
    const c = run.chamber;
    if (c.keys.length) walkTo(run, c.keys[0][0], c.keys[0][1], 130);
    walkTo(run, c.exit[0], c.exit[1], 200);
    if (run.state === "play") { run.state = "won"; run.grades.push("A"); }
    feed(run, "The Floodline charted — every chamber inked before the drowning.");
  }
  return run;
}
