// SHIFTMAZE entry point: canvas, game loop, district flow, screenshot mode.
import {
  createRun, setWaypoint, startDistrict, updateRun, usePhase, usePing,
} from "./game-state.js";
import { createInput } from "./input-controls.js";
import { playEvent, toggleMute } from "./audio-synth.js";
import { drawMaze, VIEW } from "./render-maze.js";
import { drawBottomBar, drawOverlay, drawSidePanel, drawTopBar } from "./render-hud.js";
import { stageShot } from "./shots-staging.js";
import { DISTRICTS, PALETTE } from "./config-levels.js";

const canvas = document.getElementById("game");
const statusEl = document.getElementById("status");
canvas.width = VIEW.w;
canvas.height = VIEW.h;
const ctx = canvas.getContext("2d");

const params = new URLSearchParams(location.search);
const seed = Number(params.get("seed")) || 7;
const shot = params.get("shot");

let run;
if (shot) {
  run = stageShot(shot, seed);
} else {
  run = createRun(seed);
  startDistrict(run, 0);
}

const input = createInput(canvas, {
  onEvent: (name) => playEvent(name, run.state ? run.state.combo : 0),
  onPing: () => { if (usePing(run)) playEvent("ping"); },
  onPhase: () => { if (usePhase(run)) playEvent("phase"); },
  onPause: () => { run.paused = !run.paused; },
  onMute: () => { statusEl.textContent = toggleMute() ? "Sound off" : "Sound on"; },
  onRestart: () => { startDistrict(run, run.districtIndex); },
  onConfirm: confirmFlow,
  onWaypoint: (cell) => { if (cell !== null) setWaypoint(run, cell); },
  currentConfig: () => (run.state ? run.state.cfg : null),
});

function confirmFlow() {
  if (run.phase === "district-won") {
    startDistrict(run, run.districtIndex + 1);
  } else if (run.phase === "campaign-won") {
    const next = createRun(run.seed + 1);
    next.totalScore = 0;
    run = next;
    startDistrict(run, 0);
  } else if (run.phase === "lost") {
    startDistrict(run, run.districtIndex);
  }
}

function fitCanvas() {
  const scale = Math.min(innerWidth / VIEW.w, innerHeight / VIEW.h);
  canvas.style.width = Math.floor(VIEW.w * scale) + "px";
  canvas.style.height = Math.floor(VIEW.h * scale) + "px";
}
addEventListener("resize", fitCanvas);
fitCanvas();

let last = performance.now();
let statusTick = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shot && !run.paused) updateRun(run, input, dt);
  ctx.fillStyle = PALETTE.bg;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  drawTopBar(ctx, run);
  drawMaze(ctx, run, now);
  drawSidePanel(ctx, run, now);
  drawBottomBar(ctx, run);
  drawOverlay(ctx, run);
  if (now - statusTick > 1000 && run.state) {
    statusTick = now;
    const s = run.state;
    statusEl.textContent = "District " + (run.districtIndex + 1) + " of " + DISTRICTS.length +
      ", " + Math.ceil(s.timeLeft) + " seconds left, " + s.keysHeld + " of " + s.cfg.keys + " keys.";
  }
  if (shot) window.__shotReady = true;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
