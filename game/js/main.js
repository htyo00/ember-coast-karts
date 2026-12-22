// main.js — Ember Coast Karts game loop and rules.
// Drive, drift-charge, item boxes, AI pack, laps, shortcut, podium.

import { SEGMENT_LENGTH, buildTrack, segmentAt } from "./track.js";
import { makeGrid, updateAiKart, rankRacers, playerPosition } from "./karts.js";
import { ITEMS, rollItem, updateBoxes } from "./items.js";
import { drawScene, PLAYER_Z } from "./render.js";
import { drawHud, drawMenu, drawCountdown, drawFinish } from "./hud.js";
import { KartAudio } from "./audio.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const W = canvas.width, H = canvas.height;
const STEP = 1 / 60;
const MAX_SPEED = SEGMENT_LENGTH / STEP * 0.62; // full pace, ~20s laps
const TOTAL_LAPS = 3;

const audio = new KartAudio();
const keys = {};
let mouseSteer = 0, mouseDown = false;

const game = {
  state: "menu", trackIndex: 0, track: buildTrack(0), racers: [],
  position: 0, playerX: 0, speed: 0, speedRatio: 0, steerVisual: 0,
  lap: 1, totalLaps: TOTAL_LAPS, raceTime: 0, lapStart: 0, bestLap: 0, posRank: 8,
  countdown: 0, goTimer: 0, item: null, roulette: 0, pendingItem: null, itemCooldown: 0,
  boost: 0, shield: 0, magnet: 0, spin: 0, drifting: false, driftDir: 0,
  driftCharge: 0, slipstream: false, skyOffset: 0, time: 0, fps: 60,
  message: "", messageTimer: 0, messageColor: "#ffd166",
  particles: [], results: [], finalPosition: 0, playerSegment: null,
  lastProgress: 0, finishedAt: 0, shake: 0,
};
game.racers = makeGrid(game.track.length);
resetToGrid();

function resetToGrid() {
  game.racers = makeGrid(game.track.length);
  game.position = ((game.racers[0].progress % game.track.length) + game.track.length) % game.track.length;
  game.playerX = 0; game.speed = 0; game.speedRatio = 0;
  game.lap = 1; game.raceTime = 0; game.lapStart = 0; game.bestLap = 0;
  game.item = null; game.roulette = 0; game.boost = 0; game.shield = 0;
  game.magnet = 0; game.spin = 0; game.driftCharge = 0; game.drifting = false;
  game.message = ""; game.messageTimer = 0; game.particles = [];
  game.results = []; game.finalPosition = 0; game.lastProgress = game.racers[0].progress;
  for (const seg of game.track.segments) { seg.ink = null; for (const b of seg.boxes) b.taken = 0; }
}

function selectTrack(index) {
  game.trackIndex = index;
  game.track = buildTrack(index);
  resetToGrid();
}

function startRace() {
  audio.ensure();
  resetToGrid();
  game.state = "countdown";
  game.countdown = 3.999;
  game.lastBeep = 4;
}

function say(message, color = "#ffd166", seconds = 2) {
  game.message = message; game.messageColor = color; game.messageTimer = seconds;
}

function burst(x, y, colors, count, speed, size, rect = false) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2, v = speed * (0.35 + Math.random() * 0.85);
    game.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.35,
      life: 0.55 + Math.random() * 0.8, color: colors[i % colors.length],
      size: size * (0.6 + Math.random() * 0.9), rect, rot: Math.random() * 6,
      grav: rect ? 260 : 420,
    });
  }
}

function useItem() {
  if (game.state !== "race" || !game.item || game.spin > 0) return;
  const item = game.item;
  game.item = null; game.itemCooldown = 3.5;
  const me = game.racers[0];
  if (item === "turbo") {
    game.boost = Math.max(game.boost, 2.3);
    say("CHILI TURBO!", "#ff9f43", 1.4); audio.boost();
    burst(W / 2, H - 90, ["#ffd166", "#ff7e47", "#ff4757"], 26, 260, 6);
  } else if (item === "shield") {
    game.shield = 9;
    say("BUBBLE SHIELD!", "#7df9ff", 1.4); audio.pickup();
  } else if (item === "magnet") {
    game.magnet = 5.5; game.boost = Math.max(game.boost, 1.6);
    say("STAR MAGNET!", "#ffd166", 1.5); audio.boost();
    burst(W / 2, H - 190, ["#ffd166", "#fff3b0", "#ffffff"], 34, 320, 6);
  } else if (item === "ink") {
    const behind = segmentAt(game.track, me.progress - SEGMENT_LENGTH * 2);
    behind.ink = { offset: game.playerX, life: 14 };
    say("INK SLICK DROPPED!", "#b8a9e8", 1.4); audio.spin();
  }
}

function spinPlayer(why) {
  if (game.shield > 0) {
    game.shield = 0; say("SHIELD SAVED YOU!", "#7df9ff", 1.5); audio.pickup();
    burst(W / 2, H - 180, ["#7df9ff", "#ffffff"], 24, 300, 6);
    return;
  }
  if (game.magnet > 0 || game.spin > 0) return;
  game.spin = 1.05; game.speed *= 0.25; game.driftCharge = 0; game.drifting = false;
  say(why, "#ff6b81", 1.5); audio.spin();
}

function updateRace(dt) {
  const me = game.racers[0];
  game.raceTime += dt;
  const seg = segmentAt(game.track, me.progress + PLAYER_Z);
  game.playerSegment = seg;

  const up = keys.ArrowUp || keys.KeyW;
  const down = keys.ArrowDown || keys.KeyS;
  const left = keys.ArrowLeft || keys.KeyA;
  const right = keys.ArrowRight || keys.KeyD;
  const driftKey = keys.ShiftLeft || keys.ShiftRight || keys.KeyX;
  let steer = (right ? 1 : 0) - (left ? 1 : 0) + mouseSteer;
  steer = Math.max(-1, Math.min(1, steer));
  game.steerVisual += (steer - game.steerVisual) * Math.min(1, dt * 10);

  const boosting = game.boost > 0;
  game.boost = Math.max(0, game.boost - dt);
  game.shield = Math.max(0, game.shield - dt);
  game.magnet = Math.max(0, game.magnet - dt);
  const topSpeed = MAX_SPEED * (boosting ? 1.32 : game.magnet > 0 ? 1.16 : 1);

  // Drift: hold drift while steering fast; release to cash the charge.
  const wasDrifting = game.drifting;
  game.drifting = !!(driftKey && steer !== 0 && game.speed > MAX_SPEED * 0.42 && game.spin <= 0);
  if (game.drifting) {
    game.driftDir = Math.sign(steer);
    game.driftCharge = Math.min(1.25, game.driftCharge + dt * 0.62);
    const sparkColors = game.driftCharge >= 1 ? ["#ff4757", "#ffd166"]
      : game.driftCharge > 0.45 ? ["#ffd166", "#ff9f43"] : ["#54c8ff", "#7df9ff"];
    burst(W / 2 - game.driftDir * 120, H - 52, sparkColors, 3, 190, 5);
    if (Math.random() < 0.5) burst(W / 2 + game.driftDir * 90, H - 46, ["#ffffff"], 1, 120, 4);
  } else if (wasDrifting) {
    if (game.driftCharge >= 0.42) {
      game.boost = Math.max(game.boost, 0.7 + game.driftCharge * 1.15);
      say(game.driftCharge >= 1 ? "MAX DRIFT BOOST!" : "DRIFT BOOST!", "#ffd166", 1.2);
      audio.boost();
      burst(W / 2, H - 80, ["#ffd166", "#ff7e47", "#ffffff"], 22, 280, 6);
    }
    game.driftCharge = 0;
  }

  // Longitudinal physics.
  if (game.spin > 0) {
    game.spin -= dt;
    game.speed = Math.max(0, game.speed - MAX_SPEED * dt * 1.4);
  } else if (up || boosting) {
    game.speed += MAX_SPEED * dt * (boosting ? 0.95 : 0.52);
  } else if (down) {
    game.speed -= MAX_SPEED * dt * 1.15;
  } else {
    game.speed -= MAX_SPEED * dt * 0.16;
  }
  const offroad = Math.abs(game.playerX) > 1.02;
  const onShortcut = seg.shortcut && game.playerX > 1.02 && game.playerX < 1.82;
  if (offroad && !onShortcut && game.speed > MAX_SPEED * 0.34) {
    game.speed -= MAX_SPEED * dt * 0.85;
    if (Math.random() < 0.6) burst(W / 2 + (Math.random() - 0.5) * 240, H - 44, ["#d9c9a3", "#b8a888"], 2, 150, 5);
  }
  if (onShortcut && !game.wasShortcut) {
    say("GOLDEN SHORTCUT!", "#ffd166", 1.6); audio.pickup();
  }
  game.wasShortcut = onShortcut;
  game.speed = Math.max(0, Math.min(topSpeed, game.speed));
  game.speedRatio = game.speed / MAX_SPEED;

  // Steering: centrifugal push from the curve, stronger while drifting.
  const steerPower = dt * (1.55 + game.speedRatio * 0.9) * (game.drifting ? 1.45 : 1);
  if (game.spin <= 0) game.playerX += steer * steerPower * Math.max(0.25, game.speedRatio);
  game.playerX -= seg.curve * game.speedRatio * dt * 0.31;
  game.playerX = Math.max(-2.35, Math.min(2.35, game.playerX));
  game.skyOffset += seg.curve * game.speedRatio * dt * 46;

  // Advance. The shortcut lane genuinely cuts distance.
  const advance = game.speed * dt * (onShortcut ? 1.5 : 1);
  me.progress += advance;
  me.speed = game.speed; me.offset = game.playerX;
  game.position = ((me.progress % game.track.length) + game.track.length) % game.track.length;

  // Slipstream behind a rival.
  game.slipstream = false;
  for (const kart of game.racers) {
    if (kart.isPlayer || kart.finished) continue;
    const dz = kart.progress - me.progress;
    if (dz > 500 && dz < 2600 && Math.abs(kart.offset - game.playerX) < 0.34 && game.speedRatio > 0.55) {
      game.slipstream = true;
      game.speed = Math.min(topSpeed, game.speed + MAX_SPEED * dt * 0.22);
    }
    // Kart-to-kart contact.
    if (Math.abs(dz) < 560 && Math.abs(kart.offset - game.playerX) < 0.34) {
      if (game.magnet > 0 && kart.spin <= 0) {
        kart.spin = 1.15; kart.speed *= 0.3;
        say(kart.name + " SPUN OUT!", "#ffd166", 1.3); audio.bump();
        burst(W / 2, H - 260, ["#ffd166", "#ffffff"], 20, 300, 6);
      } else if (game.spin <= 0 && game.speed > kart.speed + 900) {
        game.speed = Math.max(kart.speed * 0.92, game.speed * 0.72);
        game.shake = 0.22; audio.bump();
        say("BUMP! " + kart.name, "#ffffff", 0.9);
      }
      game.playerX += (game.playerX < kart.offset ? -1 : 1) * dt * 1.1;
    }
  }

  // Item boxes.
  game.itemCooldown = Math.max(0, game.itemCooldown - dt);
  if (!game.item && game.roulette <= 0 && game.itemCooldown <= 0) {
    for (const box of seg.boxes) {
      if (box.taken <= 0 && Math.abs(box.offset - game.playerX) < 0.38 && game.speedRatio > 0.12) {
        box.taken = 6;
        game.roulette = 0.85;
        game.pendingItem = rollItem(playerPosition(game.racers));
        audio.pickup();
        burst(W / 2, H - 220, ["#7df9ff", "#ff2e88", "#ffffff"], 22, 300, 6);
        break;
      }
    }
  }
  if (game.roulette > 0) {
    game.roulette -= dt;
    if (game.roulette <= 0 && game.pendingItem) {
      game.item = game.pendingItem; game.pendingItem = null;
      say(ITEMS[game.item].label + " — SPACE!", ITEMS[game.item].color, 1.5);
      audio.pickup();
    }
  }
  // Ink slicks spin you exactly once (shield blocks).
  if (seg.ink && Math.abs(seg.ink.offset - game.playerX) < 0.36 && game.speedRatio > 0.2) {
    seg.ink = null;
    spinPlayer("INK! YOU SPIN!");
  }

  // AI pack.
  for (const kart of game.racers) {
    if (kart.isPlayer) continue;
    const ahead = segmentAt(game.track, kart.progress + SEGMENT_LENGTH * 9);
    updateAiKart(kart, dt, me.progress, MAX_SPEED, ahead.curve);
    const kSeg = segmentAt(game.track, kart.progress);
    if (kSeg.ink && Math.abs(kSeg.ink.offset - kart.offset) < 0.36 && kart.spin <= 0) {
      kSeg.ink = null; kart.spin = 1.15; kart.speed *= 0.3;
      if (Math.abs(kart.progress - me.progress) < 9000) say(kart.name + " HIT THE INK!", "#b8a9e8", 1.4);
    }
    if (!kart.finished && kart.progress >= game.track.length * TOTAL_LAPS) {
      kart.finished = game.raceTime;
    }
    // Occasional AI turbo flames keep the pack lively.
    if (Math.random() < dt * 0.012 && kart.progress > me.progress) kart.boost = 1.4;
  }
  updateBoxes(game.track, dt);

  // Lap crossing at the chequered line.
  const lapNow = Math.floor(me.progress / game.track.length) + 1;
  if (lapNow > game.lap && me.progress > 0) {
    const lapTime = game.raceTime - game.lapStart;
    game.lapStart = game.raceTime;
    if (game.lap >= 1 && lapTime > 5 && (!game.bestLap || lapTime < game.bestLap)) game.bestLap = lapTime;
    game.lap = lapNow;
    if (game.lap === TOTAL_LAPS) { say("FINAL LAP!", "#ff4757", 2.2); audio.lap(true); }
    else if (game.lap <= TOTAL_LAPS) { say("LAP " + game.lap + "!", "#7df9ff", 1.6); audio.lap(false); }
  }
  game.posRank = playerPosition(game.racers);

  if (me.progress >= game.track.length * TOTAL_LAPS) finishRace();
}

function finishRace() {
  game.state = "finish";
  game.finishedAt = game.raceTime;
  game.results = rankRacers(game.racers);
  game.finalPosition = game.results.findIndex(k => k.isPlayer) + 1;
  game.posRank = game.finalPosition;
  audio.fanfare();
  audio.setEngine(0, false);
  for (let i = 0; i < 5; i++) {
    burst(180 + i * 230, 240, ["#ff4757", "#ffd166", "#2ed573", "#54c8ff", "#ff2e88"], 42, 380, 11, true);
  }
}

function update(dt) {
  game.time += dt;
  game.messageTimer = Math.max(0, game.messageTimer - dt);
  game.shake = Math.max(0, game.shake - dt);
  for (const p of game.particles) {
    p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt;
    p.vy += (p.grav || 420) * dt; p.rot = (p.rot || 0) + dt * 7;
  }
  game.particles = game.particles.filter(p => p.life > 0);

  if (game.state === "menu") {
    // Slow attract drive behind the menu.
    game.position = (game.position + dt * 2600) % game.track.length;
    game.racers[0].progress = game.position;
    game.speedRatio = 0.32;
    game.skyOffset += dt * 14;
    return;
  }
  if (game.state === "countdown") {
    game.countdown -= dt;
    const n = Math.ceil(game.countdown);
    if (n !== game.lastBeep && n >= 1 && n <= 3) { game.lastBeep = n; audio.beep(false); }
    if (game.countdown <= 0) {
      game.state = "race"; game.goTimer = 0.9; audio.beep(true);
      say("GO!", "#2ed573", 1.1);
    }
    game.position = ((game.racers[0].progress % game.track.length) + game.track.length) % game.track.length;
    return;
  }
  if (game.state === "race") {
    game.goTimer = Math.max(0, game.goTimer - dt);
    updateRace(dt);
    audio.setEngine(game.speedRatio, true);
    return;
  }
  if (game.state === "finish") {
    // Coast past the line under the podium.
    game.speed = Math.max(0, game.speed - MAX_SPEED * dt * 0.3);
    game.speedRatio = game.speed / MAX_SPEED;
    game.racers[0].progress += game.speed * dt;
    game.position = ((game.racers[0].progress % game.track.length) + game.track.length) % game.track.length;
    if (Math.random() < dt * 2.2) {
      burst(Math.random() * W, 160 + Math.random() * 160,
        ["#ff4757", "#ffd166", "#2ed573", "#54c8ff"], 26, 320, 10, true);
    }
  }
}

function draw() {
  ctx.save();
  if (game.shake > 0) {
    ctx.translate((Math.random() - 0.5) * game.shake * 36, (Math.random() - 0.5) * game.shake * 24);
  }
  drawScene(ctx, game, W, H);
  ctx.restore();
  if (game.state === "menu") drawMenu(ctx, game, W, H);
  else if (game.state === "finish") drawFinish(ctx, game, W, H);
  else {
    drawHud(ctx, game, W, H);
    if (game.state === "countdown" || game.goTimer > 0) drawCountdown(ctx, game, W, H);
  }
}

let last = performance.now(), acc = 0, frames = 0, fpsTime = 0;
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  frames++; fpsTime += dt;
  if (fpsTime >= 0.5) { game.fps = frames / fpsTime; frames = 0; fpsTime = 0; }
  acc += dt;
  while (acc >= STEP) { update(STEP); acc -= STEP; }
  draw();
}
requestAnimationFrame(frame);

window.addEventListener("keydown", (e) => {
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) e.preventDefault();
  if (e.repeat) { keys[e.code] = true; return; }
  keys[e.code] = true;
  audio.ensure();
  if (e.code === "KeyM") { say(audio.toggleMute() ? "MUTED" : "SOUND ON", "#ffffff", 1); }
  if (e.code === "Digit1") selectTrack(0);
  if (e.code === "Digit2") selectTrack(1);
  if (e.code === "Digit3") selectTrack(2);
  if (e.code === "Enter") {
    if (game.state === "menu" || game.state === "finish") startRace();
  }
  if (e.code === "Space" || e.code === "KeyE") useItem();
  if (e.code === "KeyR" && game.state !== "menu") startRace();
});
window.addEventListener("keyup", (e) => { keys[e.code] = false; });

canvas.addEventListener("pointermove", (e) => {
  const rect = canvas.getBoundingClientRect();
  const rel = (e.clientX - rect.left) / rect.width;
  mouseSteer = Math.max(-1, Math.min(1, (rel - 0.5) * 2.4));
  if (Math.abs(mouseSteer) < 0.14) mouseSteer = 0;
});
canvas.addEventListener("pointerdown", (e) => {
  audio.ensure(); mouseDown = true;
  if (game.state === "menu" || game.state === "finish") startRace();
  else useItem();
});
canvas.addEventListener("pointerup", () => { mouseDown = false; });
canvas.addEventListener("pointerleave", () => { mouseSteer = 0; mouseDown = false; });

// Read-only handle for automated playtests (state + a steering hint).
window.__emberKarts = {
  get state() {
    const me = game.racers[0];
    const seg = segmentAt(game.track, me.progress + PLAYER_Z);
    return {
      state: game.state, lap: game.lap, position: game.posRank,
      speedRatio: game.speedRatio, playerX: game.playerX,
      progress: me.progress, trackLength: game.track.length,
      curve: seg.curve, item: game.item, boost: game.boost,
      driftCharge: game.driftCharge, raceTime: game.raceTime,
      finalPosition: game.finalPosition, fps: game.fps,
      shortcut: seg.shortcut,
      nearestBoxOffset: (() => {
        for (let n = 0; n < 40; n++) {
          const s = game.track.segments[(seg.index + n) % game.track.total];
          const open = s.boxes.find(b => b.taken <= 0);
          if (open) return open.offset;
        }
        return null;
      })(),
    };
  },
};
