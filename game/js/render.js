// render.js — pseudo-3D road renderer: sky, segmented track, roadside
// dressing, item boxes, rival karts and the player's kart, all canvas-drawn.

import { SEGMENT_LENGTH, ROAD_WIDTH } from "./track.js";

export const CAMERA_HEIGHT = 1150;
export const CAMERA_DEPTH = 0.84;
export const DRAW_DISTANCE = 84;
export const PLAYER_Z = CAMERA_HEIGHT * CAMERA_DEPTH;

function polygon(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
  ctx.closePath(); ctx.fill();
}

function project(p, cameraX, cameraY, cameraZ, width, height) {
  p.camera.x = (p.world.x || 0) - cameraX;
  p.camera.y = (p.world.y || 0) - cameraY;
  p.camera.z = (p.world.z || 0) - cameraZ;
  p.screen.scale = CAMERA_DEPTH / Math.max(1, p.camera.z);
  p.screen.x = Math.round(width / 2 + p.screen.scale * p.camera.x * width / 2);
  p.screen.y = Math.round(height / 2 - p.screen.scale * p.camera.y * height / 2);
  p.screen.w = Math.round(p.screen.scale * ROAD_WIDTH * width / 2);
}

export function ensureProjection(track) {
  for (const seg of track.segments) {
    if (seg.p1) continue;
    seg.p1 = { world: { x: 0, y: seg.y1, z: seg.index * SEGMENT_LENGTH }, camera: {}, screen: {} };
    seg.p2 = { world: { x: 0, y: seg.y2, z: (seg.index + 1) * SEGMENT_LENGTH }, camera: {}, screen: {} };
    seg.screenInfo = null;
  }
}

function drawSky(ctx, game, width, height) {
  const def = game.track.def;
  const g = ctx.createLinearGradient(0, 0, 0, height * 0.62);
  g.addColorStop(0, def.sky[0]); g.addColorStop(0.45, def.sky[1]);
  g.addColorStop(0.78, def.sky[2]); g.addColorStop(1, def.sky[3]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, width, height);
  // Sun / moon with halo.
  const sunX = width * 0.72 - game.skyOffset * 0.25 % width;
  const sunY = height * def.sunY;
  const halo = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 190);
  halo.addColorStop(0, def.sun); halo.addColorStop(0.28, "rgba(255,240,200,.55)");
  halo.addColorStop(1, "rgba(255,240,200,0)");
  ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(sunX, sunY, 190, 0, 7); ctx.fill();
  ctx.fillStyle = def.sun; ctx.beginPath(); ctx.arc(sunX, sunY, 52, 0, 7); ctx.fill();
  // Clouds.
  ctx.fillStyle = "rgba(255,230,240,.5)";
  for (let i = 0; i < 9; i++) {
    const cx = ((i * 263 - game.skyOffset * (0.4 + i * 0.05)) % (width + 320) + width + 320) % (width + 320) - 160;
    const cy = 40 + (i % 4) * 40, s = 0.45 + (i % 3) * 0.22;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 74 * s, 20 * s, 0, 0, 7);
    ctx.ellipse(cx + 44 * s, cy + 6 * s, 54 * s, 16 * s, 0, 0, 7);
    ctx.ellipse(cx - 48 * s, cy + 8 * s, 48 * s, 14 * s, 0, 0, 7);
    ctx.fill();
  }
  // Two mountain / dune layers with parallax.
  for (const [color, base, amp, speed, seed] of [
    [def.far, 0.52, 120, 0.8, 37], [def.near, 0.58, 82, 1.5, 91],
  ]) {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.moveTo(0, height * base + amp);
    for (let x = 0; x <= width; x += 32) {
      const t = (x + game.skyOffset * speed) / 210 + seed;
      const y = height * base - Math.abs(Math.sin(t)) * amp - Math.sin(t * 2.7) * amp * 0.24;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(width, height * 0.66); ctx.lineTo(0, height * 0.66);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = def.groundA;
  ctx.fillRect(0, height * 0.58, width, height * 0.42);
}

function drawSegment(ctx, game, seg, width) {
  const def = game.track.def;
  const p1 = seg.p1.screen, p2 = seg.p2.screen;
  const r1 = p1.w / 7, r2 = p2.w / 7;
  const l1 = p1.w / 36, l2 = p2.w / 36;
  ctx.fillStyle = seg.alt ? def.groundA : def.groundB;
  ctx.fillRect(0, p2.y, width, p1.y - p2.y);
  // Shore / snow bank just outside the rumble strips.
  polygon(ctx, p1.x - p1.w - r1 * 2.2, p1.y, p1.x - p1.w - r1, p1.y,
    p2.x - p2.w - r2, p2.y, p2.x - p2.w - r2 * 2.2, p2.y, def.shore);
  polygon(ctx, p1.x + p1.w + r1, p1.y, p1.x + p1.w + r1 * 2.2, p1.y,
    p2.x + p2.w + r2 * 2.2, p2.y, p2.x + p2.w + r2, p2.y, def.shore);
  // Golden shortcut lane on the outside of the hairpin.
  if (seg.shortcut) {
    const gold = seg.alt ? "#ffd166" : "#f4b942";
    polygon(ctx, p1.x + p1.w + r1, p1.y, p1.x + p1.w * 1.78, p1.y,
      p2.x + p2.w * 1.78, p2.y, p2.x + p2.w + r2, p2.y, gold);
    if (seg.index % 3 === 0) {
      polygon(ctx, p1.x + p1.w * 1.34, p1.y, p1.x + p1.w * 1.46, p1.y,
        p2.x + p2.w * 1.46, p2.y, p2.x + p2.w * 1.34, p2.y, "#fff7e6");
    }
  }
  polygon(ctx, p1.x - p1.w - r1, p1.y, p1.x - p1.w, p1.y,
    p2.x - p2.w, p2.y, p2.x - p2.w - r2, p2.y, seg.alt ? def.rumbleA : def.rumbleB);
  polygon(ctx, p1.x + p1.w + r1, p1.y, p1.x + p1.w, p1.y,
    p2.x + p2.w, p2.y, p2.x + p2.w + r2, p2.y, seg.alt ? def.rumbleA : def.rumbleB);
  polygon(ctx, p1.x - p1.w, p1.y, p1.x + p1.w, p1.y,
    p2.x + p2.w, p2.y, p2.x - p2.w, p2.y, seg.alt ? def.roadA : def.roadB);
  if (seg.start) {
    // Chequered start / finish band.
    const rows = 2, cols = 10;
    for (let r = 0; r < rows; r++) {
      const ya = p1.y + (p2.y - p1.y) * (r / rows);
      const yb = p1.y + (p2.y - p1.y) * ((r + 1) / rows);
      const wa = p1.w + (p2.w - p1.w) * (r / rows);
      const wb = p1.w + (p2.w - p1.w) * ((r + 1) / rows);
      const xa = p1.x + (p2.x - p1.x) * (r / rows);
      const xb = p1.x + (p2.x - p1.x) * ((r + 1) / rows);
      for (let c = 0; c < cols; c++) {
        const t0 = -1 + (c / cols) * 2, t1 = -1 + ((c + 1) / cols) * 2;
        polygon(ctx, xa + wa * t0, ya, xa + wa * t1, ya, xb + wb * t1, yb, xb + wb * t0, yb,
          (r + c) % 2 ? "#14141f" : "#ffffff");
      }
    }
  } else if (seg.alt) {
    for (const laneX of [-0.34, 0.34]) {
      polygon(ctx, p1.x + p1.w * laneX - l1, p1.y, p1.x + p1.w * laneX + l1, p1.y,
        p2.x + p2.w * laneX + l2, p2.y, p2.x + p2.w * laneX - l2, p2.y, def.lane);
    }
  }
  if (seg.fog > 0.02) {
    ctx.fillStyle = def.fog + Math.min(0.82, seg.fog).toFixed(3) + ")";
    ctx.fillRect(0, p2.y, width, p1.y - p2.y);
  }
}

export function drawKart(ctx, x, y, w, racer, opts = {}) {
  const h = w * 0.72;
  ctx.save();
  ctx.translate(x, y);
  if (opts.spinAngle) ctx.rotate(opts.spinAngle);
  ctx.rotate((opts.lean || 0) * 0.06);
  // Shadow.
  ctx.fillStyle = "rgba(10,6,30,.38)";
  ctx.beginPath(); ctx.ellipse(0, -h * 0.02, w * 0.54, h * 0.13, 0, 0, 7); ctx.fill();
  // Boost flames.
  if (opts.boost) {
    for (const fx of [-0.24, 0.24]) {
      const fl = h * (0.5 + Math.random() * 0.35);
      const grad = ctx.createLinearGradient(0, -h * 0.18, 0, -h * 0.18 + fl);
      grad.addColorStop(0, "#fff3b0"); grad.addColorStop(0.4, "#ff9f43"); grad.addColorStop(1, "rgba(255,71,87,0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(w * fx - w * 0.09, -h * 0.2);
      ctx.lineTo(w * fx + w * 0.09, -h * 0.2);
      ctx.lineTo(w * fx, -h * 0.2 + fl);
      ctx.closePath(); ctx.fill();
    }
  }
  // Rear wheels.
  for (const side of [-1, 1]) {
    ctx.fillStyle = "#17171f";
    roundRect(ctx, side * w * 0.5 - w * 0.11, -h * 0.34, w * 0.22, h * 0.36, w * 0.07); ctx.fill();
    ctx.fillStyle = "#3d3d55";
    ctx.beginPath(); ctx.ellipse(side * w * 0.5, -h * 0.16, w * 0.055, h * 0.1, 0, 0, 7); ctx.fill();
    ctx.fillStyle = racer.trim;
    ctx.beginPath(); ctx.ellipse(side * w * 0.5, -h * 0.16, w * 0.028, h * 0.05, 0, 0, 7); ctx.fill();
  }
  // Body shell.
  const bodyGrad = ctx.createLinearGradient(0, -h * 0.75, 0, -h * 0.05);
  bodyGrad.addColorStop(0, racer.trim); bodyGrad.addColorStop(0.25, racer.body); bodyGrad.addColorStop(1, racer.body);
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(-w * 0.46, -h * 0.08);
  ctx.quadraticCurveTo(-w * 0.5, -h * 0.52, -w * 0.3, -h * 0.6);
  ctx.lineTo(w * 0.3, -h * 0.6);
  ctx.quadraticCurveTo(w * 0.5, -h * 0.52, w * 0.46, -h * 0.08);
  ctx.quadraticCurveTo(0, h * 0.04, -w * 0.46, -h * 0.08);
  ctx.fill();
  ctx.strokeStyle = "rgba(10,6,30,.45)"; ctx.lineWidth = Math.max(1.5, w * 0.012); ctx.stroke();
  // Spoiler.
  ctx.fillStyle = racer.body;
  roundRect(ctx, -w * 0.42, -h * 0.8, w * 0.84, h * 0.1, w * 0.04); ctx.fill(); ctx.stroke();
  ctx.fillStyle = racer.trim;
  roundRect(ctx, -w * 0.42, -h * 0.8, w * 0.84, h * 0.04, w * 0.02); ctx.fill();
  for (const side of [-1, 1]) {
    ctx.fillStyle = "#2f3542";
    ctx.fillRect(side * w * 0.3 - w * 0.025, -h * 0.74, w * 0.05, h * 0.18);
  }
  // Driver torso, arms, helmet.
  ctx.fillStyle = racer.trim;
  ctx.beginPath(); ctx.ellipse(0, -h * 0.6, w * 0.16, h * 0.17, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = racer.trim; ctx.lineWidth = w * 0.06; ctx.lineCap = "round";
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * w * 0.13, -h * 0.62);
    ctx.quadraticCurveTo(side * w * 0.3, -h * 0.56, side * w * 0.27, -h * 0.45);
    ctx.stroke();
  }
  const helm = ctx.createRadialGradient(-w * 0.045, -h * 0.94, w * 0.02, 0, -h * 0.86, w * 0.18);
  helm.addColorStop(0, "#ffffff"); helm.addColorStop(0.35, racer.helmet); helm.addColorStop(1, racer.body);
  ctx.fillStyle = helm;
  ctx.beginPath(); ctx.arc(0, -h * 0.86, w * 0.145, 0, 7); ctx.fill();
  ctx.strokeStyle = "rgba(10,6,30,.4)"; ctx.lineWidth = Math.max(1.5, w * 0.01); ctx.stroke();
  ctx.fillStyle = racer.body;
  ctx.beginPath(); ctx.ellipse(0, -h * 0.9, w * 0.145, h * 0.05, 0, Math.PI, 0); ctx.fill();
  ctx.fillStyle = racer.trim;
  ctx.beginPath(); ctx.ellipse(0, -h * 0.985, w * 0.05, h * 0.035, 0, 0, 7); ctx.fill();
  // Number plate + exhausts.
  ctx.fillStyle = "#fff7e6";
  roundRect(ctx, -w * 0.13, -h * 0.42, w * 0.26, h * 0.24, w * 0.03); ctx.fill();
  ctx.fillStyle = "#1c1c2e";
  ctx.font = `900 ${Math.max(9, w * 0.17)}px Trebuchet MS, sans-serif`;
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(String((racer.id ?? 0) + 1), 0, -h * 0.29);
  for (const side of [-1, 1]) {
    ctx.fillStyle = "#57606f";
    ctx.beginPath(); ctx.ellipse(side * w * 0.24, -h * 0.14, w * 0.055, h * 0.05, 0, 0, 7); ctx.fill();
    ctx.fillStyle = "#17171f";
    ctx.beginPath(); ctx.ellipse(side * w * 0.24, -h * 0.14, w * 0.032, h * 0.03, 0, 0, 7); ctx.fill();
  }
  if (opts.shield) {
    const g = ctx.createRadialGradient(-w * 0.2, -h * 0.8, w * 0.05, 0, -h * 0.5, w * 0.72);
    g.addColorStop(0, "rgba(255,255,255,.5)");
    g.addColorStop(0.6, "rgba(84,200,255,.18)");
    g.addColorStop(1, "rgba(84,200,255,.45)");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(0, -h * 0.48, w * 0.66, h * 0.62, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = "rgba(160,230,255,.85)"; ctx.lineWidth = Math.max(2, w * 0.014); ctx.stroke();
  }
  ctx.restore();
  if (opts.name && w > 46) {
    ctx.save();
    ctx.font = `800 ${Math.max(11, Math.min(19, w * 0.13))}px Trebuchet MS, sans-serif`;
    const tw = ctx.measureText(racer.name).width + 16;
    ctx.fillStyle = "rgba(16,10,40,.72)";
    roundRect(ctx, x - tw / 2, y - h * 1.22, tw, 22, 11); ctx.fill();
    ctx.fillStyle = "#ffffff"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(racer.name, x, y - h * 1.22 + 12);
    ctx.restore();
  }
}

export function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function drawSprite(ctx, sprite, x, y, scale, game) {
  const s = scale * sprite.scale;
  if (s < 2) return;
  ctx.save(); ctx.translate(x, y);
  const type = sprite.type;
  if (type === "palm" || type === "pine" || type === "cactus") {
    ctx.fillStyle = "rgba(10,6,30,.3)";
    ctx.beginPath(); ctx.ellipse(0, 0, s * 0.55, s * 0.1, 0, 0, 7); ctx.fill();
  }
  if (type === "palm") {
    ctx.strokeStyle = "#8a5a33"; ctx.lineWidth = s * 0.13; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(s * 0.18, -s * 1.1, s * 0.42, -s * 1.9); ctx.stroke();
    ctx.strokeStyle = "#12b76a"; ctx.lineWidth = s * 0.1;
    for (let i = 0; i < 7; i++) {
      const a = Math.PI * (0.08 + i * 0.14);
      ctx.beginPath();
      ctx.moveTo(s * 0.42, -s * 1.9);
      ctx.quadraticCurveTo(s * 0.42 + Math.cos(a) * s * 0.85, -s * 1.9 - Math.sin(a) * s * 0.55,
        s * 0.42 + Math.cos(a) * s * 1.35, -s * 1.9 - Math.sin(a) * s * 0.2 + s * 0.34);
      ctx.stroke();
    }
    ctx.fillStyle = "#ffb703";
    ctx.beginPath(); ctx.arc(s * 0.34, -s * 1.78, s * 0.13, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(s * 0.52, -s * 1.74, s * 0.11, 0, 7); ctx.fill();
  } else if (type === "pine") {
    ctx.fillStyle = "#6b4226"; ctx.fillRect(-s * 0.07, -s * 0.5, s * 0.14, s * 0.5);
    for (let i = 0; i < 3; i++) {
      const w = s * (1.15 - i * 0.28), top = -s * (1 + i * 0.62);
      ctx.fillStyle = i % 2 ? "#1e7a5a" : "#17614a";
      ctx.beginPath();
      ctx.moveTo(-w / 2, top + s * 0.72); ctx.lineTo(0, top); ctx.lineTo(w / 2, top + s * 0.72);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,.85)";
      ctx.beginPath();
      ctx.moveTo(-w * 0.2, top + s * 0.3); ctx.lineTo(0, top); ctx.lineTo(w * 0.2, top + s * 0.3);
      ctx.closePath(); ctx.fill();
    }
  } else if (type === "cactus") {
    ctx.fillStyle = "#12b76a"; ctx.strokeStyle = "#0b7a45"; ctx.lineWidth = s * 0.03;
    roundRect(ctx, -s * 0.16, -s * 1.7, s * 0.32, s * 1.7, s * 0.16); ctx.fill(); ctx.stroke();
    roundRect(ctx, -s * 0.62, -s * 1.25, s * 0.24, s * 0.62, s * 0.12); ctx.fill();
    roundRect(ctx, s * 0.38, -s * 1.45, s * 0.24, s * 0.72, s * 0.12); ctx.fill();
    ctx.fillStyle = "#ff2e88";
    ctx.beginPath(); ctx.arc(0, -s * 1.76, s * 0.13, 0, 7); ctx.fill();
  } else if (type === "crystal") {
    for (const [dx, hgt, col] of [[-0.3, 1.1, "#00e5ff"], [0, 1.7, "#b388ff"], [0.32, 0.9, "#ff2e88"]]) {
      ctx.fillStyle = col; ctx.globalAlpha = 0.88;
      ctx.beginPath();
      ctx.moveTo(s * dx - s * 0.18, 0); ctx.lineTo(s * dx, -s * hgt); ctx.lineTo(s * dx + s * 0.18, 0);
      ctx.closePath(); ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else if (type === "rock") {
    ctx.fillStyle = "#7d8597";
    ctx.beginPath();
    ctx.moveTo(-s * 0.65, 0); ctx.lineTo(-s * 0.4, -s * 0.62); ctx.lineTo(s * 0.1, -s * 0.85);
    ctx.lineTo(s * 0.62, -s * 0.4); ctx.lineTo(s * 0.7, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#a8b2c1";
    ctx.beginPath();
    ctx.moveTo(-s * 0.4, -s * 0.62); ctx.lineTo(s * 0.1, -s * 0.85); ctx.lineTo(s * 0.2, -s * 0.3);
    ctx.lineTo(-s * 0.15, -s * 0.22); ctx.closePath(); ctx.fill();
  } else if (type === "lamp") {
    ctx.fillStyle = "#2f3542"; ctx.fillRect(-s * 0.045, -s * 1.9, s * 0.09, s * 1.9);
    const glow = ctx.createRadialGradient(0, -s * 2, 2, 0, -s * 2, s * 0.55);
    glow.addColorStop(0, "rgba(255,243,176,.95)"); glow.addColorStop(1, "rgba(255,243,176,0)");
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, -s * 2, s * 0.55, 0, 7); ctx.fill();
    ctx.fillStyle = "#fff3b0"; ctx.beginPath(); ctx.arc(0, -s * 2, s * 0.14, 0, 7); ctx.fill();
  } else if (type === "sign" || type === "cutsign") {
    const gold = type === "cutsign";
    ctx.fillStyle = "#2f3542";
    ctx.fillRect(-s * 0.06, -s * 1.15, s * 0.12, s * 1.15);
    ctx.fillStyle = gold ? "#ffd166" : "#ff4757";
    roundRect(ctx, -s * 0.95, -s * 2.05, s * 1.9, s * 0.95, s * 0.12); ctx.fill();
    ctx.strokeStyle = "#ffffff"; ctx.lineWidth = s * 0.06; ctx.stroke();
    ctx.fillStyle = gold ? "#5c3a00" : "#ffffff";
    ctx.font = `900 ${s * (gold ? 0.34 : 0.44)}px Trebuchet MS, sans-serif`;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(sprite.word || "GO", 0, -s * 1.56);
    if (gold) {
      ctx.fillStyle = "#5c3a00";
      ctx.beginPath();
      ctx.moveTo(-s * 0.25, -s * 1.28); ctx.lineTo(s * 0.35, -s * 1.28); ctx.lineTo(s * 0.35, -s * 1.42);
      ctx.lineTo(s * 0.72, -s * 1.18); ctx.lineTo(s * 0.35, -s * 0.94); ctx.lineTo(s * 0.35, -s * 1.08);
      ctx.lineTo(-s * 0.25, -s * 1.08); ctx.closePath(); ctx.fill();
    }
  } else if (type === "lighthouse") {
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i % 2 ? "#ff4757" : "#fff7e6";
      const wBot = s * (0.62 - i * 0.06), wTop = s * (0.56 - i * 0.06);
      ctx.beginPath();
      ctx.moveTo(-wBot / 2, -s * i * 0.62); ctx.lineTo(wBot / 2, -s * i * 0.62);
      ctx.lineTo(wTop / 2, -s * (i + 1) * 0.62); ctx.lineTo(-wTop / 2, -s * (i + 1) * 0.62);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = "#2f3542"; ctx.fillRect(-s * 0.2, -s * 3.45, s * 0.4, s * 0.36);
    const beam = ctx.createLinearGradient(0, -s * 3.3, s * 4.4, -s * 2.7);
    beam.addColorStop(0, "rgba(255,243,176,.75)"); beam.addColorStop(1, "rgba(255,243,176,0)");
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(0, -s * 3.38); ctx.lineTo(s * 4.4, -s * 3.05); ctx.lineTo(s * 4.4, -s * 2.45);
    ctx.lineTo(0, -s * 3.18); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#fff3b0"; ctx.beginPath(); ctx.arc(0, -s * 3.28, s * 0.15, 0, 7); ctx.fill();
  } else if (type === "balloon") {
    const by = -s * 3.4;
    const cols = ["#ff4757", "#ffd166", "#2ed573", "#1e90ff"];
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = cols[i];
      ctx.beginPath();
      ctx.ellipse((i - 1.5) * s * 0.22, by, s * 0.24, s * 0.62, 0, 0, 7); ctx.fill();
    }
    ctx.strokeStyle = "rgba(30,20,50,.7)"; ctx.lineWidth = Math.max(1, s * 0.025);
    ctx.beginPath(); ctx.moveTo(-s * 0.3, by + s * 0.55); ctx.lineTo(-s * 0.16, by + s * 1.05); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(s * 0.3, by + s * 0.55); ctx.lineTo(s * 0.16, by + s * 1.05); ctx.stroke();
    ctx.fillStyle = "#8a5a33"; ctx.fillRect(-s * 0.2, by + s * 1.05, s * 0.4, s * 0.3);
  } else if (type === "arch") {
    // Handled with road width in drawScene (needs segment screen width).
  }
  ctx.restore();
}

function drawArch(ctx, seg, game) {
  const info = seg.screenInfo;
  if (!info) return;
  const w = info.w, x = info.x, y = info.y;
  const h = w * 0.95;
  ctx.save();
  for (const side of [-1, 1]) {
    ctx.fillStyle = "#2f3542";
    ctx.fillRect(x + side * w * 1.08 - w * 0.045, y - h, w * 0.09, h);
    ctx.fillStyle = side < 0 ? "#ff4757" : "#ffd166";
    ctx.beginPath(); ctx.arc(x + side * w * 1.08, y - h, w * 0.075, 0, 7); ctx.fill();
  }
  const grad = ctx.createLinearGradient(x - w, 0, x + w, 0);
  grad.addColorStop(0, "#ff4757"); grad.addColorStop(0.5, "#ff7e47"); grad.addColorStop(1, "#ffd166");
  ctx.fillStyle = grad;
  roundRect(ctx, x - w * 1.14, y - h - w * 0.3, w * 2.28, w * 0.34, w * 0.06); ctx.fill();
  ctx.strokeStyle = "#ffffff"; ctx.lineWidth = Math.max(2, w * 0.02); ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.font = `900 ${Math.max(10, w * 0.2)}px Trebuchet MS, sans-serif`;
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(game.track.def.name, x, y - h - w * 0.12);
  // Chequered bunting.
  for (let i = 0; i < 12; i++) {
    const bx = x - w * 1.05 + i * w * 0.19;
    ctx.fillStyle = i % 2 ? "#14141f" : "#ffffff";
    ctx.beginPath();
    ctx.moveTo(bx, y - h + w * 0.05); ctx.lineTo(bx + w * 0.17, y - h + w * 0.05);
    ctx.lineTo(bx + w * 0.085, y - h + w * 0.24); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

function drawItemBox(ctx, box, x, y, size, time) {
  if (box.taken > 0) return;
  const bob = Math.sin(time * 3 + box.spin) * size * 0.12;
  ctx.save(); ctx.translate(x, y - size * 0.55 + bob);
  const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, size * 0.95);
  glow.addColorStop(0, "rgba(125,249,255,.75)"); glow.addColorStop(1, "rgba(125,249,255,0)");
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, 0, size * 0.95, 0, 7); ctx.fill();
  ctx.rotate(Math.sin(box.spin) * 0.28);
  const grad = ctx.createLinearGradient(-size / 2, -size / 2, size / 2, size / 2);
  grad.addColorStop(0, "#7df9ff"); grad.addColorStop(0.5, "#54c8ff"); grad.addColorStop(1, "#ff2e88");
  ctx.fillStyle = grad;
  roundRect(ctx, -size / 2, -size / 2, size, size, size * 0.18); ctx.fill();
  ctx.strokeStyle = "#ffffff"; ctx.lineWidth = Math.max(2, size * 0.07); ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.font = `900 ${size * 0.72}px Trebuchet MS, sans-serif`;
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText("?", 0, size * 0.04);
  ctx.restore();
}

export function drawScene(ctx, game, width, height) {
  const track = game.track;
  ensureProjection(track);
  drawSky(ctx, game, width, height);
  const position = game.position;
  const baseIndex = Math.floor(position / SEGMENT_LENGTH) % track.total;
  const basePercent = (position % SEGMENT_LENGTH) / SEGMENT_LENGTH;
  const playerPos = position + PLAYER_Z;
  const playerIndex = Math.floor(playerPos / SEGMENT_LENGTH) % track.total;
  const playerPercent = (playerPos % SEGMENT_LENGTH) / SEGMENT_LENGTH;
  const playerSeg = track.segments[playerIndex];
  const playerY = playerSeg.y1 + (playerSeg.y2 - playerSeg.y1) * playerPercent;
  game.playerSegment = playerSeg;

  let maxy = height;
  let x = 0;
  let dx = -(track.segments[baseIndex].curve * basePercent);
  const visible = [];
  for (let n = 0; n < DRAW_DISTANCE; n++) {
    const seg = track.segments[(baseIndex + n) % track.total];
    const looped = seg.index < baseIndex;
    seg.fog = Math.pow(n / DRAW_DISTANCE, 2.1);
    seg.clip = maxy;
    const camZ = position - (looped ? track.length : 0);
    project(seg.p1, game.playerX * ROAD_WIDTH - x, CAMERA_HEIGHT + playerY, camZ, width, height);
    project(seg.p2, game.playerX * ROAD_WIDTH - x - dx, CAMERA_HEIGHT + playerY, camZ, width, height);
    x += dx; dx += seg.curve;
    seg.screenInfo = null;
    if (seg.p1.camera.z <= CAMERA_DEPTH || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxy) continue;
    drawSegment(ctx, game, seg, width);
    seg.screenInfo = {
      x: seg.p1.screen.x, y: seg.p1.screen.y, w: seg.p1.screen.w,
      scale: seg.p1.screen.scale, clip: seg.clip, n,
    };
    visible.push(seg);
    maxy = seg.p1.screen.y;
  }

  // Sprites, boxes, ink and rival karts, far to near.
  const aiBySegment = new Map();
  for (const kart of game.state === "menu" ? [] : game.racers) {
    if (kart.isPlayer) continue;
    const z = ((kart.progress % track.length) + track.length) % track.length;
    const idx = Math.floor(z / SEGMENT_LENGTH) % track.total;
    if (!aiBySegment.has(idx)) aiBySegment.set(idx, []);
    aiBySegment.get(idx).push({ kart, percent: (z % SEGMENT_LENGTH) / SEGMENT_LENGTH });
  }
  for (let n = visible.length - 1; n >= 0; n--) {
    const seg = visible[n];
    const info = seg.screenInfo;
    if (!info) continue;
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, width, info.clip); ctx.clip();
    for (const sprite of seg.sprites) {
      if (sprite.type === "arch") { drawArch(ctx, seg, game); continue; }
      if (sprite.type === "balloon" && info.w > 240) continue; // balloons stay distant
      const sx = info.x + info.w * sprite.offset;
      drawSprite(ctx, sprite, sx, info.y, info.w * 0.21, game);
    }
    if (seg.ink) {
      const ix = info.x + info.w * seg.ink.offset;
      ctx.fillStyle = "rgba(35,22,70,.88)";
      ctx.beginPath();
      ctx.ellipse(ix, info.y - info.w * 0.015, info.w * 0.3, Math.max(2, info.w * 0.045), 0, 0, 7);
      ctx.fill();
      ctx.fillStyle = "rgba(184,169,232,.8)";
      ctx.beginPath();
      ctx.ellipse(ix - info.w * 0.08, info.y - info.w * 0.03, info.w * 0.1, Math.max(1, info.w * 0.016), -0.3, 0, 7);
      ctx.fill();
    }
    for (const box of game.state === "menu" ? [] : seg.boxes) {
      const bx = info.x + info.w * box.offset;
      drawItemBox(ctx, box, bx, info.y, Math.min(118, Math.max(6, info.w * 0.2)), game.time);
    }
    const kartsHere = aiBySegment.get(seg.index) || [];
    for (const { kart, percent } of kartsHere) {
      const kx = info.x + info.w * kart.offset;
      const ky = info.y + Math.sin(kart.wobble) * info.w * 0.008;
      const kw = Math.min(300, Math.max(8, info.w * 0.36));
      drawKart(ctx, kx, ky, kw, kart, {
        lean: kart.lane - kart.offset, boost: kart.boost > 0,
        spinAngle: kart.spin > 0 ? kart.spin * 9 : 0, name: true,
      });
    }
    ctx.restore();
  }

  // Start gantry over the grid while it is in view.
  const startSeg = track.segments[2];
  if (startSeg.screenInfo && game.state !== "menu") {
    const info = startSeg.screenInfo;
    if (info.w > 60) {
      ctx.save();
      const w = Math.min(info.w, 400), gx = info.x, gy = info.y, gh = w * 0.92;
      for (const side of [-1, 1]) {
        ctx.fillStyle = "#23233a";
        ctx.fillRect(gx + side * w * 1.12 - w * 0.04, gy - gh, w * 0.08, gh);
      }
      ctx.fillStyle = "#14141f";
      roundRect(ctx, gx - w * 1.18, gy - gh - w * 0.34, w * 2.36, w * 0.38, w * 0.05); ctx.fill();
      for (let i = 0; i < 16; i++) {
        for (let r = 0; r < 2; r++) {
          ctx.fillStyle = (i + r) % 2 ? "#ffffff" : "#14141f";
          ctx.fillRect(gx - w * 1.14 + i * w * 0.1425, gy - gh - w * 0.3 + r * w * 0.15, w * 0.1425, w * 0.15);
        }
      }
      ctx.fillStyle = "#ffd166";
      ctx.font = `900 ${Math.max(11, w * 0.17)}px Trebuchet MS, sans-serif`;
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("★ FINISH ★", gx, gy - gh + w * 0.14);
      ctx.restore();
    }
  }

  // Particles (drift sparks, confetti, pickup stars).
  for (const p of game.particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 1.6));
    ctx.fillStyle = p.color;
    if (p.rect) {
      ctx.translate(p.x, p.y); ctx.rotate(p.rot || 0);
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
    } else {
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, 7); ctx.fill();
    }
    ctx.restore();
  }

  // Speed lines while boosting or slipstreaming.
  if (game.boost > 0 || game.slipstream) {
    ctx.save();
    ctx.strokeStyle = game.boost > 0 ? "rgba(255,209,102,.4)" : "rgba(255,255,255,.3)";
    ctx.lineWidth = 3; ctx.lineCap = "round";
    for (let i = 0; i < 12; i++) {
      const side = i % 2 ? 1 : -1;
      const y = 320 + ((i * 97 + game.time * 900) % (height - 400));
      const len = 70 + (i % 4) * 34;
      const x0 = side < 0 ? 30 + (i % 3) * 46 : width - 30 - (i % 3) * 46;
      ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x0 - side * len, y + 14); ctx.stroke();
    }
    ctx.restore();
  }

  // The player's kart, big in frame, leaning and bouncing with speed.
  if (game.state !== "menu" && game.state !== "finish") {
    const bounce = Math.sin(game.time * 22) * game.speedRatio * 3;
    const px = width / 2 + game.steerVisual * 26;
    const py = height - 38 + bounce;
    drawKart(ctx, px, py, 330, game.racers[0], {
      lean: game.steerVisual * 1.6 + (game.drifting ? game.driftDir * 1.4 : 0),
      boost: game.boost > 0, shield: game.shield > 0,
      spinAngle: game.spin > 0 ? game.spin * 10 : 0,
    });
    if (game.magnet > 0) {
      ctx.save();
      ctx.strokeStyle = "rgba(255,209,102,.85)"; ctx.lineWidth = 4;
      ctx.setLineDash([16, 12]); ctx.lineDashOffset = -game.time * 90;
      ctx.beginPath(); ctx.ellipse(px, py - 105, 235, 150, 0, 0, 7); ctx.stroke();
      ctx.restore();
    }
  }
}
