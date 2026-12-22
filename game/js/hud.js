// hud.js — race HUD, title menu, countdown and podium screens.
// Big lap / position numerals stay readable at thumbnail size.

import { TRACKS } from "./track.js";
import { ITEMS, drawItemIcon } from "./items.js";
import { roundRect, drawKart } from "./render.js";

const FONT = "Trebuchet MS, Segoe UI, sans-serif";

function pill(ctx, x, y, w, h, fill) {
  ctx.fillStyle = fill;
  roundRect(ctx, x, y, w, h, h / 2); ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,.55)"; ctx.lineWidth = 2; ctx.stroke();
}

export function formatTime(sec) {
  if (!isFinite(sec) || sec < 0) return "--:--.-";
  const m = Math.floor(sec / 60), s = sec - m * 60;
  return m + ":" + s.toFixed(1).padStart(4, "0");
}

export function drawHud(ctx, game, width, height) {
  ctx.save();
  // Lap counter, top left.
  pill(ctx, 22, 20, 218, 74, "rgba(16,10,40,.78)");
  ctx.fillStyle = "#ffd166";
  ctx.font = `900 25px ${FONT}`; ctx.textAlign = "left"; ctx.textBaseline = "middle";
  ctx.fillText("LAP", 42, 44);
  ctx.fillStyle = "#ffffff";
  ctx.font = `900 46px ${FONT}`;
  ctx.fillText(Math.min(game.lap, game.totalLaps) + "/" + game.totalLaps, 116, 58);
  ctx.fillStyle = "rgba(255,255,255,.85)";
  ctx.font = `700 17px ${FONT}`;
  ctx.fillText(formatTime(game.raceTime), 42, 80);
  // Position, top right.
  pill(ctx, width - 240, 20, 218, 74, "rgba(16,10,40,.78)");
  ctx.fillStyle = "#7df9ff";
  ctx.font = `900 25px ${FONT}`; ctx.textAlign = "left";
  ctx.fillText("POS", width - 220, 44);
  ctx.fillStyle = game.posRank === 1 ? "#ffd166" : "#ffffff";
  ctx.font = `900 46px ${FONT}`;
  ctx.fillText((game.posRank || 8) + "/8", width - 150, 58);
  ctx.fillStyle = "rgba(255,255,255,.85)";
  ctx.font = `700 17px ${FONT}`;
  ctx.fillText(game.track.def.name, width - 220, 80);
  // Best lap, under lap pill.
  if (game.bestLap) {
    pill(ctx, 22, 104, 218, 36, "rgba(16,10,40,.6)");
    ctx.fillStyle = "#ffffff"; ctx.font = `800 18px ${FONT}`;
    ctx.fillText("BEST " + formatTime(game.bestLap), 42, 123);
  }

  drawMinimap(ctx, game, width);
  drawItemSlot(ctx, game, height);
  drawSpeedometer(ctx, game, width, height);

  // Drift charge bar above the player kart.
  if (game.drifting || game.driftCharge > 0.02) {
    const w = 300, x = width / 2 - w / 2, y = height - 312;
    ctx.fillStyle = "rgba(16,10,40,.72)";
    roundRect(ctx, x - 8, y - 26, w + 16, 52, 14); ctx.fill();
    ctx.fillStyle = "#ffffff"; ctx.font = `900 17px ${FONT}`; ctx.textAlign = "center";
    ctx.fillText(game.driftCharge >= 1 ? "DRIFT BOOST READY — RELEASE!" : "DRIFT CHARGE", width / 2, y - 9);
    ctx.fillStyle = "rgba(255,255,255,.25)";
    roundRect(ctx, x, y + 2, w, 14, 7); ctx.fill();
    const grad = ctx.createLinearGradient(x, 0, x + w, 0);
    grad.addColorStop(0, "#54c8ff"); grad.addColorStop(0.6, "#ffd166"); grad.addColorStop(1, "#ff4757");
    ctx.fillStyle = grad;
    roundRect(ctx, x, y + 2, w * Math.min(1, game.driftCharge), 14, 7); ctx.fill();
  }

  // Centre message (FINAL LAP, SHORTCUT, item names...).
  if (game.message && game.messageTimer > 0) {
    const pop = 1 + Math.max(0, game.messageTimer - 1.7) * 0.5;
    ctx.save();
    ctx.translate(width / 2, 150); ctx.scale(pop, pop);
    ctx.font = `900 54px ${FONT}`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.lineWidth = 10; ctx.strokeStyle = "rgba(16,10,40,.85)";
    ctx.strokeText(game.message, 0, 0);
    ctx.fillStyle = game.messageColor || "#ffd166";
    ctx.fillText(game.message, 0, 0);
    ctx.restore();
  }
  if (game.slipstream && game.state === "race") {
    ctx.fillStyle = "rgba(255,255,255,.92)";
    ctx.font = `900 21px ${FONT}`; ctx.textAlign = "center";
    ctx.fillText("SLIPSTREAM!", width / 2, height - 278);
  }
  ctx.fillStyle = "rgba(255,255,255,.55)";
  ctx.font = `700 14px ${FONT}`; ctx.textAlign = "right";
  ctx.fillText(Math.round(game.fps) + " FPS", width - 24, height - 14);
  ctx.restore();
}

function drawMinimap(ctx, game, width) {
  const w = 168, h = 168, x = width - w - 26, y = 112;
  ctx.save();
  ctx.fillStyle = "rgba(16,10,40,.66)";
  roundRect(ctx, x, y, w, h, 18); ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,.5)"; ctx.lineWidth = 2; ctx.stroke();
  const pts = game.track.minimap;
  ctx.strokeStyle = "rgba(255,255,255,.9)"; ctx.lineWidth = 5; ctx.lineJoin = "round";
  ctx.beginPath();
  pts.forEach((p, i) => {
    const px = x + 16 + p.x * (w - 32), py = y + 16 + p.y * (h - 32);
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  });
  ctx.closePath(); ctx.stroke();
  // Shortcut marker.
  const cut = pts[game.track.cutStart % pts.length];
  ctx.fillStyle = "#ffd166";
  ctx.beginPath(); ctx.arc(x + 16 + cut.x * (w - 32), y + 16 + cut.y * (h - 32), 6, 0, 7); ctx.fill();
  for (const kart of game.racers) {
    const z = ((kart.progress % game.track.length) + game.track.length) % game.track.length;
    const idx = Math.floor(z / game.track.length * pts.length) % pts.length;
    const p = pts[idx];
    ctx.fillStyle = kart.body;
    ctx.strokeStyle = kart.isPlayer ? "#ffffff" : "rgba(16,10,40,.8)";
    ctx.lineWidth = kart.isPlayer ? 3 : 1.5;
    ctx.beginPath();
    ctx.arc(x + 16 + p.x * (w - 32), y + 16 + p.y * (h - 32), kart.isPlayer ? 7 : 5, 0, 7);
    ctx.fill(); ctx.stroke();
  }
  ctx.fillStyle = "#ffffff"; ctx.font = `800 13px ${FONT}`; ctx.textAlign = "left";
  ctx.fillText("TRACK", x + 14, y + 20);
  ctx.restore();
}

function drawItemSlot(ctx, game, height) {
  const x = 26, y = height - 158, s = 118;
  ctx.save();
  ctx.fillStyle = "rgba(16,10,40,.78)";
  roundRect(ctx, x, y, s, s, 20); ctx.fill();
  ctx.strokeStyle = game.item ? ITEMS[game.item].color : "rgba(255,255,255,.45)";
  ctx.lineWidth = 4; ctx.stroke();
  if (game.item) {
    drawItemIcon(ctx, game.item, x + s / 2, y + s / 2 - 8, 76);
    ctx.fillStyle = "#ffffff"; ctx.font = `900 15px ${FONT}`; ctx.textAlign = "center";
    ctx.fillText(ITEMS[game.item].label, x + s / 2, y + s - 16);
  } else if (game.roulette > 0) {
    const keys = Object.keys(ITEMS);
    const shown = keys[Math.floor(game.time * 14) % keys.length];
    drawItemIcon(ctx, shown, x + s / 2, y + s / 2 - 8, 76);
    ctx.fillStyle = "#ffd166"; ctx.font = `900 15px ${FONT}`; ctx.textAlign = "center";
    ctx.fillText("ROLLING…", x + s / 2, y + s - 16);
  } else {
    ctx.fillStyle = "rgba(255,255,255,.4)";
    ctx.font = `900 52px ${FONT}`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText("?", x + s / 2, y + s / 2 - 10);
    ctx.fillStyle = "rgba(255,255,255,.75)"; ctx.font = `800 14px ${FONT}`;
    ctx.fillText("ITEM BOX", x + s / 2, y + s - 16);
  }
  ctx.restore();
}

function drawSpeedometer(ctx, game, width, height) {
  const cx = width - 118, cy = height - 104, r = 82;
  ctx.save();
  ctx.fillStyle = "rgba(16,10,40,.78)";
  ctx.beginPath(); ctx.arc(cx, cy, r + 12, 0, 7); ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,.45)"; ctx.lineWidth = 2; ctx.stroke();
  const start = Math.PI * 0.78, sweep = Math.PI * 1.44;
  ctx.lineCap = "round";
  ctx.strokeStyle = "rgba(255,255,255,.22)"; ctx.lineWidth = 13;
  ctx.beginPath(); ctx.arc(cx, cy, r - 12, start, start + sweep); ctx.stroke();
  const ratio = Math.min(1.18, game.speedRatio);
  const grad = ctx.createLinearGradient(cx - r, cy, cx + r, cy);
  grad.addColorStop(0, "#2ed573"); grad.addColorStop(0.6, "#ffd166"); grad.addColorStop(1, "#ff4757");
  ctx.strokeStyle = grad;
  ctx.beginPath(); ctx.arc(cx, cy, r - 12, start, start + sweep * Math.min(1, ratio)); ctx.stroke();
  const kmh = Math.round(game.speedRatio * 148);
  ctx.fillStyle = "#ffffff"; ctx.textAlign = "center";
  ctx.font = `900 44px ${FONT}`;
  ctx.fillText(String(kmh), cx, cy + 12);
  ctx.fillStyle = "#ffd166"; ctx.font = `800 16px ${FONT}`;
  ctx.fillText("km/h", cx, cy + 38);
  if (game.boost > 0) {
    ctx.fillStyle = "#ff9f43"; ctx.font = `900 19px ${FONT}`;
    ctx.fillText("TURBO!", cx, cy - 42);
  }
  ctx.restore();
}

export function drawMenu(ctx, game, width, height) {
  ctx.save();
  ctx.fillStyle = "rgba(10,6,32,.38)";
  ctx.fillRect(0, 0, width, height);
  ctx.textAlign = "center";
  ctx.font = `900 92px ${FONT}`;
  ctx.lineWidth = 14; ctx.strokeStyle = "rgba(16,10,40,.9)";
  ctx.strokeText("EMBER COAST KARTS", width / 2, 128);
  const grad = ctx.createLinearGradient(width / 2 - 420, 0, width / 2 + 420, 0);
  grad.addColorStop(0, "#ffd166"); grad.addColorStop(0.5, "#ff7e47"); grad.addColorStop(1, "#ff4757");
  ctx.fillStyle = grad;
  ctx.fillText("EMBER COAST KARTS", width / 2, 128);
  ctx.fillStyle = "#ffffff"; ctx.font = `800 27px ${FONT}`;
  ctx.fillText("8 karts · 3 laps · drift-charge boost · comeback items · golden shortcut", width / 2, 176);
  // Track cards.
  TRACKS.forEach((track, i) => {
    const w = 348, h = 172, x = width / 2 - w * 1.56 + i * (w + 28), y = 228;
    const selected = game.trackIndex === i;
    ctx.fillStyle = selected ? "rgba(255,209,102,.95)" : "rgba(16,10,40,.82)";
    roundRect(ctx, x, y, w, h, 22); ctx.fill();
    ctx.strokeStyle = selected ? "#ffffff" : "rgba(255,255,255,.5)";
    ctx.lineWidth = selected ? 5 : 2; ctx.stroke();
    const sky = ctx.createLinearGradient(0, y + 14, 0, y + 92);
    sky.addColorStop(0, track.sky[1]); sky.addColorStop(1, track.sky[3]);
    ctx.fillStyle = sky;
    roundRect(ctx, x + 16, y + 14, w - 32, 76, 14); ctx.fill();
    ctx.fillStyle = track.sun;
    ctx.beginPath(); ctx.arc(x + w - 66, y + 48, 22, 0, 7); ctx.fill();
    ctx.fillStyle = track.roadA;
    ctx.beginPath();
    ctx.moveTo(x + w / 2 - 16, y + 52); ctx.lineTo(x + w / 2 + 16, y + 52);
    ctx.lineTo(x + w / 2 + 74, y + 90); ctx.lineTo(x + w / 2 - 74, y + 90);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = selected ? "#3a2200" : "#ffffff";
    ctx.font = `900 31px ${FONT}`;
    ctx.fillText((i + 1) + "  " + track.name, x + w / 2, y + 126);
    ctx.font = `700 18px ${FONT}`;
    ctx.fillStyle = selected ? "#6b4a00" : "rgba(255,255,255,.82)";
    ctx.fillText(track.sub, x + w / 2, y + 154);
  });
  const pulse = 1 + Math.sin(game.time * 4) * 0.03;
  ctx.save();
  ctx.translate(width / 2, 486); ctx.scale(pulse, pulse);
  ctx.fillStyle = "#2ed573";
  roundRect(ctx, -230, -36, 460, 72, 36); ctx.fill();
  ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 4; ctx.stroke();
  ctx.fillStyle = "#ffffff"; ctx.font = `900 36px ${FONT}`; ctx.textBaseline = "middle";
  ctx.fillText("PRESS ENTER — RACE!", 0, 2);
  ctx.restore();
  ctx.fillStyle = "rgba(255,255,255,.94)"; ctx.font = `700 21px ${FONT}`;
  ctx.fillText("↑ accelerate · ↓ brake · ← → steer · SHIFT drift (release = boost) · SPACE item · mouse steers too", width / 2, 566);
  ctx.fillText("Grab ? boxes for chili turbo, bubble shield, ink slick and star magnet. Cut the golden shortcut!", width / 2, 600);
  ctx.restore();
}

export function drawCountdown(ctx, game, width, height) {
  const n = Math.ceil(game.countdown);
  ctx.save();
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  // Start lights.
  const lx = width / 2, ly = 118;
  ctx.fillStyle = "rgba(16,10,40,.85)";
  roundRect(ctx, lx - 118, ly - 42, 236, 84, 22); ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,.6)"; ctx.lineWidth = 3; ctx.stroke();
  for (let i = 0; i < 3; i++) {
    const lit = game.countdown <= 0 ? true : (3 - n) >= i;
    ctx.fillStyle = game.countdown <= 0 ? "#2ed573" : lit ? "#ff4757" : "rgba(255,255,255,.22)";
    ctx.beginPath(); ctx.arc(lx - 68 + i * 68, ly, 27, 0, 7); ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,.7)"; ctx.lineWidth = 3; ctx.stroke();
  }
  const label = game.countdown > 0 ? String(Math.max(1, n)) : "GO!";
  const frac = game.countdown > 0 ? 1 - (game.countdown % 1) : 1;
  ctx.save();
  ctx.translate(width / 2, 258);
  ctx.scale(1.25 - frac * 0.25, 1.25 - frac * 0.25);
  ctx.font = `900 128px ${FONT}`;
  ctx.lineWidth = 16; ctx.strokeStyle = "rgba(16,10,40,.9)";
  ctx.strokeText(label, 0, 0);
  ctx.fillStyle = game.countdown > 0 ? "#ffd166" : "#2ed573";
  ctx.fillText(label, 0, 0);
  ctx.restore();
  ctx.fillStyle = "rgba(16,10,40,.78)";
  roundRect(ctx, width / 2 - 390, height - 64, 780, 44, 22); ctx.fill();
  ctx.fillStyle = "#ffffff"; ctx.font = `800 22px ${FONT}`;
  ctx.fillText(game.track.def.name + " — 3 laps, 8 karts. You start 8th: chase them down!", width / 2, height - 41);
  ctx.restore();
}

export function drawFinish(ctx, game, width, height) {
  ctx.save();
  ctx.fillStyle = "rgba(10,6,32,.55)";
  ctx.fillRect(0, 0, width, height);
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  const won = game.finalPosition === 1;
  ctx.font = `900 84px ${FONT}`;
  ctx.lineWidth = 14; ctx.strokeStyle = "rgba(16,10,40,.92)";
  const title = won ? "🏆 YOU WIN!" : "FINISH — P" + game.finalPosition;
  ctx.strokeText(title, width / 2, 104);
  ctx.fillStyle = won ? "#ffd166" : "#ffffff";
  ctx.fillText(title, width / 2, 104);
  ctx.font = `800 26px ${FONT}`; ctx.fillStyle = "#ffffff";
  ctx.fillText(game.track.def.name + " · your time " + formatTime(game.raceTime) +
    (game.bestLap ? " · best lap " + formatTime(game.bestLap) : ""), width / 2, 158);
  // Podium: top three karts on steps.
  const order = game.results.slice(0, 3);
  const spots = [
    { x: width / 2, stepH: 128, kartW: 250 },
    { x: width / 2 - 300, stepH: 88, kartW: 205 },
    { x: width / 2 + 300, stepH: 58, kartW: 205 },
  ];
  const podiumOrder = [order[1], order[0], order[2]];
  const podiumSpots = [spots[1], spots[0], spots[2]];
  podiumOrder.forEach((kart, i) => {
    if (!kart) return;
    const spot = podiumSpots[i];
    const baseY = 560;
    ctx.fillStyle = i === 1 ? "#ffd166" : i === 0 ? "#dfe6ee" : "#e8a06a";
    roundRect(ctx, spot.x - 128, baseY - spot.stepH, 256, spot.stepH, 10); ctx.fill();
    ctx.strokeStyle = "rgba(16,10,40,.5)"; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = "#2a1a00"; ctx.font = `900 54px ${FONT}`;
    ctx.fillText(String(i === 1 ? 1 : i === 0 ? 2 : 3), spot.x, baseY - spot.stepH / 2);
    drawKart(ctx, spot.x, baseY - spot.stepH - 6, spot.kartW, kart, { name: true });
  });
  // Full results strip.
  ctx.font = `800 21px ${FONT}`;
  const line = game.results.map((k, i) => (i + 1) + ". " + k.name).join("   ");
  ctx.fillStyle = "rgba(16,10,40,.82)";
  const tw = ctx.measureText(line).width + 44;
  roundRect(ctx, width / 2 - tw / 2, 584, tw, 44, 22); ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.fillText(line, width / 2, 607);
  ctx.font = `800 24px ${FONT}`; ctx.fillStyle = "#7df9ff";
  ctx.fillText("ENTER race again · 1-3 change track", width / 2, 664);
  ctx.restore();
}
