import type { LngLat } from "./types";

/** Approximate Ulaanbaatar geometry, hand-drawn for visual use. Not survey-grade. */
export const UB_BOUNDS: [LngLat, LngLat] = [[106.72, 47.84], [107.14, 48.0]];
export const UB_CENTER: LngLat = [106.93, 47.92];

export interface District { id: string; name: string; mn: string; ring: LngLat[]; label: LngLat }
export const DISTRICTS: District[] = [
  { id: "chingeltei", name: "Chingeltei", mn: "Чингэлтэй", label: [106.915, 47.955], ring: [[106.88, 47.925], [106.96, 47.925], [106.985, 47.96], [106.95, 47.99], [106.87, 47.985], [106.85, 47.95]] },
  { id: "sukhbaatar", name: "Sukhbaatar", mn: "Сүхбаатар", label: [106.925, 47.915], ring: [[106.89, 47.905], [106.965, 47.905], [106.96, 47.925], [106.88, 47.925]] },
  { id: "bayanzurkh", name: "Bayanzurkh", mn: "Баянзүрх", label: [107.04, 47.93], ring: [[106.965, 47.905], [107.12, 47.89], [107.13, 47.95], [107.0, 47.97], [106.985, 47.96], [106.96, 47.925]] },
  { id: "bayangol", name: "Bayangol", mn: "Баянгол", label: [106.85, 47.925], ring: [[106.82, 47.9], [106.89, 47.905], [106.88, 47.925], [106.85, 47.95], [106.8, 47.93]] },
  { id: "songino", name: "Songinokhairkhan", mn: "Сонгинохайрхан", label: [106.77, 47.96], ring: [[106.7, 47.93], [106.8, 47.93], [106.85, 47.95], [106.87, 47.985], [106.8, 48.0], [106.7, 47.98]] },
  { id: "khanuul", name: "Khan-Uul", mn: "Хан-Уул", label: [106.87, 47.878], ring: [[106.74, 47.87], [106.8, 47.85], [106.96, 47.86], [106.965, 47.905], [106.89, 47.905], [106.82, 47.9], [106.8, 47.93], [106.7, 47.93]] },
];

export const ROADS: { name: string; major: boolean; pts: LngLat[] }[] = [
  { name: "Peace Ave", major: true, pts: [[106.74, 47.928], [106.8, 47.925], [106.85, 47.921], [106.9, 47.917], [106.95, 47.915], [107.03, 47.92], [107.12, 47.915]] },
  { name: "Ring road", major: true, pts: [[106.885, 47.912], [106.91, 47.905], [106.945, 47.907], [106.958, 47.917], [106.945, 47.928], [106.91, 47.93], [106.885, 47.922], [106.885, 47.912]] },
  { name: "Narnii rd", major: true, pts: [[106.97, 47.865], [106.965, 47.92], [106.975, 47.95], [106.99, 47.99]] },
  { name: "North connector", major: false, pts: [[106.82, 47.965], [106.9, 47.945], [106.96, 47.938], [107.04, 47.95]] },
  { name: "Airport rd", major: false, pts: [[106.96, 47.905], [107.03, 47.895], [107.12, 47.9]] },
  { name: "Zaisan rd", major: false, pts: [[106.915, 47.905], [106.92, 47.88], [106.93, 47.855]] },
  { name: "West arterial", major: false, pts: [[106.75, 47.945], [106.8, 47.94], [106.85, 47.935], [106.885, 47.925]] },
  { name: "South ring", major: false, pts: [[106.76, 47.875], [106.84, 47.877], [106.9, 47.88], [106.965, 47.878]] },
];
export const RIVER: LngLat[] = [[106.72, 47.885], [106.82, 47.889], [106.9, 47.892], [106.97, 47.888], [107.05, 47.902], [107.14, 47.893]];

const inRing = (p: LngLat, ring: LngLat[]) => {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
};
export const districtAt = (p: LngLat) => DISTRICTS.find((d) => inRing(p, d.ring)) ?? null;

export const kmBetween = (a: LngLat, b: LngLat) => {
  const R = 6371, rad = Math.PI / 180;
  const dLat = (b[1] - a[1]) * rad, dLng = (b[0] - a[0]) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * rad) * Math.cos(b[1] * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
};
export const moveToward = (from: LngLat, to: LngLat, km: number): LngLat => {
  const d = kmBetween(from, to);
  if (d <= km) return [to[0], to[1]];
  const f = km / d;
  return [from[0] + (to[0] - from[0]) * f, from[1] + (to[1] - from[1]) * f];
};

/* ---------- place-based risk: places x hours, never individuals ---------- */
export type PlaceKind = "nightlife" | "market" | "transit" | "residential" | "centre";
export const HOTSPOTS: { name: string; kind: PlaceKind; at: LngLat; r: number; w: number }[] = [
  { name: "Central square", kind: "centre", at: [106.918, 47.919], r: 0.016, w: 1 },
  { name: "Nightlife strip", kind: "nightlife", at: [106.935, 47.912], r: 0.012, w: 0.95 },
  { name: "East market", kind: "market", at: [107.02, 47.905], r: 0.02, w: 0.9 },
  { name: "West market", kind: "market", at: [106.83, 47.93], r: 0.016, w: 0.7 },
  { name: "Bus terminal", kind: "transit", at: [106.87, 47.925], r: 0.014, w: 0.8 },
  { name: "Railway hub", kind: "transit", at: [106.89, 47.91], r: 0.012, w: 0.7 },
  { name: "Ger district north", kind: "residential", at: [106.9, 47.975], r: 0.03, w: 0.6 },
  { name: "Ger district east", kind: "residential", at: [107.07, 47.95], r: 0.03, w: 0.55 },
  { name: "Ger district west", kind: "residential", at: [106.76, 47.965], r: 0.03, w: 0.55 },
];
const bump = (h: number, peak: number, width: number) => {
  const d = Math.min(Math.abs(h - peak), 24 - Math.abs(h - peak));
  return Math.exp(-(d * d) / (2 * width * width));
};
export const profile = (kind: PlaceKind, h: number) => {
  switch (kind) {
    case "nightlife": return 0.1 + 0.9 * bump(h, 23.5, 2.6);
    case "market": return 0.12 + 0.88 * bump(h, 14, 3.4);
    case "transit": return 0.15 + 0.85 * Math.max(bump(h, 8, 1.8), bump(h, 18, 2));
    case "residential": return 0.2 + 0.8 * bump(h, 2.5, 3.2);
    case "centre": return 0.25 + 0.75 * Math.max(bump(h, 13, 3.5), bump(h, 21, 2.6));
  }
};

export interface RiskCell { id: number; ring: LngLat[]; district: string; base: { kind: PlaceKind; w: number }[] }
const CW = 0.0105, CH = 0.0072;
export const RISK_CELLS: RiskCell[] = (() => {
  const out: RiskCell[] = [];
  let id = 0;
  for (let x = UB_BOUNDS[0][0]; x < UB_BOUNDS[1][0]; x += CW)
    for (let y = UB_BOUNDS[0][1]; y < UB_BOUNDS[1][1]; y += CH) {
      const c: LngLat = [x + CW / 2, y + CH / 2];
      const d = districtAt(c);
      if (!d) continue;
      const base = HOTSPOTS.map((h) => ({ kind: h.kind, w: h.w * Math.exp(-(((c[0] - h.at[0]) / h.r) ** 2 + ((c[1] - h.at[1]) / (h.r * 0.75)) ** 2) / 2) })).filter((b) => b.w > 0.04);
      out.push({ id: id++, ring: [[x, y], [x + CW, y], [x + CW, y + CH], [x, y + CH], [x, y]], district: d.id, base });
    }
  return out;
})();
/** 0..1 place risk index at a fractional hour. */
export const riskAt = (cell: RiskCell, hour: number) => {
  const h0 = Math.floor(hour) % 24, h1 = (h0 + 1) % 24, f = hour - Math.floor(hour);
  let v = 0.04;
  for (const b of cell.base) v += b.w * (profile(b.kind, h0) * (1 - f) + profile(b.kind, h1) * f);
  return Math.min(1, v);
};

/* ---------- cameras ---------- */
const rnd = (s: number) => () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
export const CAMERAS_SEED = (() => {
  const r = rnd(77);
  const out: { id: string; name: string; lng: number; lat: number; district: string }[] = [];
  const anchors: { name: string; at: LngLat }[] = [
    ...HOTSPOTS.filter((h) => h.kind !== "residential").map((h) => ({ name: h.name, at: h.at })),
    ...ROADS.flatMap((rd) => rd.pts.slice(0, -1).map((p, i) => ({ name: rd.name, at: [(p[0] + rd.pts[i + 1][0]) / 2, (p[1] + rd.pts[i + 1][1]) / 2] as LngLat }))),
  ];
  anchors.forEach((a, i) => {
    const n = i < 6 ? 3 : 1;
    for (let k = 0; k < n; k++) {
      const at: LngLat = [a.at[0] + (r() - 0.5) * 0.01, a.at[1] + (r() - 0.5) * 0.006];
      const d = districtAt(at);
      if (!d) continue;
      out.push({ id: `CAM-UB-${String(out.length + 12).padStart(3, "0")}`, name: `${a.name} ${k + 1}`, lng: at[0], lat: at[1], district: d.id });
    }
  });
  return out;
})();

/* ---------- rural ---------- */
export const RESCUE_BASES: { name: string; at: LngLat }[] = [
  { name: "Ulgii", at: [89.97, 48.97] }, { name: "Khovd", at: [91.64, 48.01] }, { name: "Altai", at: [96.25, 46.37] },
  { name: "Murun", at: [100.16, 49.64] }, { name: "Arvaikheer", at: [102.78, 46.26] }, { name: "Dalanzadgad", at: [104.43, 43.57] },
  { name: "Mandalgovi", at: [106.27, 45.76] }, { name: "Sainshand", at: [110.14, 44.89] }, { name: "Choibalsan", at: [114.53, 48.07] },
];
export const SOS_SPOTS: { near: string; at: LngLat }[] = [
  { near: "Tosontsengel", at: [98.0, 48.9] }, { near: "Bayannuur", at: [92.4, 49.1] }, { near: "Tsetserleg", at: [101.4, 47.6] },
  { near: "Bulgan", at: [103.5, 48.9] }, { near: "Galuut", at: [100.1, 46.7] }, { near: "Bayankhongor steppe", at: [100.7, 45.3] },
  { near: "Tsagaan-Ovoo", at: [112.2, 48.9] }, { near: "Zuunbayan", at: [110.6, 46.0] }, { near: "Ulaan-Uul", at: [97.3, 49.8] },
  { near: "Khatanbulag", at: [109.0, 43.6] }, { near: "Olgii highlands", at: [90.5, 49.6] }, { near: "Tonkhil", at: [96.9, 46.1] },
];
export const MONGOLIA_VIEW: [LngLat, LngLat] = [[86.5, 41.2], [120.6, 52.6]];
