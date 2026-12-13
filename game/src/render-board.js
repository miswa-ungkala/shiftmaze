import { T } from "./maze-generator.js";
import { isFlooded, gateOpen } from "./run-state.js";

// Board renderer: ink-and-brass cartography. Walls read instantly, the exit
// glows, floodwater is unmistakable, warden intent is drawn on the floor.
export const BOARD = { x: 18, y: 66, w: 838, h: 596 };

export function cellSize(c) {
  return Math.floor(Math.min(BOARD.w / c.w, BOARD.h / c.h));
}
export function boardOrigin(c) {
  const s = cellSize(c);
  return [BOARD.x + Math.floor((BOARD.w - s * c.w) / 2), BOARD.y + Math.floor((BOARD.h - s * c.h) / 2), s];
}

export function drawBoard(ctx, run, frame) {
  const c = run.chamber;
  const [ox, oy, s] = boardOrigin(c);
  ctx.fillStyle = "#081826";
  ctx.fillRect(BOARD.x - 6, BOARD.y - 6, BOARD.w + 12, BOARD.h + 12);
  ctx.strokeStyle = "#c9a227"; ctx.lineWidth = 2;
  ctx.strokeRect(BOARD.x - 6, BOARD.y - 6, BOARD.w + 12, BOARD.h + 12);
  for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) {
    const t = c.grid[y * c.w + x];
    const px = ox + x * s, py = oy + y * s;
    const mapped = run.mapped.has(y * c.w + x);
    if (t === T.WALL) {
      ctx.fillStyle = mapped ? "#274b63" : "#12293c";
      ctx.fillRect(px, py, s, s);
      ctx.fillStyle = mapped ? "#356282" : "#18344c";
      ctx.fillRect(px, py, s, Math.max(2, s * 0.18));
      continue;
    }
    const flooded = isFlooded(run, x, y);
    ctx.fillStyle = flooded ? "#1a6fb8" : (mapped ? "#e8dcc0" : "#3d4a54");
    ctx.fillRect(px, py, s, s);
    if (flooded) {
      ctx.strokeStyle = "rgba(140,210,255,.8)"; ctx.lineWidth = 1.5;
      ctx.beginPath();
      const wob = Math.sin(frame / 9 + x * 1.7 + y) * 2;
      ctx.moveTo(px + 2, py + s * 0.62 + wob);
      ctx.quadraticCurveTo(px + s / 2, py + s * 0.45 - wob, px + s - 2, py + s * 0.62 + wob);
      ctx.stroke();
    }
    if (!mapped) continue;
    ctx.strokeStyle = "rgba(90,70,40,.35)"; ctx.lineWidth = 1;
    ctx.strokeRect(px + 0.5, py + 0.5, s - 1, s - 1);
    if (run.visited.has(y * c.w + x)) {
      ctx.fillStyle = "rgba(30,90,140,.35)";
      ctx.beginPath(); ctx.arc(px + s / 2, py + s / 2, Math.max(1.6, s * 0.09), 0, 7); ctx.fill();
    }
    drawTileMark(ctx, run, t, x, y, px, py, s, frame);
  }
  // Chalk mark + rope line
  if (run.chalk) {
    const [cx, cy] = run.chalk;
    ctx.strokeStyle = "#ff5d8f"; ctx.lineWidth = 2.5;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(ox + run.p.x * s + s / 2, oy + run.p.y * s + s / 2);
    ctx.lineTo(ox + cx * s + s / 2, oy + cy * s + s / 2);
    ctx.stroke(); ctx.setLineDash([]);
    label(ctx, "CHALK", ox + cx * s + s / 2, oy + cy * s - 3, "#ff8fb3", 10);
  }
  // Warden intent lines + wardens
  run.wardens.forEach((w, i) => {
    ctx.strokeStyle = "rgba(255,70,70,.75)"; ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(ox + w.x * s + s / 2, oy + w.y * s + s / 2);
    ctx.lineTo(ox + w.intent[0] * s + s / 2, oy + w.intent[1] * s + s / 2);
    ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = "#c1272d";
    ctx.beginPath(); ctx.arc(ox + w.intent[0] * s + s / 2, oy + w.intent[1] * s + s / 2, s * 0.16, 0, 7); ctx.fill();
    drawWarden(ctx, ox + w.x * s, oy + w.y * s, s, frame + i * 20);
    label(ctx, `WARDEN ${i + 1} ${w.mood}`, ox + w.x * s + s / 2, oy + w.y * s - 4, "#ff9a9a", 10);
  });
  drawPlayer(ctx, run, ox, oy, s, frame);
  // Exit beacon label
  const [ex, ey] = c.exit;
  label(ctx, "⬆ EXIT GATE", ox + ex * s + s / 2, oy + ey * s - 6, "#7dff9a", 13);
  label(ctx, "START", ox + c.start[0] * s + s / 2, oy + c.start[1] * s + s + 12, "#9fd8ff", 10);
}

function drawTileMark(ctx, run, t, x, y, px, py, s, frame) {
  const c = run.chamber, cx = px + s / 2, cy = py + s / 2;
  if (t === T.EXIT) {
    const pulse = 0.75 + Math.sin(frame / 8) * 0.25;
    ctx.fillStyle = `rgba(60,255,140,${0.35 * pulse})`;
    ctx.fillRect(px, py, s, s);
    ctx.fillStyle = "#0d5c2e";
    ctx.fillRect(cx - s * 0.26, py + s * 0.14, s * 0.52, s * 0.72);
    ctx.strokeStyle = "#7dff9a"; ctx.lineWidth = 2.5;
    ctx.strokeRect(cx - s * 0.26, py + s * 0.14, s * 0.52, s * 0.72);
    ctx.fillStyle = "#eaffef"; ctx.font = `bold ${Math.floor(s * 0.5)}px Georgia`;
    ctx.textAlign = "center"; ctx.fillText("⬆", cx, cy + s * 0.2);
  } else if (t === T.DOOR) {
    const open = run.doorsOpen.has(y * c.w + x);
    ctx.fillStyle = open ? "#8a6a3b" : "#6b4423";
    ctx.fillRect(px + 2, py + 2, s - 4, s - 4);
    ctx.strokeStyle = "#ffd76a"; ctx.lineWidth = 2;
    ctx.strokeRect(px + 2, py + 2, s - 4, s - 4);
    if (!open) label(ctx, "🔒", cx, cy + s * 0.18, "#fff", Math.floor(s * 0.52));
  } else if (t === T.GATE) {
    const open = gateOpen(run);
    ctx.fillStyle = open ? "rgba(80,220,255,.5)" : "rgba(255,120,60,.65)";
    ctx.fillRect(px + 2, py + 2, s - 4, s - 4);
    label(ctx, open ? "OPEN" : "SHUT", cx, cy + s * 0.14, "#06222e", 9);
  } else if (t === T.TRAP) {
    ctx.strokeStyle = "#a33"; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px + 4, py + s - 4); ctx.lineTo(cx, py + 5); ctx.lineTo(px + s - 4, py + s - 4);
    ctx.stroke();
    label(ctx, "SNARE", cx, py + s + 2, "#ff8a8a", 8);
  } else if (t === T.CURRENT) {
    const cur = c.currents.find(k => k.x === x && k.y === y);
    const arrows = [">>", "<<", "vv", "^^"];
    label(ctx, arrows[cur ? cur.dir : 0], cx, cy + s * 0.2, "#0b5f8a", Math.floor(s * 0.55));
  }
  c.keys.forEach((k, i) => {
    if (k[0] === x && k[1] === y && !run.keysGot.includes(i)) {
      ctx.fillStyle = "#ffd76a";
      ctx.beginPath(); ctx.arc(cx - s * 0.14, cy - s * 0.1, s * 0.16, 0, 7); ctx.fill();
      ctx.fillRect(cx - s * 0.05, cy - s * 0.16, s * 0.38, s * 0.11);
      ctx.fillRect(cx + s * 0.2, cy - s * 0.05, s * 0.1, s * 0.2);
      label(ctx, "KEY", cx, py + s + 2, "#ffd76a", 8);
    }
  });
  c.relics.forEach(r => {
    if (!r.taken && r.x === x && r.y === y) {
      ctx.fillStyle = "#ffd76a";
      ctx.beginPath(); ctx.arc(cx, cy, s * 0.3, 0, 7); ctx.fill();
      label(ctx, "★", cx, cy + s * 0.2, "#7a4d00", Math.floor(s * 0.55));
    }
  });
}

function drawWarden(ctx, px, py, s, frame) {
  const cx = px + s / 2, bob = Math.sin(frame / 7) * 1.5;
  ctx.fillStyle = "#3d0d12";
  ctx.beginPath(); ctx.arc(cx, py + s * 0.38 + bob, s * 0.3, 0, 7); ctx.fill();
  ctx.fillRect(cx - s * 0.3, py + s * 0.38 + bob, s * 0.6, s * 0.48);
  ctx.fillStyle = "#ffdf6b";
  ctx.beginPath(); ctx.arc(cx - s * 0.11, py + s * 0.36 + bob, 2.6, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + s * 0.11, py + s * 0.36 + bob, 2.6, 0, 7); ctx.fill();
  ctx.strokeStyle = "#ffdf6b"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(cx + s * 0.3, py + s * 0.2 + bob);
  ctx.lineTo(cx + s * 0.44, py + s * 0.75 + bob); ctx.stroke();
}

function drawPlayer(ctx, run, ox, oy, s, frame) {
  const px = ox + run.p.x * s, py = oy + run.p.y * s, cx = px + s / 2;
  const bob = Math.sin(frame / 6) * 1.6;
  // Lantern light
  const grad = ctx.createRadialGradient(cx, py + s / 2, 4, cx, py + s / 2, s * (run.lantern ? 3.4 : 2.2));
  grad.addColorStop(0, "rgba(255,214,106,.34)");
  grad.addColorStop(1, "rgba(255,214,106,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(cx - s * 3.4, py - s * 3, s * 6.8, s * 6.8);
  ctx.fillStyle = "#123c5e";
  ctx.beginPath(); ctx.arc(cx, py + s * 0.36 + bob, s * 0.27, 0, 7); ctx.fill();
  ctx.fillStyle = "#1d6fb8";
  ctx.fillRect(cx - s * 0.27, py + s * 0.36 + bob, s * 0.54, s * 0.5);
  ctx.fillStyle = "#ffd76a";
  ctx.fillRect(cx - s * 0.34, py + s * 0.14 + bob, s * 0.68, s * 0.12);
  label(ctx, "YOU · CARTOGRAPHER", cx, py - 6, "#ffe9a8", 11);
}

export function label(ctx, text, x, y, color, size) {
  ctx.font = `bold ${size}px Verdana, sans-serif`;
  ctx.textAlign = "center";
  ctx.lineWidth = 3; ctx.strokeStyle = "rgba(4,18,28,.85)";
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}
