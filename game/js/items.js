// items.js — item boxes and the four comeback items.
// Boxes respawn; trailing racers draw stronger items, leaders get shields.

export const ITEMS = {
  turbo:  { label: "CHILI TURBO", color: "#ff4757", glyph: "🌶" },
  shield: { label: "BUBBLE SHIELD", color: "#54c8ff", glyph: "◯" },
  ink:    { label: "INK SLICK", color: "#3b2d5c", glyph: "●" },
  magnet: { label: "STAR MAGNET", color: "#ffd166", glyph: "★" },
};

export function rollItem(position) {
  const r = Math.random();
  if (position >= 6) return r < 0.45 ? "turbo" : r < 0.75 ? "magnet" : r < 0.9 ? "ink" : "shield";
  if (position >= 3) return r < 0.35 ? "turbo" : r < 0.6 ? "shield" : r < 0.85 ? "ink" : "magnet";
  return r < 0.5 ? "shield" : r < 0.8 ? "ink" : "turbo";
}

export function updateBoxes(track, dt) {
  for (const seg of track.segments) {
    for (const box of seg.boxes) {
      box.spin += dt * 3;
      if (box.taken > 0) box.taken = Math.max(0, box.taken - dt);
    }
    if (seg.ink) {
      seg.ink.life -= dt;
      if (seg.ink.life <= 0) seg.ink = null;
    }
  }
}

export function drawItemIcon(ctx, item, x, y, size) {
  const def = ITEMS[item];
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = def.color;
  ctx.strokeStyle = "rgba(255,255,255,.9)";
  ctx.lineWidth = Math.max(2, size * 0.06);
  if (item === "turbo") {
    // A chili: curved red body, green stem, flame tip.
    ctx.beginPath();
    ctx.moveTo(-size * 0.1, -size * 0.42);
    ctx.quadraticCurveTo(size * 0.55, -size * 0.1, size * 0.28, size * 0.42);
    ctx.quadraticCurveTo(size * 0.05, size * 0.1, -size * 0.34, size * 0.3);
    ctx.quadraticCurveTo(-size * 0.5, -size * 0.15, -size * 0.1, -size * 0.42);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#2ed573";
    ctx.beginPath();
    ctx.ellipse(-size * 0.12, -size * 0.44, size * 0.2, size * 0.1, -0.5, 0, 7);
    ctx.fill();
  } else if (item === "shield") {
    const g = ctx.createRadialGradient(-size * 0.15, -size * 0.15, size * 0.05, 0, 0, size * 0.5);
    g.addColorStop(0, "rgba(255,255,255,.95)");
    g.addColorStop(0.45, "rgba(84,200,255,.55)");
    g.addColorStop(1, "rgba(84,200,255,.15)");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, size * 0.46, 0, 7); ctx.fill(); ctx.stroke();
  } else if (item === "ink") {
    ctx.beginPath();
    ctx.ellipse(0, size * 0.12, size * 0.46, size * 0.3, 0, 0, 7); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(-size * 0.2, -size * 0.28, size * 0.13, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(size * 0.24, -size * 0.2, size * 0.09, 0, 7); ctx.fill();
    ctx.fillStyle = "#b8a9e8";
    ctx.beginPath(); ctx.ellipse(-size * 0.14, size * 0.02, size * 0.16, size * 0.07, -0.4, 0, 7); ctx.fill();
  } else {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5;
      const r = i % 2 === 0 ? size * 0.5 : size * 0.22;
      const px = Math.cos(a) * r, py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}
