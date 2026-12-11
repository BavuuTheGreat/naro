export type Pt = [number, number];
export interface BBox { minLng: number; maxLng: number; minLat: number; maxLat: number }

/** Douglas-Peucker line simplification. Also used offline by scripts/build-geo.mjs. */
export function simplify(pts: Pt[], tol: number): Pt[] {
  if (pts.length < 3) return pts;
  // closed ring: first==last makes the chord degenerate, so simplify two halves
  if (pts.length > 3 && pts[0][0] === pts.at(-1)![0] && pts[0][1] === pts.at(-1)![1]) {
    const m = pts.length >> 1;
    return [...simplify(pts.slice(0, m + 1), tol), ...simplify(pts.slice(m), tol).slice(1)];
  }
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack: [number, number][] = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop()!;
    let max = 0, idx = -1;
    const [ax, ay] = pts[a], [bx, by] = pts[b];
    const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1e-12;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs(dy * pts[i][0] - dx * pts[i][1] + bx * ay - by * ax) / len;
      if (d > max) { max = d; idx = i; }
    }
    if (max > tol && idx > 0) { keep[idx] = 1; stack.push([a, idx], [idx, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}

/** Equirectangular projection scaled by cos(mid-lat); output y grows downward (north up). */
export function makeProjection(b: BBox, width: number) {
  const k = Math.cos((((b.minLat + b.maxLat) / 2) * Math.PI) / 180);
  const spanX = (b.maxLng - b.minLng) * k, spanY = b.maxLat - b.minLat;
  const s = width / spanX;
  return {
    width,
    height: spanY * s,
    project: (lng: number, lat: number): Pt => [(lng - b.minLng) * k * s, (b.maxLat - lat) * s],
  };
}

/** Ray-casting point-in-polygon. */
export function pointInRing([x, y]: Pt, ring: Pt[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

const r1 = (n: number) => Math.round(n * 10) / 10;
export function ringToPath(pts: Pt[]): string {
  return pts.map(([x, y], i) => `${i ? "L" : "M"}${r1(x)} ${r1(y)}`).join("") + "Z";
}

/** Seeded (mulberry32) dart-throwing: up to n points inside ring, at least `minDist` apart. */
export function scatterInRing(ring: Pt[], n: number, seed: number, minDist: number): Pt[] {
  let a = seed >>> 0;
  const rnd = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const xs = ring.map((p) => p[0]), ys = ring.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const out: Pt[] = [];
  for (let tries = 0; out.length < n && tries < n * 60; tries++) {
    const p: Pt = [x0 + rnd() * (x1 - x0), y0 + rnd() * (y1 - y0)];
    if (pointInRing(p, ring) && out.every((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) >= minDist)) out.push(p);
  }
  return out;
}

/** Nearest vertex of ring to p (used to snap border posts onto the boundary). */
export function snapToRing(p: Pt, ring: Pt[]): Pt {
  let best = ring[0], bd = Infinity;
  for (const q of ring) { const d = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2; if (d < bd) { bd = d; best = q; } }
  return best;
}
