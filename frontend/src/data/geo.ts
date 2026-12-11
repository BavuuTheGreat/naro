import type { Border, Mine } from "./types";

/**
 * Simplified Mongolia outline, [lng, lat], ~50 vertices. Hand-generalised from the public-domain
 * Natural Earth admin-0 boundary for visual use only: not survey-grade.
 */
export const MONGOLIA_RING: [number, number][] = [
  [87.8, 49.2], [88.8, 49.45], [90.1, 50.1], [91.5, 50.55], [92.9, 50.7], [94.3, 50.55], [95.7, 51.0],
  [97.3, 51.8], [98.9, 52.1], [100.6, 51.7], [102.2, 51.3], [102.9, 50.4], [104.5, 50.3], [106.0, 50.35],
  [107.3, 49.95], [108.5, 49.3], [110.0, 49.2], [111.5, 49.4], [113.0, 49.6], [114.3, 50.25], [115.6, 49.9],
  [116.7, 49.8], [117.8, 49.55], [119.3, 50.1], [119.8, 48.9], [119.9, 47.7], [118.5, 47.0], [117.4, 46.6],
  [115.9, 45.7], [114.5, 45.3], [113.6, 44.75], [112.4, 45.1], [111.9, 45.1], [111.4, 44.4], [111.9, 43.7],
  [110.4, 42.8], [109.0, 42.45], [107.3, 42.5], [106.0, 42.2], [105.0, 41.8], [104.5, 41.95], [103.3, 42.4], [102.0, 42.2], [100.8, 42.6],
  [99.5, 42.55], [97.2, 42.8], [96.4, 42.7], [95.3, 44.3], [93.5, 44.9], [91.0, 45.2], [90.8, 46.0],
  [90.0, 47.9], [88.8, 48.1], [87.8, 49.2],
];

export const MINES: Mine[] = [
  { id: "MINE-TTE", name: "Tavan Tolgoi East pit", company: "Gobi Coal LLC", lat: 43.6, lng: 105.5 },
  { id: "MINE-UKH", name: "Ukhaa Khudag", company: "Khan Uul Mining LLC", lat: 43.5, lng: 105.2 },
  { id: "MINE-NAR", name: "Nariin Sukhait South", company: "Altan Gobi Resources LLC", lat: 43.05, lng: 106.15 },
];
export const BORDERS: Border[] = [
  { id: "BRD-GSH", name: "Gashuunsukhait", lat: 42.25, lng: 106.0 },
  { id: "BRD-SHV", name: "Shiveekhuren", lat: 42.6, lng: 103.3 },
];
export const ULAANBAATAR = { name: "Ulaanbaatar", lat: 47.92, lng: 106.92 };

export type LngLat = [number, number];

/** Mine -> border haul road with one dog-leg so routes read as roads, not rulers. */
export function routeFor(mine: Mine, border: Border): LngLat[] {
  const a: LngLat = [mine.lng, mine.lat];
  const b: LngLat = [border.lng, border.lat];
  const mid: LngLat = [(a[0] + b[0]) / 2 + (b[1] - a[1]) * 0.08, (a[1] + b[1]) / 2 - (b[0] - a[0]) * 0.08];
  return [a, mid, b];
}

export function pointAlong(route: LngLat[], t: number): LngLat {
  const seg = route.slice(1).map((p, i) => Math.hypot(p[0] - route[i][0], p[1] - route[i][1]));
  const total = seg.reduce((x, y) => x + y, 0);
  let d = Math.min(Math.max(t, 0), 1) * total;
  for (let i = 0; i < seg.length; i++) {
    if (d <= seg[i] || i === seg.length - 1) {
      const f = seg[i] === 0 ? 0 : d / seg[i];
      return [route[i][0] + (route[i + 1][0] - route[i][0]) * f, route[i][1] + (route[i + 1][1] - route[i][1]) * f];
    }
    d -= seg[i];
  }
  return route[route.length - 1];
}
