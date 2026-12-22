// karts.js — the eight racers: colours, names, AI pace and rubber-banding.
// AI karts follow the road, change lanes, spin once when hit, and ease
// off or push so the pack stays a race instead of a parade.

export const RACERS = [
  { name: "YOU",   body: "#ff4757", trim: "#ffd166", helmet: "#ffffff", skill: 1 },
  { name: "MIRA",  body: "#2ed573", trim: "#ffffff", helmet: "#ff6b81", skill: 0.995 },
  { name: "BOLT",  body: "#1e90ff", trim: "#ffd166", helmet: "#2f3542", skill: 0.985 },
  { name: "PEACH", body: "#ff9f43", trim: "#ffffff", helmet: "#eccc68", skill: 0.975 },
  { name: "VIOLET",body: "#a55eea", trim: "#7df9ff", helmet: "#ffffff", skill: 0.955 },
  { name: "MINT",  body: "#1dd1a1", trim: "#2f3542", helmet: "#ffffff", skill: 0.945 },
  { name: "COCO",  body: "#e77f67", trim: "#fff7e6", helmet: "#57606f", skill: 0.935 },
  { name: "ONYX",  body: "#2f3542", trim: "#ff4757", helmet: "#ffd166", skill: 0.925 },
];

export function makeGrid(trackLength) {
  // Player starts last on the grid: seven karts to chase from the lights.
  return RACERS.map((r, i) => ({
    ...r, id: i, isPlayer: i === 0,
    progress: i === 0 ? -1500 : -1500 + (8 - i) * 880,
    offset: i === 0 ? 0 : (i % 2 === 0 ? -0.45 : 0.45),
    lane: i === 0 ? 0 : (i % 2 === 0 ? -0.45 : 0.45),
    speed: 0, spin: 0, boost: 0, finished: 0, wobble: i * 1.7,
    laneTimer: 2 + i, trackLength,
  }));
}

export function updateAiKart(kart, dt, playerProgress, maxSpeed, curveAhead) {
  if (kart.finished) { kart.speed *= 0.98; kart.progress += kart.speed * dt; return; }
  if (kart.spin > 0) {
    kart.spin -= dt;
    kart.speed *= Math.pow(0.12, dt);
    kart.progress += kart.speed * dt;
    return;
  }
  // Rubber band: leaders cruise, stragglers push — comebacks stay possible.
  const gap = kart.progress - playerProgress;
  const band = gap > 9000 ? 0.9 : gap > 4000 ? 0.96 : gap < -9000 ? 1.06 : gap < -4000 ? 1.03 : 1;
  const corner = 1 - Math.min(0.32, Math.abs(curveAhead) * 0.045);
  const target = maxSpeed * kart.skill * band * corner * (kart.boost > 0 ? 1.35 : 1);
  kart.boost = Math.max(0, kart.boost - dt);
  kart.speed += (target - kart.speed) * Math.min(1, dt * (kart.speed < target ? 0.55 : 1.6));
  kart.progress += kart.speed * dt;
  kart.laneTimer -= dt;
  if (kart.laneTimer <= 0) {
    kart.laneTimer = 1.6 + Math.random() * 2.6;
    kart.lane = [-0.62, -0.3, 0, 0.3, 0.62][Math.floor(Math.random() * 5)];
  }
  kart.offset += (kart.lane - kart.offset) * Math.min(1, dt * 1.4);
  kart.wobble += dt * 9;
}

export function rankRacers(racers) {
  return [...racers].sort((a, b) => b.progress - a.progress);
}

export function playerPosition(racers) {
  const me = racers[0].progress;
  return 1 + racers.filter(r => !r.isPlayer && r.progress > me).length;
}
