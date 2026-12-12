// HUD: every system readable in one frame — objective, clock, score, combo,
// hearts, keys, the filling map, the Warden's read on you, the shift timer,
// tools, district checklist, legend, event log and the control bar.
import { DISTRICTS, PALETTE } from "./config-levels.js";
import { exploredPercent, projectedGrade } from "./game-state.js";
import { wardenIntentText } from "./warden-ai.js";
import { SIDE_BOX, VIEW, roundRect } from "./render-maze.js";

export const BUTTONS = [
  { id: "ping", label: "Q · PING PATH", x: 860, y: 668, w: 142, h: 38 },
  { id: "phase", label: "E · PHASE WALL", x: 1012, y: 668, w: 150, h: 38 },
  { id: "dash", label: "SHIFT · DASH", x: 1172, y: 668, w: 96, h: 38 },
];

function text(ctx, str, x, y, size, color, weight = 800, align = "left") {
  ctx.font = weight + " " + size + "px system-ui, sans-serif";
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.fillText(str, x, y);
}

function bar(ctx, x, y, w, h, frac, color) {
  ctx.fillStyle = "#0d1126";
  roundRect(ctx, x, y, w, h, h / 2); ctx.fill();
  ctx.fillStyle = color;
  if (frac > 0.01) { roundRect(ctx, x, y, Math.max(h, w * Math.min(1, frac)), h, h / 2); ctx.fill(); }
  ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, h / 2); ctx.stroke();
}

export function formatClock(seconds) {
  const t = Math.max(0, Math.ceil(seconds));
  return Math.floor(t / 60) + ":" + String(t % 60).padStart(2, "0");
}

export function drawTopBar(ctx, run) {
  const s = run.state;
  ctx.fillStyle = "#12172f";
  ctx.fillRect(0, 0, VIEW.w, 54);
  ctx.fillStyle = PALETTE.panelEdge;
  ctx.fillRect(0, 54, VIEW.w, 2);
  text(ctx, "SHIFTMAZE", 16, 36, 27, PALETTE.gold, 900);
  text(ctx, "the maze that remembers you", 196, 35, 14, PALETTE.dim, 700);
  text(ctx, "DISTRICT " + (run.districtIndex + 1) + "/7 · " + s.cfg.name, 430, 24, 16, PALETTE.ink, 900);
  const objective = s.keysHeld < s.cfg.keys
    ? "OBJECTIVE: take " + (s.cfg.keys - s.keysHeld) + " more key(s), then reach the EXIT"
    : "OBJECTIVE: EXIT UNLOCKED — run for the green door!";
  text(ctx, objective, 430, 45, 14, s.keysHeld < s.cfg.keys ? PALETTE.teal : PALETTE.green, 800);

  const danger = s.timeLeft <= 20;
  text(ctx, "⏱ " + formatClock(s.timeLeft), 905, 38, 30, danger ? PALETTE.red : PALETTE.ink, 900, "center");
  text(ctx, "left · par " + formatClock(s.cfg.par), 905, 52, 11, PALETTE.dim, 700, "center");
  text(ctx, "SCORE " + (run.totalScore + (s.won ? 0 : s.score)).toLocaleString("en-US"), 1264, 27, 21, PALETTE.gold, 900, "right");
  text(ctx, "combo x" + s.combo + " (best x" + s.bestCombo + ") · grade pace " + projectedGrade(s),
    1264, 48, 13, s.combo >= 3 ? PALETTE.teal : PALETTE.dim, 800, "right");
}

export function drawSidePanel(ctx, run, timeMs) {
  const s = run.state;
  const x = SIDE_BOX.x, w = SIDE_BOX.w;
  ctx.fillStyle = PALETTE.panel;
  ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 2;
  roundRect(ctx, x, SIDE_BOX.y, w, SIDE_BOX.h, 12); ctx.fill(); ctx.stroke();
  let y = SIDE_BOX.y + 30;

  // Vitals row: hearts, keys, shards — counted, not implied.
  text(ctx, "❤️".repeat(Math.max(0, s.hearts)) + "🖤".repeat(Math.max(0, 3 - s.hearts)), x + 16, y, 20, PALETTE.ink);
  text(ctx, "🗝️ " + s.keysHeld + "/" + s.cfg.keys, x + 150, y, 19, PALETTE.gold, 900);
  const shardsTaken = s.shards.filter((v) => v.taken).length;
  text(ctx, "◆ " + shardsTaken + "/" + s.shards.length + " shards", x + 240, y, 17, PALETTE.teal, 900);
  y += 16;
  bar(ctx, x + 16, y, w - 32, 10, s.comboTimer / 6, PALETTE.teal);
  text(ctx, "combo window " + Math.max(0, s.comboTimer).toFixed(1) + "s", x + w - 16, y + 24, 12, PALETTE.dim, 700, "right");
  y += 38;

  // The map that fills as you go.
  text(ctx, "MAP — fills as you explore · " + exploredPercent(s) + "%", x + 16, y, 15, PALETTE.ink, 900);
  y += 8;
  drawMinimap(ctx, run, x + 16, y, w - 32, 88);
  y += 98;
  text(ctx, "LEGEND ◆ shard · 🗝️ key · +8s · ❤️ · purple = reused route", x + 16, y, 12, PALETTE.dim, 700);
  y += 16;
  text(ctx, "amber gate shut · green gate open · orange crack = phase (E)", x + 16, y, 12, PALETTE.dim, 700);
  y += 10;

  // The Warden reads you: intent, distance, learned corridor.
  ctx.fillStyle = "#2a1220";
  roundRect(ctx, x + 12, y, w - 24, 78, 10); ctx.fill();
  ctx.strokeStyle = PALETTE.red; ctx.lineWidth = 1.5; ctx.stroke();
  text(ctx, "👁 WARDEN READS YOU", x + 24, y + 22, 16, PALETTE.red, 900);
  text(ctx, wardenIntentText(s), x + 24, y + 43, 13.5, PALETTE.ink, 700);
  const learned = s.learned
    ? "Learned your " + s.learned.label + " (used " + s.learned.count + "×)"
    : "Still learning your routes…";
  text(ctx, learned, x + 24, y + 63, 13, PALETTE.violet, 700);
  text(ctx, "speed " + s.cfg.wardenSpeed.toFixed(2) + " cells/s", x + w - 24, y + 22, 12, PALETTE.dim, 700, "right");
  y += 88;

  // Next wall shift.
  const openCount = s.maze.gates.filter((g) => g.phase === s.shiftPhase).length;
  text(ctx, "🧱 NEXT WALL SHIFT in " + s.shiftTimer.toFixed(1) + "s", x + 16, y + 6, 16,
    s.shiftTimer <= 3 ? PALETTE.amber : PALETTE.ink, 900);
  text(ctx, openCount + " open · " + (s.maze.gates.length - openCount) + " shut · #" + (s.shifts + 1),
    x + w - 16, y + 6, 12.5, PALETTE.dim, 700, "right");
  bar(ctx, x + 16, y + 14, w - 32, 12, s.shiftTimer / s.cfg.shiftEvery,
    s.shiftTimer <= 3 ? PALETTE.amber : PALETTE.blue);
  y += 44;

  // Tools that change the route.
  text(ctx, "TOOLS", x + 16, y + 6, 15, PALETTE.ink, 900);
  text(ctx, "🔦 ping ×" + s.pingsLeft, x + 110, y + 6, 15, s.pingsLeft ? PALETTE.teal : PALETTE.dim, 900);
  text(ctx, "👻 phase ×" + s.phasesLeft, x + 220, y + 6, 15, s.phasesLeft ? PALETTE.cracked : PALETTE.dim, 900);
  text(ctx, "dash", x + 330, y + 6, 13, PALETTE.dim, 800);
  bar(ctx, x + 330, y + 12, 62, 9, s.dashStamina, PALETTE.gold);
  y += 36;

  // District checklist with grades.
  text(ctx, "7 DISTRICTS", x + 16, y + 4, 15, PALETTE.ink, 900);
  text(ctx, "run " + formatClock(s.elapsed) + " · steps " + s.steps + " · dead ends " + s.deadEndsHit,
    x + w - 16, y + 4, 12.5, PALETTE.dim, 700, "right");
  y += 14;
  DISTRICTS.forEach((d, i) => {
    const done = run.grades[i];
    const current = i === run.districtIndex;
    ctx.fillStyle = current ? "#26305c" : "#141a33";
    roundRect(ctx, x + 14, y, w - 28, 19, 6); ctx.fill();
    const mark = done ? "✓ " + done : current ? "▶" : "·";
    text(ctx, mark + " " + (i + 1) + " " + d.name, x + 24, y + 14, 12.5,
      done ? PALETTE.green : current ? PALETTE.gold : PALETTE.dim, 800);
    text(ctx, d.cols + "×" + d.rows + " · " + d.keys + " key · par " + formatClock(d.par),
      x + w - 24, y + 14, 11.5, PALETTE.dim, 700, "right");
    y += 21;
  });
  y += 4;

  // Event log: what just cost or paid you.
  text(ctx, "LOG", x + 16, y + 4, 12, PALETTE.dim, 900);
  y += 18;
  for (const line of run.log.slice(-2)) {
    text(ctx, "• " + line, x + 16, y, 12, PALETTE.ink, 600);
    y += 15;
  }
}

function drawMinimap(ctx, run, x, y, w, h) {
  const s = run.state;
  ctx.fillStyle = "#0d1126";
  roundRect(ctx, x, y, w, h, 8); ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 1.5; ctx.stroke();
  const cw = w / s.cfg.cols, ch = h / s.cfg.rows;
  for (let cy = 0; cy < s.cfg.rows; cy++) for (let cx = 0; cx < s.cfg.cols; cx++) {
    const i = cy * s.cfg.cols + cx;
    if (!s.visited[i]) continue;
    ctx.fillStyle = s.visitHeat[i] > 1 ? PALETTE.heat : "#3d4c8f";
    ctx.fillRect(x + cx * cw + 0.5, y + cy * ch + 0.5, cw - 1, ch - 1);
  }
  const dot = (cell, color, r) => {
    const cx = cell % s.cfg.cols, cy = Math.floor(cell / s.cfg.cols);
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(x + (cx + 0.5) * cw, y + (cy + 0.5) * ch, r, 0, Math.PI * 2); ctx.fill();
  };
  for (const k of s.keys) if (!k.taken) dot(k.cell, PALETTE.gold, 4.5);
  dot(s.exitCell, s.keysHeld >= s.cfg.keys ? PALETTE.green : PALETTE.gold, 5.5);
  dot(s.warden.cell, PALETTE.red, 4.5);
  dot(s.playerCell, "#ffffff", 4.5);
  text(ctx, "white you · red warden · gold key/exit", x + w - 8, y + h - 7, 11, PALETTE.dim, 700, "right");
}

export function drawBottomBar(ctx, run) {
  const s = run.state;
  ctx.fillStyle = "#12172f";
  ctx.fillRect(0, 666, VIEW.w, 54);
  ctx.fillStyle = PALETTE.panelEdge;
  ctx.fillRect(0, 666, VIEW.w, 2);
  text(ctx, "WASD/←↑↓→ move · SHIFT dash · Q ping · E phase wall · CLICK = waypoint · R restart · P pause",
    16, 690, 15.5, PALETTE.ink, 800);
  const shardsTaken = s.shards.filter((v) => v.taken).length;
  text(ctx, "efficiency: " + s.steps + " steps · " + s.distance.toFixed(0) + " cells run · shards " +
    shardsTaken + "/" + s.shards.length + " · wrong turns " + s.deadEndsHit + " (-40 each)",
    16, 712, 13, PALETTE.dim, 700);
  for (const b of BUTTONS) {
    const active = (b.id === "ping" && s.pingsLeft > 0) || (b.id === "phase" && s.phasesLeft > 0) || b.id === "dash";
    ctx.fillStyle = active ? "#26305c" : "#171c33";
    ctx.strokeStyle = active ? PALETTE.teal : PALETTE.panelEdge;
    ctx.lineWidth = 2;
    roundRect(ctx, b.x, b.y, b.w, b.h, 9); ctx.fill(); ctx.stroke();
    text(ctx, b.label, b.x + b.w / 2, b.y + 25, b.w < 100 ? 13 : 15, active ? PALETTE.ink : PALETTE.dim, 900, "center");
  }
}

export function drawOverlay(ctx, run) {
  const s = run.state;
  if (run.phase === "playing" && !run.paused) return;
  ctx.fillStyle = "rgba(8,10,22,0.62)";
  ctx.fillRect(0, 54, VIEW.w, VIEW.h - 54);
  const cx = VIEW.w / 2;
  ctx.fillStyle = PALETTE.panel;
  ctx.strokeStyle = PALETTE.gold; ctx.lineWidth = 3;
  roundRect(ctx, cx - 330, 140, 660, 440, 18); ctx.fill(); ctx.stroke();
  const title = run.paused ? "PAUSED" : run.message;
  text(ctx, title, cx, 215, 34, PALETTE.gold, 900, "center");
  if (run.paused) {
    text(ctx, "P to resume · the Warden waits, the walls do not forget", cx, 260, 17, PALETTE.ink, 700, "center");
    return;
  }
  const shardsTaken = s.shards.filter((v) => v.taken).length;
  const rows = [
    ["District", (run.districtIndex + 1) + "/7 · " + s.cfg.name],
    ["Time", s.elapsed.toFixed(1) + "s (par " + s.cfg.par + "s) · " + formatClock(s.timeLeft) + " left"],
    ["Steps counted", s.steps + " · " + s.distance.toFixed(0) + " cells · dead ends " + s.deadEndsHit],
    ["Shards / best combo", shardsTaken + "/" + s.shards.length + " · x" + s.bestCombo],
    ["Wall shifts survived", String(s.shifts)],
    ["Map filled", exploredPercent(s) + "%"],
  ];
  if (s.won) rows.push(["Exit bonus", "+" + (s.bonus || 0).toLocaleString("en-US") + " · grade " + s.grade]);
  rows.push(["Total score", (run.totalScore + (s.won ? 0 : s.score)).toLocaleString("en-US")]);
  let y = 268;
  for (const [k, v] of rows) {
    text(ctx, k, cx - 280, y, 17, PALETTE.dim, 700);
    text(ctx, v, cx + 280, y, 17, PALETTE.ink, 900, "right");
    y += 34;
  }
  const prompt = run.phase === "district-won" ? "ENTER — next district"
    : run.phase === "campaign-won" ? "ENTER — new run, harder seed"
    : "ENTER — retry this district";
  text(ctx, prompt, cx, y + 22, 21, PALETTE.teal, 900, "center");
}
