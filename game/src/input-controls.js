import { step, feed, loadChamber } from "./run-state.js";
import { tracePath } from "./maze-generator.js";
import { boardOrigin } from "./render-board.js";
import { beep } from "./audio-synth.js";

// Keyboard + mouse: WASD/arrows, sprint, chalk/rope, lantern, click-pathfind.
export function attachInput(canvas, run, hooks) {
  const held = new Set();
  let moveCooldown = 0;
  window.addEventListener("keydown", (e) => {
    const k = e.key.toLowerCase();
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) e.preventDefault();
    held.add(k);
    if (k === " " && run.state === "play") {
      run.chalk = [run.p.x, run.p.y];
      feed(run, `Chalk mark set at (${run.p.x},${run.p.y}). Q ropes back.`);
      beep("chalk");
    }
    if (k === "q" && run.chalk && run.state === "play") {
      run.p.x = run.chalk[0]; run.p.y = run.chalk[1];
      run.steps += 2; run.totalSteps += 2;
      feed(run, "Roped back to your chalk mark (+2 steps).");
      beep("rope");
    }
    if (k === "e") { run.lantern = !run.lantern; feed(run, `Lantern ${run.lantern ? "ON — wider ink light" : "off"}.`); }
    if (k === "r" && run.state === "play") { loadChamber(run, run.chamberIdx); feed(run, "Chamber restarted — tide reset."); }
    if (k === "enter" && run.state !== "play") hooks.restart();
  });
  window.addEventListener("keyup", (e) => held.delete(e.key.toLowerCase()));
  canvas.addEventListener("click", (e) => {
    if (run.state !== "play") return;
    const rect = canvas.getBoundingClientRect();
    const mx = (e.clientX - rect.left) * (canvas.width / rect.width);
    const my = (e.clientY - rect.top) * (canvas.height / rect.height);
    const [ox, oy, s] = boardOrigin(run.chamber);
    const tx = Math.floor((mx - ox) / s), ty = Math.floor((my - oy) / s);
    const c = run.chamber;
    if (tx < 0 || ty < 0 || tx >= c.w || ty >= c.h) return;
    const path = tracePath(c.grid, c.w, c.h, run.p.x, run.p.y, tx, ty,
      t => t !== 0 && t !== 3);
    hooks.queuePath(path.slice(1));
  });
  return {
    update(dt) {
      moveCooldown -= dt;
      const sprint = held.has("shift") && run.stamina > 2;
      if (sprint) run.stamina = Math.max(0, run.stamina - dt * 38);
      else run.stamina = Math.min(100, run.stamina + dt * 16);
      if (moveCooldown > 0) return;
      const dirs = [["w", 0, -1], ["arrowup", 0, -1], ["s", 0, 1], ["arrowdown", 0, 1],
                    ["a", -1, 0], ["arrowleft", -1, 0], ["d", 1, 0], ["arrowright", 1, 0]];
      for (const [k, dx, dy] of dirs) if (held.has(k)) {
        beep(step(run, dx, dy));
        moveCooldown = sprint ? 0.09 : 0.16;
        return;
      }
      const next = hooks.nextQueued();
      if (next) {
        beep(step(run, Math.sign(next[0] - run.p.x), Math.sign(next[1] - run.p.y)));
        moveCooldown = sprint ? 0.09 : 0.16;
      }
    },
  };
}
