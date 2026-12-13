import { newRun, loadChamber, tick } from "./run-state.js";
import { drawBoard } from "./render-board.js";
import { drawHud } from "./render-hud.js";
import { attachInput } from "./input-controls.js";
import { stageShot } from "./shots-staging.js";

// FLOODLINE entry point: fixed-seed run, render loop, ?shot=N staging.
const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
let run = newRun(20261213);
loadChamber(run, 0);
let queue = [];
const input = attachInput(canvas, run, {
  restart() { run = newRun(20261213); loadChamber(run, 0); queue = []; },
  queuePath(p) { queue = p; },
  nextQueued() { return queue.length ? queue.shift() : null; },
});
const params = new URLSearchParams(location.search);
const shot = Number(params.get("shot") || 0);
if (shot >= 1 && shot <= 4) stageShot(run, shot);
window.__floodline = run;

let frame = 0, last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now; frame++;
  if (!shot) { tick(run, dt); input.update(dt); }
  ctx.save();
  if (run.shake > 0) ctx.translate((frame % 3) - 1, (frame % 2) * 2 - 1);
  ctx.fillStyle = "#06121c"; ctx.fillRect(-4, -4, 1288, 728);
  drawBoard(ctx, run, shot ? 120 : frame);
  drawHud(ctx, run, frame);
  ctx.restore();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
