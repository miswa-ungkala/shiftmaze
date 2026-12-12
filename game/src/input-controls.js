// Keyboard + mouse input. Keys move/dash/ping/phase; the mouse sets a
// waypoint on the maze (route drawn for you) and clicks the tool buttons.
import { BUTTONS } from "./render-hud.js";
import { MAZE_BOX, mazeGeometry } from "./render-maze.js";

export function createInput(canvas, handlers) {
  const input = {
    left: false, right: false, up: false, down: false, dash: false,
    onEvent: handlers.onEvent,
  };
  const keyMap = {
    ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right",
    ArrowUp: "up", KeyW: "up", ArrowDown: "down", KeyS: "down",
  };
  window.addEventListener("keydown", (e) => {
    if (keyMap[e.code]) { input[keyMap[e.code]] = true; e.preventDefault(); }
    if (e.code === "ShiftLeft" || e.code === "ShiftRight" || e.code === "Space") {
      input.dash = true; e.preventDefault();
    }
    if (e.repeat) return;
    if (e.code === "KeyQ") handlers.onPing();
    if (e.code === "KeyE") handlers.onPhase();
    if (e.code === "KeyP" || e.code === "Escape") handlers.onPause();
    if (e.code === "KeyM") handlers.onMute();
    if (e.code === "KeyR") handlers.onRestart();
    if (e.code === "Enter") handlers.onConfirm();
  });
  window.addEventListener("keyup", (e) => {
    if (keyMap[e.code]) input[keyMap[e.code]] = false;
    if (e.code === "ShiftLeft" || e.code === "ShiftRight" || e.code === "Space") input.dash = false;
  });

  function toGameCoords(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) * canvas.width / rect.width,
      y: (e.clientY - rect.top) * canvas.height / rect.height,
    };
  }

  canvas.addEventListener("pointerdown", (e) => {
    const p = toGameCoords(e);
    for (const b of BUTTONS) {
      if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
        if (b.id === "ping") handlers.onPing();
        if (b.id === "phase") handlers.onPhase();
        if (b.id === "dash") input.dash = true;
        return;
      }
    }
    const cfg = handlers.currentConfig();
    if (!cfg) return;
    const geo = mazeGeometry(cfg);
    if (p.x >= geo.x && p.x < geo.x + geo.w && p.y >= geo.y && p.y < geo.y + geo.h) {
      const cx = Math.floor((p.x - geo.x) / geo.cell);
      const cy = Math.floor((p.y - geo.y) / geo.cell);
      handlers.onWaypoint(cy * cfg.cols + cx);
    } else if (p.x >= MAZE_BOX.x && p.x <= MAZE_BOX.x + MAZE_BOX.w) {
      handlers.onWaypoint(null);
    }
  });
  canvas.addEventListener("pointerup", () => { input.dash = false; });
  return input;
}
