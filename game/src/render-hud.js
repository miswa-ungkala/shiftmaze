import { CHAMBERS, TOOLS } from "./chamber-table.js";
import { tideLevel, gateOpen, compass, mappedPct, gradeFor } from "./run-state.js";
import { label } from "./render-board.js";

// HUD: every system readable in one frame — objective, tide, map %, tools,
// warden reads, chamber checklist, feed, controls.
export function drawHud(ctx, run, frame) {
  const ch = CHAMBERS[run.chamberIdx];
  const c = run.chamber;
  // Top bar
  ctx.fillStyle = "#0a2438"; ctx.fillRect(0, 0, 1280, 54);
  ctx.fillStyle = "#ffd76a"; ctx.font = "bold 25px Georgia"; ctx.textAlign = "left";
  ctx.fillText("🌊 FLOODLINE", 18, 36);
  ctx.fillStyle = "#cfe9ff"; ctx.font = "bold 14px Verdana";
  ctx.fillText("The Drowning Cartographer", 215, 36);
  const hearts = "❤".repeat(Math.max(0, run.hearts)) + "♡".repeat(Math.max(0, 3 - run.hearts));
  ctx.font = "bold 17px Verdana"; ctx.fillStyle = "#ff8fa3";
  ctx.fillText(hearts, 470, 36);
  ctx.fillStyle = "#fff";
  ctx.fillText(`SCORE ${run.score.toLocaleString("en-US")}`, 565, 36);
  ctx.fillStyle = "#ffd76a";
  ctx.fillText(`COMBO ×${run.combo}`, 745, 36);
  ctx.fillStyle = "#9fd8ff";
  const mm = String(Math.floor(run.totalTime / 60)).padStart(2, "0");
  const ss = String(Math.floor(run.totalTime % 60)).padStart(2, "0");
  ctx.fillText(`⏱ ${mm}:${ss}`, 875, 36);
  ctx.fillStyle = "#cfe9ff";
  ctx.fillText(`STEPS ${run.totalSteps}`, 985, 36);
  ctx.fillStyle = "#7dff9a";
  ctx.fillText(`CHAMBER ${run.chamberIdx + 1}/9`, 1120, 36);

  // Right panel
  const X = 884, W = 378;
  ctx.fillStyle = "#0a2438"; ctx.fillRect(X, 66, W, 596);
  ctx.strokeStyle = "#c9a227"; ctx.lineWidth = 2; ctx.strokeRect(X, 66, W, 596);
  let y = 92;
  const head = (t) => { ctx.fillStyle = "#ffd76a"; ctx.font = "bold 14.5px Verdana"; ctx.textAlign = "left"; ctx.fillText(t, X + 14, y); y += 19; };
  const line = (t, col = "#e6f2fb", size = 12.5) => { ctx.fillStyle = col; ctx.font = `${size}px Verdana`; ctx.textAlign = "left"; ctx.fillText(t, X + 14, y); y += size + 4.5; };

  head(`⬆ OBJECTIVE — ${ch.name}`);
  const comp = compass(run);
  line(`Reach the EXIT GATE ${comp.dir} · ${comp.tiles} tiles by ink route`);
  line(`🗝 Keys ${run.keysGot.length}/${c.keys.length} held ${run.keysHeld} · doors open ${run.doorsOpen.size}/${c.doors.length}`);
  line(`★ Relics ${c.relics.filter(r => r.taken).length}/3 this chamber · ${run.relicsTotal} total`);
  line(`🗺 Map inked ${mappedPct(run)}% · par ${ch.par} steps · now ${run.steps} · grade pace ${gradeFor(run)}`);
  y += 4;
  head("🌊 TIDE — the flood eats low ground first");
  bar(ctx, X + 14, y - 12, W - 28, 16, tideLevel(run), "#1d8fd1", "#123a52");
  line(`Flood ${Math.round(tideLevel(run) * 100)}% · drowns in ${Math.max(0, Math.ceil(ch.tideSec - run.time))}s · air ${Math.ceil(run.air)}%`, "#9fd8ff");
  line(`Tide gates ≋ ${gateOpen(run) ? "OPEN (ebb)" : "SHUT (flow)"} · cycle 8s/6s`, gateOpen(run) ? "#7dff9a" : "#ffb27d");
  bar(ctx, X + 14, y - 10, W - 28, 9, run.stamina / 100, "#ffd76a", "#3a3416");
  y += 4;
  line(`Stamina ${Math.round(run.stamina)}% · lantern ${run.lantern ? "ON (wide ink)" : "off"}`, "#ffe9a8", 12);
  y += 4;
  head("👁 WARDENS — they read your route");
  run.wardens.forEach((w, i) => {
    const d = Math.abs(w.x - run.p.x) + Math.abs(w.y - run.p.y);
    line(`Warden ${i + 1} ${w.mood} · ${d} tiles · intent ➜ (${w.intent[0]},${w.intent[1]})`, "#ffb3b3", 12);
    line(`   ${w.read}`, "#ff8a8a", 11);
  });
  y += 2;
  head("🧰 TOOLS");
  TOOLS.forEach(t => line(`[${t.key}] ${t.name} — ${t.hint}`, "#d8ecff", 12));
  line(`Chalk: ${run.chalk ? `marked (${run.chalk[0]},${run.chalk[1]}) — Q ropes back` : "SPACE to mark a retreat"}`, "#ff8fb3", 12);
  y += 2;
  head("🏁 CAMPAIGN — 9 chambers");
  CHAMBERS.forEach((cc, i) => {
    const g = run.grades[i];
    const mark = g ? `✓ ${g}` : i === run.chamberIdx ? "▶ now" : "·";
    line(`${mark} ${cc.name} · ${cc.w}×${cc.h} · tide ${cc.tideSec}s`, i === run.chamberIdx ? "#7dff9a" : "#a9c6da", 11);
  });
  y += 2;
  head("📜 TIDE LOG");
  run.feed.slice(0, 3).forEach(f => line("• " + f, "#cfe9ff", 11));

  // Bottom controls bar
  ctx.fillStyle = "#0a2438"; ctx.fillRect(0, 676, 1280, 44);
  ctx.fillStyle = "#e6f2fb"; ctx.font = "bold 13.5px Verdana"; ctx.textAlign = "center";
  ctx.fillText("WASD / ←↑↓→ move   ·   SHIFT sprint   ·   SPACE chalk   ·   Q rope back   ·   E lantern   ·   CLICK tile to pathfind   ·   R restart chamber   ·   wrong turns cost: snares, currents, flood, wardens", 640, 703);
  if (run.msgT > 0) label(ctx, run.msg, 436, 640, "#ffd76a", 17);
  if (run.state === "won") overlay(ctx, "🏆 THE MAP IS COMPLETE", `Score ${run.score} · steps ${run.totalSteps} · grades ${run.grades.join(" ")} — press ENTER to run again`);
  if (run.state === "dead") overlay(ctx, "🌊 DROWNED", `Score ${run.score} · chamber ${run.chamberIdx + 1}/9 — press ENTER to try again`);
}

function bar(ctx, x, y, w, h, frac, fg, bg) {
  ctx.fillStyle = bg; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fg; ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), h);
  ctx.strokeStyle = "rgba(255,255,255,.35)"; ctx.lineWidth = 1; ctx.strokeRect(x, y, w, h);
}
function overlay(ctx, title, sub) {
  ctx.fillStyle = "rgba(4,18,28,.82)"; ctx.fillRect(190, 270, 900, 170);
  ctx.strokeStyle = "#ffd76a"; ctx.lineWidth = 3; ctx.strokeRect(190, 270, 900, 170);
  label(ctx, title, 640, 345, "#ffd76a", 40);
  label(ctx, sub, 640, 395, "#e6f2fb", 17);
}
