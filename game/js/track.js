// track.js — three original circuits built from road segments.
// Each segment carries curve, height, roadside sprites, item boxes and
// the golden shortcut lane. Themes repaint the same engine three ways.

export const SEGMENT_LENGTH = 200;
export const RUMBLE = 3;
export const ROAD_WIDTH = 2150;

export const TRACKS = [
  {
    id: "ember", name: "EMBER COAST", sub: "sunset harbour · lighthouse hairpin",
    sky: ["#2a1454", "#7b2d8b", "#ff7e47", "#ffd166"], sun: "#fff3b0", sunY: 0.34,
    far: "#5b2a86", near: "#8e3b63", groundA: "#1a8f80", groundB: "#1d9687",
    shore: "#ffe3a3", roadA: "#3d3d55", roadB: "#36364c", lane: "#fff7e6",
    rumbleA: "#ff4757", rumbleB: "#fff7e6", fog: "rgba(255,126,71,",
    sprites: ["palm", "rock", "sign", "lamp", "palm", "balloon"],
    sections: [
      [26, 0, 0], [30, 2, 12], [24, -3, 20], [34, 0, -14], [28, 4, 26],
      [22, -5, 8], [30, 0, 34], [26, 3, -22], [24, -2, -10], [32, 5, 16],
      [24, 0, -26], [28, -4, 6], [30, 2, 0],
    ],
  },
  {
    id: "neon", name: "NEON CANYON", sub: "midnight gorge · glowing shortcut",
    sky: ["#05051f", "#141452", "#3b1470", "#8b2d8b"], sun: "#f4f6ff", sunY: 0.2,
    far: "#1d1454", near: "#33186b", groundA: "#241447", groundB: "#1d0f3d",
    shore: "#00e5ff", roadA: "#26263d", roadB: "#202034", lane: "#7df9ff",
    rumbleA: "#ff2e88", rumbleB: "#00e5ff", fog: "rgba(59,20,112,",
    sprites: ["cactus", "crystal", "sign", "lamp", "cactus", "balloon"],
    sections: [
      [24, 0, 0], [28, -4, 18], [22, 5, -8], [30, 0, 30], [26, -3, -24],
      [30, 4, 10], [22, 0, -18], [28, -5, 22], [24, 3, 6], [30, 0, -30],
      [26, 5, 14], [24, -2, 0], [28, 0, 0],
    ],
  },
  {
    id: "frost", name: "FROST PINE", sub: "dawn snowfield · icy drift corners",
    sky: ["#7fb2e5", "#b8d8f8", "#ffe8c9", "#fff7e6"], sun: "#ffffff", sunY: 0.26,
    far: "#8fb8dd", near: "#cfe6f7", groundA: "#eef6ff", groundB: "#dcecfb",
    shore: "#ffffff", roadA: "#4a5a75", roadB: "#42536c", lane: "#ffffff",
    rumbleA: "#2e86ff", rumbleB: "#ffffff", fog: "rgba(216,236,251,",
    sprites: ["pine", "rock", "sign", "lamp", "pine", "balloon"],
    sections: [
      [28, 0, 6], [26, 3, 22], [30, -2, -16], [22, 5, 10], [28, 0, 28],
      [24, -4, -20], [30, 2, 4], [26, -3, 18], [22, 0, -26], [28, 4, 12],
      [24, -5, 0], [30, 1, -8], [26, 0, 0],
    ],
  },
];

function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const SIGN_WORDS = ["DRIFT!", "TURBO", "EMBER", "GO GO", "APEX", "BOOST"];

export function buildTrack(trackIndex) {
  const def = TRACKS[trackIndex];
  const rand = seededRandom(1234 + trackIndex * 777);
  const segments = [];
  let y = 0;
  const push = (curve, dy) => {
    const i = segments.length;
    segments.push({
      index: i, curve, y1: y, y2: y + dy,
      sprites: [], boxes: [], ink: null, shortcut: false, start: false,
      alt: Math.floor(i / RUMBLE) % 2 === 0,
    });
    y += dy;
  };
  for (const [rawCount, curve, hill] of def.sections) {
    const count = rawCount * 2; // ~720 segments: a lap is a real lap
    const enter = Math.floor(count * 0.35);
    const leave = Math.floor(count * 0.35);
    const hold = count - enter - leave;
    for (let n = 0; n < enter; n++) push(curve * (n / enter), (hill / count) * 8);
    for (let n = 0; n < hold; n++) push(curve, (hill / count) * 8);
    for (let n = 0; n < leave; n++) push(curve * (1 - n / leave), (hill / count) * 8);
  }
  // Close the loop vertically: ease the last stretch back to y=0.
  const total = segments.length;
  const drift = y;
  for (let n = 0; n < total; n++) {
    const t = n / total;
    segments[n].y1 -= drift * t;
    segments[n].y2 -= drift * ((n + 1) / total);
  }
  segments[0].start = true; // one chequered band across the line

  // Roadside dressing: dense, alternating, never on the racing surface.
  for (let i = 6; i < total; i++) {
    const seg = segments[i];
    if (i % 2 === 0) {
      const side = i % 4 === 0 ? -1 : 1;
      seg.sprites.push({
        type: def.sprites[Math.floor(rand() * def.sprites.length)],
        offset: side * (1.7 + rand() * 2.6), scale: 0.8 + rand() * 0.9,
        word: SIGN_WORDS[Math.floor(rand() * SIGN_WORDS.length)],
      });
    }
    if (i % 7 === 3) {
      seg.sprites.push({
        type: def.sprites[Math.floor(rand() * def.sprites.length)],
        offset: (i % 14 < 7 ? 1 : -1) * (3.4 + rand() * 3),
        scale: 1.2 + rand(), word: "EMBER",
      });
    }
  }
  // Item boxes: three across the road, sixteen rows per lap.
  const boxRows = [];
  for (let r = 0; r < 16; r++) {
    const at = 16 + Math.floor((r / 16) * (total - 36));
    boxRows.push(at);
    for (const off of [-0.62, 0, 0.62]) {
      segments[at].boxes.push({ offset: off, taken: 0, spin: rand() * 6 });
    }
  }
  // Golden shortcut: a glowing sand lane outside the big hairpin.
  const cutStart = Math.floor(total * 0.52);
  for (let i = cutStart; i < cutStart + 26; i++) {
    segments[i % total].shortcut = true;
  }
  segments[cutStart - 2].sprites.push({ type: "cutsign", offset: 1.55, scale: 1.3, word: "SHORTCUT" });
  segments[Math.floor(total * 0.25)].sprites.push({ type: "lighthouse", offset: -4.2, scale: 2.4, word: "" });
  segments[Math.floor(total * 0.78)].sprites.push({ type: "arch", offset: 0, scale: 1, word: def.name });

  return {
    def, segments, total, length: total * SEGMENT_LENGTH,
    cutStart, boxRows,
    minimap: buildMinimap(segments),
  };
}

function buildMinimap(segments) {
  // Schematic circuit outline: a smooth closed loop whose lobes follow
  // the track's corner rhythm (one point per segment, in race order).
  const phase = segments.length % 7;
  const pts = segments.map((seg, i) => {
    const t = (i / segments.length) * Math.PI * 2;
    const r = 0.72 + 0.2 * Math.sin(t * 3 + phase) + 0.11 * Math.sin(t * 5 + phase * 2);
    return { x: Math.cos(t) * r, y: Math.sin(t) * r * 0.92 };
  });
  const xs = pts.map(p => p.x), ys = pts.map(p => p.y);
  const minX = Math.min(...xs), maxX = Math.max(...xs);
  const minY = Math.min(...ys), maxY = Math.max(...ys);
  const w = Math.max(1, maxX - minX), h = Math.max(1, maxY - minY);
  return pts.map(p => ({ x: (p.x - minX) / w, y: (p.y - minY) / h }));
}

export function segmentAt(track, z) {
  const i = Math.floor(z / SEGMENT_LENGTH) % track.total;
  return track.segments[(i + track.total) % track.total];
}
