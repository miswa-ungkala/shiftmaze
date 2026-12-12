// Canvas rendering of the maze itself: walls you read at a glance, the exit
// you can always find, gates about to shift, and the Warden's intent drawn
// on the floor so its thinking is visible, not hidden.
import { PALETTE } from "./config-levels.js";
import { cellXY, gateIsOpen, NORTH, EAST, SOUTH, WEST } from "./maze-generator.js";
import { exploredPercent } from "./game-state.js";

export const VIEW = { w: 1280, h: 720 };
export const MAZE_BOX = { x: 12, y: 62, w: 836, h: 596 };
export const SIDE_BOX = { x: 860, y: 62, w: 408, h: 596 };

export function mazeGeometry(cfg) {
  const cell = Math.floor(Math.min((MAZE_BOX.w - 20) / cfg.cols, (MAZE_BOX.h - 20) / cfg.rows));
  const w = cell * cfg.cols, h = cell * cfg.rows;
  return { cell, x: MAZE_BOX.x + (MAZE_BOX.w - w) / 2, y: MAZE_BOX.y + (MAZE_BOX.h - h) / 2, w, h };
}

export function cellCenter(geo, cols, cell) {
  const { x, y } = cellXY(cols, cell);
  return { x: geo.x + (x + 0.5) * geo.cell, y: geo.y + (y + 0.5) * geo.cell };
}

function panel(ctx, box, fill = PALETTE.panel) {
  ctx.fillStyle = fill;
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  roundRect(ctx, box.x, box.y, box.w, box.h, 12);
  ctx.fill(); ctx.stroke();
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawMaze(ctx, run, timeMs) {
  const s = run.state;
  const geo = mazeGeometry(s.cfg);
  panel(ctx, MAZE_BOX, "#11162e");
  const shakeX = s.shake > 0 ? Math.sin(timeMs / 28) * 4 * s.shake : 0;
  ctx.save();
  ctx.translate(shakeX, 0);

  // Floor: unexplored is dark, explored fills in, heat shows your habits.
  for (let cy = 0; cy < s.cfg.rows; cy++) for (let cx = 0; cx < s.cfg.cols; cx++) {
    const i = cy * s.cfg.cols + cx;
    const px = geo.x + cx * geo.cell, py = geo.y + cy * geo.cell;
    ctx.fillStyle = s.visited[i] ? PALETTE.floorSeen : PALETTE.floor;
    ctx.fillRect(px, py, geo.cell, geo.cell);
    if (s.visitHeat[i] > 1) {
      ctx.fillStyle = "rgba(179,136,255," + Math.min(0.55, 0.14 * s.visitHeat[i]) + ")";
      ctx.fillRect(px + 2, py + 2, geo.cell - 4, geo.cell - 4);
    }
  }
  // Start + exit pads under everything else.
  drawPad(ctx, geo, s, s.startCell, PALETTE.teal, "START");
  const unlocked = s.keysHeld >= s.cfg.keys;
  drawExit(ctx, geo, s, unlocked, timeMs);

  // Planned route (mouse waypoint), ping truth, warden intent.
  if (s.waypointPath) drawPath(ctx, geo, s, s.waypointPath, "rgba(87,184,255,0.85)", 3, [2, 6]);
  if (s.pingPath) drawPath(ctx, geo, s, s.pingPath, PALETTE.teal, 5, [10, 6]);
  if (s.warden.path && s.warden.path.length > 1) {
    drawPath(ctx, geo, s, s.warden.path, "rgba(255,77,109,0.9)", 3, [7, 6]);
    if (s.warden.interceptCell !== undefined) {
      const c = cellCenter(geo, s.cfg.cols, s.warden.interceptCell);
      ctx.strokeStyle = PALETTE.red; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(c.x, c.y, geo.cell * 0.42, 0, Math.PI * 2); ctx.stroke();
      label(ctx, "INTERCEPT", c.x, c.y - geo.cell * 0.55, PALETTE.red, 11);
    }
  }

  drawPickups(ctx, geo, s, timeMs);
  drawGatesAndCracked(ctx, geo, s, timeMs);
  drawWalls(ctx, geo, s);
  drawWarden(ctx, geo, s, timeMs);
  drawPlayer(ctx, geo, s, timeMs);
  ctx.restore();

  // Shift warning strip: the next rewrite is always announced.
  if (s.shiftTimer <= 3 && !s.finished) {
    ctx.fillStyle = "rgba(255,159,46,0.92)";
    roundRect(ctx, MAZE_BOX.x + 180, MAZE_BOX.y + 10, 476, 34, 8); ctx.fill();
    ctx.fillStyle = "#1a1206";
    ctx.font = "900 19px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("⚠ WALLS SHIFT IN " + s.shiftTimer.toFixed(1) + "s — gates swap", MAZE_BOX.x + MAZE_BOX.w / 2, MAZE_BOX.y + 34);
  }
  if (s.flashTimer > 0 && s.flash) {
    ctx.font = "900 20px system-ui, sans-serif";
    const w = ctx.measureText(s.flash).width + 36;
    ctx.fillStyle = "rgba(13,16,32,0.88)";
    roundRect(ctx, MAZE_BOX.x + (MAZE_BOX.w - w) / 2, MAZE_BOX.y + MAZE_BOX.h - 52, w, 38, 9); ctx.fill();
    ctx.strokeStyle = PALETTE.gold; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = PALETTE.gold; ctx.textAlign = "center";
    ctx.fillText(s.flash, MAZE_BOX.x + MAZE_BOX.w / 2, MAZE_BOX.y + MAZE_BOX.h - 27);
  }
  ctx.fillStyle = PALETTE.dim;
  ctx.font = "700 13px system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("MAP " + exploredPercent(s) + "% · " + s.cfg.cols + "×" + s.cfg.rows,
    MAZE_BOX.x + 14, MAZE_BOX.y + 24);
  return geo;
}

function drawPad(ctx, geo, s, cell, color, text) {
  const c = cellCenter(geo, s.cfg.cols, cell);
  ctx.fillStyle = color;
  roundRect(ctx, c.x - geo.cell * 0.42, c.y - geo.cell * 0.42, geo.cell * 0.84, geo.cell * 0.84, 7);
  ctx.globalAlpha = 0.28; ctx.fill(); ctx.globalAlpha = 1;
  label(ctx, text, c.x, c.y + geo.cell * 0.62, color, 11);
}

function drawExit(ctx, geo, s, unlocked, timeMs) {
  const c = cellCenter(geo, s.cfg.cols, s.exitCell);
  const pulse = 1 + Math.sin(timeMs / 220) * 0.08;
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.scale(pulse, pulse);
  ctx.fillStyle = unlocked ? PALETTE.green : "#5a4a1f";
  ctx.strokeStyle = unlocked ? "#d8ffd8" : PALETTE.gold;
  ctx.lineWidth = 3;
  roundRect(ctx, -geo.cell * 0.44, -geo.cell * 0.44, geo.cell * 0.88, geo.cell * 0.88, 8);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#10131f";
  ctx.font = "900 " + Math.round(geo.cell * 0.52) + "px system-ui, sans-serif";
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(unlocked ? "➜" : "🔒", 0, 1);
  ctx.restore();
  ctx.textBaseline = "alphabetic";
  label(ctx, unlocked ? "EXIT OPEN!" : "EXIT · " + s.keysHeld + "/" + s.cfg.keys + " KEYS",
    Math.min(c.x, MAZE_BOX.x + MAZE_BOX.w - 82), c.y + geo.cell * 0.78,
    unlocked ? PALETTE.green : PALETTE.gold, 13);
}

function drawPath(ctx, geo, s, path, color, width, dash) {
  if (!path || path.length < 2) return;
  ctx.strokeStyle = color; ctx.lineWidth = width;
  ctx.setLineDash(dash); ctx.lineJoin = "round"; ctx.lineCap = "round";
  ctx.beginPath();
  path.forEach((cell, i) => {
    const c = cellCenter(geo, s.cfg.cols, cell);
    if (i === 0) ctx.moveTo(c.x, c.y); else ctx.lineTo(c.x, c.y);
  });
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawPickups(ctx, geo, s, timeMs) {
  const bob = Math.sin(timeMs / 260) * 2.5;
  for (const shard of s.shards) {
    if (shard.taken) continue;
    const c = cellCenter(geo, s.cfg.cols, shard.cell);
    ctx.save(); ctx.translate(c.x, c.y + bob * 0.4); ctx.rotate(Math.PI / 4);
    ctx.fillStyle = PALETTE.teal;
    const r = geo.cell * 0.20;
    ctx.fillRect(-r, -r, r * 2, r * 2);
    ctx.strokeStyle = "#d9fff6"; ctx.lineWidth = 1.5; ctx.strokeRect(-r, -r, r * 2, r * 2);
    ctx.restore();
  }
  for (const orb of s.timeOrbs) {
    if (orb.taken) continue;
    const c = cellCenter(geo, s.cfg.cols, orb.cell);
    ctx.fillStyle = PALETTE.blue;
    ctx.beginPath(); ctx.arc(c.x, c.y + bob, geo.cell * 0.26, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#0b1c2c"; ctx.font = "900 13px system-ui, sans-serif"; ctx.textAlign = "center";
    ctx.fillText("+8s", c.x, c.y + bob + 4.5);
  }
  if (s.heartPickup && !s.heartPickup.taken) {
    const c = cellCenter(geo, s.cfg.cols, s.heartPickup.cell);
    ctx.font = Math.round(geo.cell * 0.62) + "px system-ui, sans-serif"; ctx.textAlign = "center";
    ctx.fillText("❤️", c.x, c.y + geo.cell * 0.24 + bob);
  }
  for (const key of s.keys) {
    if (key.taken) continue;
    const c = cellCenter(geo, s.cfg.cols, key.cell);
    ctx.save();
    ctx.shadowColor = PALETTE.gold; ctx.shadowBlur = 14;
    ctx.font = Math.round(geo.cell * 0.78) + "px system-ui, sans-serif"; ctx.textAlign = "center";
    ctx.fillText("🗝️", c.x, c.y + geo.cell * 0.28 + bob);
    ctx.restore();
    label(ctx, "KEY " + (key.id + 1), c.x, c.y - geo.cell * 0.48, PALETTE.gold, 12);
  }
}

function edgeSegment(geo, s, gate) {
  const a = cellXY(s.cfg.cols, gate.a);
  if (gate.bit === EAST) {
    const x = geo.x + (a.x + 1) * geo.cell;
    return { x1: x, y1: geo.y + a.y * geo.cell, x2: x, y2: geo.y + (a.y + 1) * geo.cell };
  }
  const y = geo.y + (a.y + 1) * geo.cell;
  return { x1: geo.x + a.x * geo.cell, y1: y, x2: geo.x + (a.x + 1) * geo.cell, y2: y };
}

function drawGatesAndCracked(ctx, geo, s, timeMs) {
  for (const gate of s.maze.gates) {
    const seg = edgeSegment(geo, s, gate);
    const open = gateIsOpen(gate, s.shiftPhase);
    const warn = s.shiftTimer <= 3 && Math.floor(timeMs / 180) % 2 === 0;
    ctx.strokeStyle = open ? PALETTE.green : (warn ? "#ffffff" : PALETTE.amber);
    ctx.lineWidth = open ? 6 : 10;
    ctx.setLineDash(open ? [3, 7] : []);
    ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(seg.x1, seg.y1); ctx.lineTo(seg.x2, seg.y2); ctx.stroke();
    ctx.setLineDash([]);
    const mx = (seg.x1 + seg.x2) / 2, my = (seg.y1 + seg.y2) / 2;
    ctx.fillStyle = open ? PALETTE.green : PALETTE.amber;
    ctx.beginPath(); ctx.arc(mx, my, 4, 0, Math.PI * 2); ctx.fill();
  }
  for (const wall of s.maze.cracked) {
    if (wall.broken) continue;
    const seg = edgeSegment(geo, s, wall);
    ctx.strokeStyle = PALETTE.cracked; ctx.lineWidth = 7; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(seg.x1, seg.y1); ctx.lineTo(seg.x2, seg.y2); ctx.stroke();
    ctx.strokeStyle = "#2a0f08"; ctx.lineWidth = 2;
    const mx = (seg.x1 + seg.x2) / 2, my = (seg.y1 + seg.y2) / 2;
    ctx.beginPath();
    ctx.moveTo(mx - 5, my - 5); ctx.lineTo(mx + 2, my); ctx.lineTo(mx - 3, my + 6);
    ctx.stroke();
  }
}

function drawWalls(ctx, geo, s) {
  ctx.lineCap = "round";
  for (const pass of [{ color: PALETTE.wallShadow, width: 7, dy: 2 }, { color: PALETTE.wall, width: 5, dy: 0 }]) {
    ctx.strokeStyle = pass.color; ctx.lineWidth = pass.width;
    ctx.beginPath();
    for (let cy = 0; cy < s.cfg.rows; cy++) for (let cx = 0; cx < s.cfg.cols; cx++) {
      const w = s.maze.walls[cy * s.cfg.cols + cx];
      const x = geo.x + cx * geo.cell, y = geo.y + cy * geo.cell + pass.dy;
      if (w & NORTH) { ctx.moveTo(x, y); ctx.lineTo(x + geo.cell, y); }
      if (w & WEST) { ctx.moveTo(x, y); ctx.lineTo(x, y + geo.cell); }
      if (cy === s.cfg.rows - 1 && (w & SOUTH)) { ctx.moveTo(x, y + geo.cell); ctx.lineTo(x + geo.cell, y + geo.cell); }
      if (cx === s.cfg.cols - 1 && (w & EAST)) { ctx.moveTo(x + geo.cell, y); ctx.lineTo(x + geo.cell, y + geo.cell); }
    }
    ctx.stroke();
  }
}

function drawPlayer(ctx, geo, s, timeMs) {
  const x = geo.x + s.player.x * geo.cell;
  const y = geo.y + s.player.y * geo.cell;
  const blink = s.invulnerable > 0 && Math.floor(timeMs / 110) % 2 === 0;
  ctx.save();
  ctx.globalAlpha = blink ? 0.35 : 1;
  ctx.shadowColor = PALETTE.gold; ctx.shadowBlur = 16;
  ctx.fillStyle = PALETTE.gold;
  ctx.beginPath(); ctx.arc(x, y, geo.cell * 0.34, 0, Math.PI * 2); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#3a2a05";
  ctx.beginPath(); ctx.arc(x + s.player.facing * geo.cell * 0.12, y - geo.cell * 0.06, geo.cell * 0.07, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#3a2a05"; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(x, y + geo.cell * 0.05, geo.cell * 0.17, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  ctx.restore();
  label(ctx, "YOU", x, y - geo.cell * 0.52, PALETTE.gold, 12);
}

function drawWarden(ctx, geo, s, timeMs) {
  const x = geo.x + s.warden.x * geo.cell;
  const y = geo.y + s.warden.y * geo.cell;
  const r = geo.cell * 0.38;
  ctx.save();
  ctx.shadowColor = PALETTE.red; ctx.shadowBlur = 18;
  ctx.fillStyle = "#3d0f22";
  ctx.strokeStyle = PALETTE.red; ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.lineTo(x + r, y + r * 0.75);
  ctx.lineTo(x + r * 0.4, y + r * 0.45);
  ctx.lineTo(x, y + r * 0.8);
  ctx.lineTo(x - r * 0.4, y + r * 0.45);
  ctx.lineTo(x - r, y + r * 0.75);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#ffffff";
  const look = Math.atan2(s.player.y - s.warden.y, s.player.x - s.warden.x);
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(x + side * r * 0.36 + Math.cos(look) * 3, y - r * 0.18 + Math.sin(look) * 3, r * 0.16, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = PALETTE.red;
  ctx.beginPath(); ctx.arc(x, y + r * 0.34, r * 0.13, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  label(ctx, "WARDEN", x, y - r - 7, PALETTE.red, 12);
}

export function label(ctx, text, x, y, color, size) {
  ctx.font = "900 " + size + "px system-ui, sans-serif";
  ctx.textAlign = "center";
  const w = ctx.measureText(text).width + 10;
  ctx.fillStyle = "rgba(10,12,26,0.78)";
  roundRect(ctx, x - w / 2, y - size - 3, w, size + 7, 5); ctx.fill();
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}
