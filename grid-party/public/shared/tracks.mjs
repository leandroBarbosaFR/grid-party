// Road courses for the "seen from behind" racer.
// A course is a loop of short road segments. Each segment can bend (curve) and climb or drop (hill).
// Positions on the road: z = distance along the road (world units), x = lateral position (-1 left edge … 1 right edge).
// This file is shared by the server (physics) and the browser (drawing), so everything here is deterministic.

export const COLORS = ['#63eed1','#ff785e','#b89aff','#ffd166','#67bbff','#ff8bc7','#cdf268','#f4f0e9'];
export const SEGMENT = 200;          // length of one road segment
export const ROAD_WIDTH = 2000;      // half-width of the road in world units (x = ±1)
export const MAX_SPEED = 3000;       // normal top speed, world units per second
export const ELIMINATION_GAP = 4200; // fall this far behind the leader and you drop off the screen
export const CAMERA_BACK = 4900;     // the TV camera sits this far behind the leader

export const TRACKS = [
  { id: 'marina', name: 'Marina Coast', tag: 'COASTAL ROAD', difficulty: 'Easy', theme: 'coast',
    description: 'Long bends by the sea. Rocks wash up on the road.',
    gap: [15, 22],
    plan: [['straight',40],['curve',60,2,0],['hill',50,30],['curve',70,-3,-20],['straight',30],['curve',50,3,-10],['scurve',80,3],['curve',60,2,25],['straight',40],['curve',70,3,-25]] },
  { id: 'dunes', name: 'Sunset Dunes', tag: 'DESERT ROAD', difficulty: 'Medium', theme: 'desert',
    description: 'Rolling dunes and blind crests at golden hour.',
    gap: [11, 17],
    plan: [['straight',35],['hill',40,45],['curve',50,4,-45],['straight',25],['scurve',90,4],['hill',40,35],['curve',60,-3,-35],['curve',70,5,20],['straight',30],['curve',60,4,-20],['hill',40,-10]] },
  { id: 'neon', name: 'Neon Harbor', tag: 'NIGHT CITY', difficulty: 'Technical', theme: 'night',
    description: 'Tight city bends, barriers everywhere. Stay sharp.',
    gap: [8, 13],
    plan: [['straight',30],['curve',40,5,0],['scurve',70,5],['straight',20],['curve',50,-5,15],['curve',50,6,-15],['hill',40,30],['scurve',80,6],['curve',50,5,-30],['straight',25],['curve',60,5,0]] }
];

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const easeIn = (a, b, p) => a + (b - a) * p * p;
const easeInOut = (a, b, p) => a + (b - a) * ((-Math.cos(p * Math.PI) / 2) + 0.5);
export function seeded(seed) { return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }

function build(plan) {
  const segs = [];
  let y = 0;
  const add = (n, curve, hill) => {
    // Ease into the bend, hold it, ease out. Heights follow a smooth S so hills feel round.
    const enter = Math.floor(n / 4), leave = Math.floor(n / 4), hold = n - enter - leave, startY = y, endY = y + hill * SEGMENT;
    for (let i = 0; i < n; i++) {
      const c = i < enter ? easeIn(0, curve, i / enter) : i < enter + hold ? curve : easeInOut(curve, 0, (i - enter - hold) / leave);
      const y1 = segs.length ? segs[segs.length - 1].y2 : 0;
      const y2 = easeInOut(startY, endY, (i + 1) / n);
      segs.push({ index: segs.length, curve: c, y1, y2 });
    }
    y = endY;
  };
  for (const [kind, n, a = 0, b = 0] of plan) {
    if (kind === 'straight') add(n, 0, 0);
    else if (kind === 'curve') add(n, a, b);
    else if (kind === 'hill') add(n, 0, a);
    else if (kind === 'scurve') { const q = Math.floor(n / 4); add(q, -a, 0); add(q, a, 0); add(q, a, 0); add(n - 3 * q, -a, 0); }
  }
  if (Math.abs(y) > 1) add(40, 0, -y / SEGMENT); // always come back to sea level so the loop joins up
  add(10, 0, 0);
  return segs;
}

export function makeTrack(id = 'marina') {
  const spec = TRACKS.find(t => t.id === id) || TRACKS[0];
  const segments = build(spec.plan), count = segments.length, length = count * SEGMENT;
  const rand = seeded(1000 + spec.id.length * 97 + count);

  // Boost pads: green chevrons covering part of the road.
  const pads = [];
  for (const frac of [0.22, 0.5, 0.78]) {
    const index = Math.floor(count * frac);
    pads.push({ index, z: index * SEGMENT, x: (rand() * 1.2 - 0.6), w: 0.42 });
  }
  const padNear = i => pads.some(p => Math.abs(p.index - i) < 6);

  // Rocks and barriers. Never on the start straight, never fully blocking the road.
  const obstacles = [];
  let i = 45;
  while (i < count - 15) {
    if (!padNear(i)) {
      const barrier = rand() < (spec.theme === 'night' ? 0.6 : 0.42);
      const w = barrier ? 0.46 : 0.2;
      const x = clamp(rand() * 1.6 - 0.8, -0.8 + w / 2, 0.8 - w / 2);
      obstacles.push({ id: obstacles.length, index: i, z: i * SEGMENT + SEGMENT / 2, x, w, type: barrier ? 'barrier' : 'rock' });
      if (rand() < 0.22) {
        // A second obstacle on the same row, leaving a clear gap of at least 0.7.
        const w2 = 0.2, side = x > 0 ? -1 : 1, x2 = clamp(x + side * (w / 2 + 0.7 + w2 / 2 + rand() * 0.3), -0.85, 0.85);
        if (Math.abs(x2 - x) >= w / 2 + 0.7 + w2 / 2 - 0.001) obstacles.push({ id: obstacles.length, index: i, z: i * SEGMENT + SEGMENT / 2, x: x2, w: w2, type: 'rock' });
      }
    }
    i += spec.gap[0] + Math.floor(rand() * (spec.gap[1] - spec.gap[0] + 1));
  }

  const wrap = z => ((z % length) + length) % length;
  const segmentAt = z => segments[Math.floor(wrap(z) / SEGMENT) % count];
  function heightAt(z) { const s = segmentAt(z), p = (wrap(z) % SEGMENT) / SEGMENT; return s.y1 + (s.y2 - s.y1) * p; }

  // A small top-down outline of the course, for the track picker.
  const totalCurve = segments.reduce((a, s) => a + s.curve, 0) || 1;
  let heading = 0, mx = 0, my = 0;
  const raw = segments.map(s => { heading += (s.curve / totalCurve) * Math.PI * 2; mx += Math.cos(heading); my += Math.sin(heading); return [mx, my]; });
  const [ex, ey] = raw[raw.length - 1];
  const closed = raw.map(([x, y], k) => [x - ex * (k + 1) / raw.length, y - ey * (k + 1) / raw.length]);
  const xs = closed.map(p => p[0]), ys = closed.map(p => p[1]);
  const minX = Math.min(...xs), minY = Math.min(...ys), size = Math.max(Math.max(...xs) - minX, Math.max(...ys) - minY) || 1;
  const map = closed.filter((_, k) => k % 4 === 0).map(([x, y]) => [(x - minX) / size, (y - minY) / size]);

  return { ...spec, segments, count, length, pads, obstacles, wrap, segmentAt, heightAt, map };
}
