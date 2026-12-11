/**
 * Synthetic CCTV renderer. Stylised overhead scenes drawn from a seeded model: vehicles obey lanes,
 * signals and following distance; pedestrians walk sidewalks and crosswalks. Detection boxes are drawn
 * for vehicle / pedestrian / crowd COUNTS only. There is no face or identity recognition anywhere.
 */
export type SceneKind = "intersection" | "street" | "plaza" | "highway" | "checkpoint";
export const W = 480, H = 270;

interface Rng { (): number }
const rng = (seed: number): Rng => { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
export const hashStr = (s: string) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

interface Lane { x: number; y: number; dx: number; dy: number; len: number; stopP: number | null; axis: "ew" | "ns" | "free"; vmax: number }
interface Veh { lane: Lane; p: number; v: number; l: number; w: number; shade: number; type: "CAR" | "TRUCK" | "BUS"; conf: number; braking: boolean; id: number }
interface Ped { x: number; y: number; vx: number; vy: number; bound?: [number, number, number, number]; cross?: { x: number; y: number; axis: "ew" | "ns" }; conf: number; phase: number }

export interface Counts { veh: number; ped: number; crowd: number; queue: number }
export interface Scene { draw(ctx: CanvasRenderingContext2D, dt: number, stamp: string): Counts }

function noiseTiles() {
  return Array.from({ length: 4 }, (_, k) => {
    const c = document.createElement("canvas"); c.width = W; c.height = H;
    const x = c.getContext("2d")!; const img = x.createImageData(W, H); const r = rng(900 + k);
    for (let i = 0; i < img.data.length; i += 4) { const v = r() * 255; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255; }
    x.putImageData(img, 0, 0); return c;
  });
}
let NOISE: HTMLCanvasElement[] | null = null;
let BEAM: HTMLCanvasElement | null = null;
const beam = () => {
  if (BEAM) return BEAM;
  BEAM = document.createElement("canvas"); BEAM.width = BEAM.height = 34;
  const x = BEAM.getContext("2d")!; const g = x.createRadialGradient(17, 17, 0, 17, 17, 17);
  g.addColorStop(0, "rgba(255,246,220,0.2)"); g.addColorStop(1, "rgba(255,246,220,0)"); x.fillStyle = g; x.fillRect(0, 0, 34, 34);
  return BEAM;
};
function fx(): HTMLCanvasElement {
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const x = c.getContext("2d")!;
  x.fillStyle = "rgba(0,0,0,0.16)";
  for (let y = 0; y < H; y += 2) x.fillRect(0, y, W, 1);
  const g = x.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.95);
  g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(0,0,0,0.6)");
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  return c;
}

const glow = (x: CanvasRenderingContext2D, cx: number, cy: number, r: number, a: number) => {
  const g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
  g.addColorStop(0, `rgba(235,225,205,${a * 0.7})`); g.addColorStop(1, "rgba(235,225,205,0)");
  x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2);
};

interface Layout { lanes: Lane[]; paint(x: CanvasRenderingContext2D, r: Rng): void; signal: boolean; peds: (r: Rng) => Ped[]; crossings: { x: number; y: number; axis: "ew" | "ns"; len: number }[]; gate?: { x: number; y: number; w: number }; crowd: boolean; plazaPeds?: number }

function asphalt(x: CanvasRenderingContext2D, x0: number, y0: number, w: number, h: number) { x.fillStyle = "#16191d"; x.fillRect(x0, y0, w, h); }
function block(x: CanvasRenderingContext2D, r: Rng, x0: number, y0: number, w: number, h: number) {
  x.fillStyle = "#23262b"; x.fillRect(x0, y0, w, h); // sidewalk / plot
  const m = 5; const sh = 28 + Math.floor(r() * 16);
  x.fillStyle = `rgb(${sh},${sh + 2},${sh + 6})`; x.fillRect(x0 + m, y0 + m, w - m * 2, h - m * 2);
  x.strokeStyle = "rgba(255,255,255,0.1)"; x.strokeRect(x0 + m + 0.5, y0 + m + 0.5, w - m * 2 - 1, h - m * 2 - 1);
  for (let i = 0; i < 3 + Math.floor(r() * 4); i++) { x.fillStyle = "rgba(255,255,255,0.07)"; x.fillRect(x0 + m + 4 + r() * (w - 30), y0 + m + 4 + r() * (h - 26), 8 + r() * 10, 6 + r() * 8); }
  for (let i = 0; i < 4; i++) { x.fillStyle = "rgba(10,20,10,0.9)"; x.beginPath(); x.arc(x0 + 2.5 + (i * (w - 5)) / 3, y0 + 2.5, 2.2, 0, 7); x.fill(); }
}
function dashes(x: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, skip?: [number, number]) {
  x.strokeStyle = "rgba(255,255,255,0.35)"; x.lineWidth = 1; x.setLineDash([8, 8]);
  x.beginPath();
  if (!skip) { x.moveTo(x0, y0); x.lineTo(x1, y1); } else if (y0 === y1) { x.moveTo(x0, y0); x.lineTo(skip[0], y0); x.moveTo(skip[1], y0); x.lineTo(x1, y1); } else { x.moveTo(x0, y0); x.lineTo(x0, skip[0]); x.moveTo(x0, skip[1]); x.lineTo(x1, y1); }
  x.stroke(); x.setLineDash([]);
}
function zebra(x: CanvasRenderingContext2D, cx: number, cy: number, axis: "ew" | "ns", len: number) {
  x.fillStyle = "rgba(255,255,255,0.4)";
  for (let i = -len / 2 + 2; i < len / 2 - 2; i += 5) { if (axis === "ew") x.fillRect(cx - 4, cy + i, 8, 2.5); else x.fillRect(cx + i, cy - 4, 2.5, 8); }
}

function intersection(r: Rng, kind: "intersection" | "street"): Layout {
  const cross = kind === "intersection";
  const lanes: Lane[] = [
    { x: -30, y: 142, dx: 1, dy: 0, len: W + 60, stopP: 206 + 30, axis: "ew", vmax: 42 }, { x: -30, y: 156, dx: 1, dy: 0, len: W + 60, stopP: 206 + 30, axis: "ew", vmax: 42 },
    { x: W + 30, y: 128, dx: -1, dy: 0, len: W + 60, stopP: W + 30 - 274, axis: "ew", vmax: 42 }, { x: W + 30, y: 114, dx: -1, dy: 0, len: W + 60, stopP: W + 30 - 274, axis: "ew", vmax: 42 },
  ];
  if (cross) lanes.push(
    { x: 219, y: -30, dx: 0, dy: 1, len: H + 60, stopP: 101 + 30, axis: "ns", vmax: 38 }, { x: 233, y: -30, dx: 0, dy: 1, len: H + 60, stopP: 101 + 30, axis: "ns", vmax: 38 },
    { x: 247, y: H + 30, dx: 0, dy: -1, len: H + 60, stopP: H + 30 - 169, axis: "ns", vmax: 38 }, { x: 261, y: H + 30, dx: 0, dy: -1, len: H + 60, stopP: H + 30 - 169, axis: "ns", vmax: 38 },
  );
  const crossings = [{ x: 200, y: 135, axis: "ew" as const, len: 56 }, { x: 280, y: 135, axis: "ew" as const, len: 56 }, ...(cross ? [{ x: 240, y: 95, axis: "ns" as const, len: 56 }, { x: 240, y: 175, axis: "ns" as const, len: 56 }] : [])];
  return {
    lanes, signal: cross, crossings, crowd: false,
    paint(x, rr) {
      x.fillStyle = "#0d0f12"; x.fillRect(0, 0, W, H);
      const xs = cross ? [[0, 0, 212, 107], [268, 0, 212, 107], [0, 163, 212, 107], [268, 163, 212, 107]] : [[0, 0, W, 107], [0, 163, W, 107]];
      xs.forEach(([a, b, c, d]) => { const rects = c > 150 ? 2 : 1; for (let i = 0; i < rects; i++) block(x, rr, a + (i * c) / rects + (i ? 2 : 0), b, c / rects - (i ? 2 : 0), d); });
      asphalt(x, 0, 107, W, 56); if (cross) asphalt(x, 212, 0, 56, H);
      x.fillStyle = "rgba(255,255,255,0.05)"; x.fillRect(0, 106, W, 1); x.fillRect(0, 163, W, 1); if (cross) { x.fillRect(211, 0, 1, H); x.fillRect(268, 0, 1, H); }
      x.strokeStyle = "rgba(217,130,43,0.5)"; x.lineWidth = 1;
      x.beginPath(); x.moveTo(0, 134); x.lineTo(cross ? 212 : W, 134); x.moveTo(cross ? 268 : W, 134); x.lineTo(W, 134); x.stroke();
      if (cross) { x.beginPath(); x.moveTo(240, 0); x.lineTo(240, 107); x.moveTo(240, 163); x.lineTo(240, H); x.stroke(); }
      for (const yy of [121, 149]) dashes(x, 0, yy, W, yy, cross ? [212, 268] : undefined);
      if (cross) for (const xx of [226, 254]) dashes(x, xx, 0, xx, H, [107, 163]);
      x.fillStyle = "rgba(255,255,255,0.5)"; x.fillRect(206, 135, 1.5, 28); x.fillRect(273, 107, 1.5, 28); if (cross) { x.fillRect(212, 101, 28, 1.5); x.fillRect(240, 169, 28, 1.5); }
      for (const c of crossings) zebra(x, c.x, c.y, c.axis, c.len);
      for (const [lx, ly] of cross ? [[208, 104], [272, 104], [208, 166], [272, 166], [100, 108], [380, 162]] : [[60, 108], [180, 108], [300, 162], [420, 162]]) glow(x, lx, ly, 46, 0.2);
    },
    peds(rr) {
      const out: Ped[] = [];
      const lines: [number, number, number, number][] = cross ? [[0, 110 - 7, 200, 110 - 7], [284, 110 - 7, W, 110 - 7], [0, 163 + 5, 200, 163 + 5], [284, 163 + 5, W, 163 + 5]] : [[0, 112, W, 112], [0, 158, W, 158]];
      lines.forEach((l, i) => { for (let k = 0; k < 3; k++) { const dir = (i + k) % 2 ? 1 : -1; out.push({ x: l[0] + rr() * (l[2] - l[0]), y: l[1] + (rr() - 0.5) * 3, vx: dir * (8 + rr() * 6), vy: 0, bound: [l[0], l[1], l[2], l[3]], conf: 0.78 + rr() * 0.2, phase: rr() * 6 }); } });
      return out;
    },
  };
}

function highway(): Layout {
  const ys = [92, 108, 162, 178];
  const lanes: Lane[] = ys.map((y, i) => (i < 2 ? { x: -30, y, dx: 1, dy: 0, len: W + 60, stopP: null, axis: "free" as const, vmax: 70 - i * 8 } : { x: W + 30, y, dx: -1, dy: 0, len: W + 60, stopP: null, axis: "free" as const, vmax: 62 + (i - 2) * 8 }));
  return {
    lanes, signal: false, crossings: [], crowd: false, peds: () => [],
    paint(x, rr) {
      x.fillStyle = "#0c0e10"; x.fillRect(0, 0, W, H);
      for (let i = 0; i < 70; i++) { x.fillStyle = `rgba(${40 + rr() * 20},${46 + rr() * 20},${40},0.5)`; x.fillRect(rr() * W, rr() * 70, 3 + rr() * 5, 2 + rr() * 3); x.fillRect(rr() * W, 200 + rr() * 70, 3 + rr() * 5, 2 + rr() * 3); }
      asphalt(x, 0, 78, W, 114);
      x.fillStyle = "#101214"; x.fillRect(0, 128, W, 14);
      x.fillStyle = "rgba(255,255,255,0.18)"; x.fillRect(0, 128, W, 1); x.fillRect(0, 141, W, 1);
      x.fillStyle = "rgba(255,255,255,0.4)"; x.fillRect(0, 78, W, 1); x.fillRect(0, 191, W, 1);
      dashes(x, 0, 100, W, 100); dashes(x, 0, 170, W, 170);
      for (let px = 20; px < W; px += 120) { x.fillStyle = "#222"; x.fillRect(px, 134, 2, 2); glow(x, px, 135, 60, 0.18); }
    },
  };
}

function plaza(): Layout {
  const lanes: Lane[] = [{ x: -30, y: 246, dx: 1, dy: 0, len: W + 60, stopP: null, axis: "free", vmax: 26 }, { x: W + 30, y: 258, dx: -1, dy: 0, len: W + 60, stopP: null, axis: "free", vmax: 26 }];
  return {
    lanes, signal: false, crossings: [], crowd: true, plazaPeds: 78,
    paint(x) {
      x.fillStyle = "#1a1d21"; x.fillRect(0, 0, W, H);
      x.strokeStyle = "rgba(255,255,255,0.05)"; x.lineWidth = 1;
      for (let i = 0; i < W; i += 24) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 236); x.stroke(); }
      for (let j = 0; j < 236; j += 24) { x.beginPath(); x.moveTo(0, j); x.lineTo(W, j); x.stroke(); }
      asphalt(x, 0, 236, W, 34); dashes(x, 0, 252, W, 252);
      x.fillStyle = "#101214"; x.fillRect(0, 234, W, 3);
      x.strokeStyle = "rgba(255,255,255,0.25)"; x.beginPath(); x.arc(240, 112, 28, 0, 7); x.stroke(); x.beginPath(); x.arc(240, 112, 18, 0, 7); x.stroke();
      x.fillStyle = "#2b2f35"; x.beginPath(); x.arc(240, 112, 9, 0, 7); x.fill();
      for (const [bx, by] of [[90, 60], [90, 170], [390, 60], [390, 170], [160, 212], [320, 212]]) { x.fillStyle = "#2d3036"; x.fillRect(bx, by, 22, 5); }
      for (let i = 0; i < 9; i++) { const tx = 30 + (i * (W - 60)) / 8; x.fillStyle = "rgba(14,24,14,0.95)"; x.beginPath(); x.arc(tx, 12 + (i % 2) * 8, 8, 0, 7); x.fill(); }
      for (const [lx, ly] of [[120, 100], [360, 100], [240, 40], [240, 190], [60, 200], [430, 200]]) glow(x, lx, ly, 56, 0.2);
    },
    peds: () => [],
  };
}

function checkpoint(): Layout {
  const lanes: Lane[] = [{ x: 200, y: -30, dx: 0, dy: 1, len: H + 60, stopP: 118 + 30, axis: "free", vmax: 28 }, { x: 240, y: -30, dx: 0, dy: 1, len: H + 60, stopP: 118 + 30, axis: "free", vmax: 28 }, { x: 280, y: H + 30, dx: 0, dy: -1, len: H + 60, stopP: null, axis: "free", vmax: 30 }];
  return {
    lanes, signal: false, crossings: [], crowd: false, gate: { x: 180, y: 118, w: 80 }, peds: () => [],
    paint(x, rr) {
      x.fillStyle = "#0f1214"; x.fillRect(0, 0, W, H);
      for (let i = 0; i < 90; i++) { x.fillStyle = `rgba(${50 + rr() * 20},${52 + rr() * 16},${44},0.28)`; x.fillRect(rr() * W, rr() * H, 4 + rr() * 6, 3 + rr() * 4); }
      asphalt(x, 180, 0, 120, H);
      x.fillStyle = "rgba(255,255,255,0.4)"; x.fillRect(180, 0, 1, H); x.fillRect(299, 0, 1, H);
      dashes(x, 220, 0, 220, H); dashes(x, 260, 0, 260, H);
      x.fillStyle = "#2a2e34"; x.fillRect(150, 100, 28, 60); x.fillRect(302, 100, 28, 60);
      x.fillStyle = "rgba(255,255,255,0.1)"; x.fillRect(154, 104, 20, 52); x.fillRect(306, 104, 20, 52);
      x.fillStyle = "rgba(217,130,43,0.55)"; x.fillRect(180, 117, 120, 2);
      x.fillStyle = "#1b1e22"; x.fillRect(170, 90, 140, 6); x.fillRect(170, 168, 140, 6);
      glow(x, 240, 130, 90, 0.22); glow(x, 160, 96, 40, 0.18); glow(x, 320, 96, 40, 0.18);
    },
  };
}

export function createScene(kind: SceneKind, seed: number, scale = 1): Scene {
  const r = rng(seed);
  const L: Layout = kind === "highway" ? highway() : kind === "plaza" ? plaza() : kind === "checkpoint" ? checkpoint() : intersection(r, kind);
  const bg = document.createElement("canvas"); bg.width = W * scale; bg.height = H * scale;
  const bx = bg.getContext("2d")!; bx.scale(scale, scale); L.paint(bx, rng(seed + 1));
  const post = fx();
  NOISE ??= noiseTiles();

  let idc = 0;
  const mk = (lane: Lane, p: number): Veh => {
    const t = r();
    const type = kind === "highway" ? (t < 0.2 ? "TRUCK" : t < 0.26 ? "BUS" : "CAR") : kind === "checkpoint" ? (t < 0.5 ? "TRUCK" : "CAR") : t < 0.08 ? "BUS" : t < 0.2 ? "TRUCK" : "CAR";
    const l = type === "CAR" ? 14 + r() * 3 : type === "BUS" ? 28 : 22;
    return { lane, p, v: lane.vmax * (0.6 + r() * 0.4), l, w: type === "CAR" ? 7.5 : 9, shade: 70 + Math.floor(r() * 150), type, conf: 0.84 + r() * 0.14, braking: false, id: idc++ };
  };
  const vehs: Veh[] = [];
  const density = kind === "plaza" ? 0.5 : kind === "highway" ? 1.4 : kind === "checkpoint" ? 1.1 : 1;
  for (const lane of L.lanes) { let p = r() * 40; const n = Math.round((lane.len / (kind === "highway" ? 110 : 80)) * density); for (let i = 0; i < n; i++) { vehs.push(mk(lane, p)); p += 60 + r() * 70; } }
  const peds: Ped[] = L.peds(r);
  for (let i = 0; i < (L.plazaPeds ?? 0); i++) {
    const gx = [120, 240, 360][i % 3], gy = [60, 130, 190][(i >> 1) % 3];
    peds.push({ x: gx + (r() - 0.5) * 70, y: gy + (r() - 0.5) * 50, vx: (r() - 0.5) * 14, vy: (r() - 0.5) * 14, conf: 0.74 + r() * 0.22, phase: r() * 6, bound: [10, 10, W - 10, 228] });
  }
  let time = r() * 20;
  let frame = 0;

  const signalState = (axis: Lane["axis"]) => {
    if (!L.signal || axis === "free") return "green";
    const c = time % 20;
    if (axis === "ew") return c < 8 ? "green" : c < 10 ? "yellow" : "red";
    return c >= 10 && c < 18 ? "green" : c >= 18 && c < 20 ? "yellow" : "red";
  };
  const pos = (v: Veh) => ({ x: v.lane.x + v.lane.dx * v.p, y: v.lane.y + v.lane.dy * v.p });

  return {
    draw(ctx, dt, stamp) {
      dt = Math.min(dt, 0.1); time += dt; frame++;
      const gateOpen = L.gate ? time % 14 < 4 : true;
      // --- vehicles
      for (const lane of L.lanes) {
        const inLane = vehs.filter((v) => v.lane === lane).sort((a, b) => b.p - a.p);
        inLane.forEach((v, i) => {
          const lead = inLane[i - 1];
          let target = lane.vmax;
          const sig = signalState(lane.axis);
          let stopP = lane.stopP;
          if (L.gate && lane.dy === 1 && !gateOpen) stopP = lane.stopP;
          else if (L.gate && lane.dy === 1 && gateOpen) stopP = null;
          if (stopP !== null && (sig !== "green" || (L.gate && !gateOpen))) {
            const d = stopP - (v.p + v.l / 2);
            if (d > -2) target = Math.min(target, Math.sqrt(2 * 22 * Math.max(0, d)));
          }
          if (lead) { const gap = lead.p - lead.l / 2 - (v.p + v.l / 2) - 3; target = Math.min(target, Math.sqrt(2 * 24 * Math.max(0, gap))); }
          const dv = target - v.v;
          v.braking = dv < -1.5;
          v.v += Math.max(-40 * dt, Math.min(18 * dt, dv));
          v.p += Math.max(0, v.v) * dt;
          if (v.p > lane.len + v.l) { const last = Math.min(...inLane.map((o) => o.p)); v.p = Math.min(-v.l, last - 50 - r() * 60); Object.assign(v, mk(lane, v.p), { id: v.id }); v.v = lane.vmax * 0.8; }
        });
      }
      // --- pedestrians
      for (const p of peds) {
        if (p.cross) {
          p.y += p.vy * dt;
          if (p.vy > 0 ? p.y >= 168 : p.y <= 103) { p.cross = undefined; p.vx = (r() < 0.5 ? -1 : 1) * 10; p.vy = 0; }
          continue;
        }
        p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.bound) {
          const [x0, y0, x1, y1] = p.bound;
          if (kind === "plaza") {
            p.phase += dt; p.vx += (r() - 0.5) * 30 * dt; p.vy += (r() - 0.5) * 30 * dt;
            const sp = Math.hypot(p.vx, p.vy) || 1; const m = 14; if (sp > m) { p.vx = (p.vx / sp) * m; p.vy = (p.vy / sp) * m; }
            if (p.x < x0 || p.x > x1) p.vx *= -1; if (p.y < y0 || p.y > y1) p.vy *= -1;
          } else if (p.x < x0 - 6 || p.x > x1 + 6) { p.x = p.vx > 0 ? x0 - 5 : x1 + 5; }
          else if (L.signal) {
            for (const c of L.crossings) {
              if (c.axis === "ew" && Math.abs(p.x - c.x) < 1.5 && signalState("ew") === "red" && r() < 0.35) { p.cross = { x: c.x, y: c.y, axis: "ew" }; p.vx = 0; p.vy = p.y < 135 ? 12 : -12; }
            }
          }
        }
      }
      // --- draw
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(bg, 0, 0, ctx.canvas.width, ctx.canvas.height);
      const k = ctx.canvas.width / W;
      ctx.scale(k, k);
      // signals
      if (L.signal) {
        for (const [ax, sx, sy] of [["ew", 203, 108], ["ew", 277, 160], ["ns", 214, 98], ["ns", 266, 172]] as const) {
          const st = signalState(ax);
          ctx.fillStyle = st === "green" ? "#3fb67a" : st === "yellow" ? "#e3c04a" : "#ef5f55";
          ctx.beginPath(); ctx.arc(sx, sy, 2.2, 0, 7); ctx.fill();
          ctx.globalAlpha = 0.25; ctx.beginPath(); ctx.arc(sx, sy, 6, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
        }
      }
      if (L.gate) { ctx.fillStyle = gateOpen ? "#3fb67a" : "#ef5f55"; ctx.fillRect(176, 114, 4, 8); ctx.fillStyle = gateOpen ? "rgba(63,182,122,0.5)" : "rgba(239,95,85,0.6)"; ctx.fillRect(180, 117, gateOpen ? 14 : 120, 2.5); }
      const dets: { x: number; y: number; w: number; h: number; label: string }[] = [];
      let vc = 0, queue = 0;
      for (const v of vehs) {
        const { x, y } = pos(v);
        if (x < -30 || x > W + 30 || y < -30 || y > H + 30) continue;
        const horiz = v.lane.dx !== 0;
        const bw = horiz ? v.l : v.w, bh = horiz ? v.w : v.l;
        const x0 = x - bw / 2, y0 = y - bh / 2;
        if (x < 0 || x > W || y < 0 || y > H) continue;
        vc++; if (L.gate && v.v < 2 && v.lane.dy === 1) queue++;
        // headlight spill
        ctx.save(); ctx.globalCompositeOperation = "lighter";
        const hx = x + v.lane.dx * (v.l / 2 + 8), hy = y + v.lane.dy * (v.l / 2 + 8);
        ctx.drawImage(beam(), hx - 17, hy - 17); ctx.restore();
        ctx.fillStyle = `rgb(${v.shade},${v.shade + 2},${v.shade + 6})`; ctx.fillRect(x0, y0, bw, bh);
        ctx.fillStyle = "rgba(0,0,0,0.45)";
        if (horiz) ctx.fillRect(x0 + bw * 0.28, y0 + 1.2, bw * 0.4, bh - 2.4); else ctx.fillRect(x0 + 1.2, y0 + bh * 0.28, bw - 2.4, bh * 0.4);
        ctx.fillStyle = "#fff4d6";
        const fx0 = v.lane.dx > 0 ? x0 + bw - 1.5 : x0, fy0 = v.lane.dy > 0 ? y0 + bh - 1.5 : y0;
        if (horiz) { ctx.fillRect(fx0, y0 + 0.8, 1.5, 1.6); ctx.fillRect(fx0, y0 + bh - 2.4, 1.5, 1.6); } else { ctx.fillRect(x0 + 0.8, fy0, 1.6, 1.5); ctx.fillRect(x0 + bw - 2.4, fy0, 1.6, 1.5); }
        ctx.fillStyle = v.braking ? "#ff4b3e" : "#7a1d19";
        const bx0 = v.lane.dx > 0 ? x0 : v.lane.dx < 0 ? x0 + bw - 1.2 : x0, by0 = v.lane.dy > 0 ? y0 : v.lane.dy < 0 ? y0 + bh - 1.2 : y0;
        if (horiz) { ctx.fillRect(bx0, y0 + 0.8, 1.2, 1.6); ctx.fillRect(bx0, y0 + bh - 2.4, 1.2, 1.6); } else { ctx.fillRect(x0 + 0.8, by0, 1.6, 1.2); ctx.fillRect(x0 + bw - 2.4, by0, 1.6, 1.2); }
        dets.push({ x: x0 - 2, y: y0 - 2, w: bw + 4, h: bh + 4, label: `${v.type} ${(v.conf + Math.sin(time * 0.7 + v.id) * 0.015).toFixed(2)}` });
      }
      let pc = 0;
      const pdets: { x: number; y: number }[] = [];
      for (const p of peds) {
        if (p.x < 0 || p.x > W || p.y < 0 || p.y > H) continue;
        pc++; pdets.push({ x: p.x, y: p.y });
        const bob = Math.sin(time * 6 + p.phase) * 0.35;
        ctx.fillStyle = "rgba(0,0,0,0.5)"; ctx.beginPath(); ctx.ellipse(p.x + 0.8, p.y + 1 + bob, 2.4, 1.8, 0, 0, 7); ctx.fill();
        ctx.fillStyle = "#d3d6db"; ctx.beginPath(); ctx.arc(p.x, p.y + bob, 1.8, 0, 7); ctx.fill();
      }
      // crowd clusters: 40px grid, counts only
      let crowd = 0;
      const crowds: { x: number; y: number; w: number; h: number; n: number }[] = [];
      if (L.crowd) {
        const cells = new Map<string, typeof pdets>();
        for (const p of pdets) { const key = `${Math.floor(p.x / 70)},${Math.floor(p.y / 60)}`; (cells.get(key) ?? cells.set(key, []).get(key)!).push(p); }
        cells.forEach((ps) => { if (ps.length >= 6) { crowd += ps.length; const xs = ps.map((p) => p.x), ys = ps.map((p) => p.y); crowds.push({ x: Math.min(...xs) - 5, y: Math.min(...ys) - 5, w: Math.max(...xs) - Math.min(...xs) + 10, h: Math.max(...ys) - Math.min(...ys) + 10, n: ps.length }); } });
      }
      // detection overlay
      ctx.font = "600 6.5px ui-monospace, Menlo, monospace"; ctx.textBaseline = "alphabetic";
      ctx.lineWidth = 0.8;
      dets.slice(0, 14).forEach((d, i) => {
        ctx.strokeStyle = "rgba(237,237,237,0.75)"; ctx.strokeRect(d.x + 0.5, d.y + 0.5, d.w, d.h);
        if (i < 8) { ctx.fillStyle = "rgba(10,10,11,0.72)"; ctx.fillRect(d.x, d.y - 8, ctx.measureText(d.label).width + 4, 8); ctx.fillStyle = "#ededed"; ctx.fillText(d.label, d.x + 2, d.y - 1.5); }
      });
      crowds.forEach((c) => {
        ctx.strokeStyle = "rgba(217,130,43,0.95)"; ctx.setLineDash([3, 2]); ctx.strokeRect(c.x + 0.5, c.y + 0.5, c.w, c.h); ctx.setLineDash([]);
        const lab = `CROWD ${c.n}`; ctx.fillStyle = "rgba(10,10,11,0.8)"; ctx.fillRect(c.x, c.y - 8, ctx.measureText(lab).width + 4, 8); ctx.fillStyle = "#d9822b"; ctx.fillText(lab, c.x + 2, c.y - 1.5);
      });
      if (kind !== "plaza") {
        peds.filter((p) => p.x > 0 && p.x < W && p.y > 0 && p.y < H).slice(0, 6).forEach((p) => { ctx.strokeStyle = "rgba(161,161,170,0.7)"; ctx.strokeRect(p.x - 3.5, p.y - 5, 7, 10); });
      }
      ctx.restore();
      // --- camera artefacts
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 0.05;
      ctx.drawImage(NOISE![frame % 4], 0, 0, ctx.canvas.width, ctx.canvas.height);
      ctx.restore();
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(post, 0, 0, ctx.canvas.width, ctx.canvas.height);
      if (frame % 211 < 3) { ctx.globalAlpha = 0.25; ctx.drawImage(ctx.canvas, 0, (frame * 13) % ctx.canvas.height, ctx.canvas.width, 6 * k, 5 * k, (frame * 13) % ctx.canvas.height, ctx.canvas.width, 6 * k); }
      ctx.restore();
      // HUD
      ctx.save(); ctx.scale(k, k);
      ctx.font = "500 7px ui-monospace, Menlo, monospace"; ctx.fillStyle = "rgba(237,237,237,0.9)";
      ctx.fillText(stamp, W - 8 - ctx.measureText(stamp).width, 14);
      const cs = `VEH ${vc}  PED ${pc}${L.crowd ? `  CROWD ${crowd}` : ""}${L.gate ? `  QUEUE ${queue}` : ""}`;
      ctx.fillStyle = "rgba(10,10,11,0.65)"; ctx.fillRect(6, H - 17, ctx.measureText(cs).width + 8, 11); ctx.fillStyle = "#ededed"; ctx.fillText(cs, 10, H - 9);
      ctx.fillStyle = "rgba(237,237,237,0.45)"; const note = "COUNTS ONLY · NO FACE ID"; ctx.fillText(note, W - 8 - ctx.measureText(note).width, H - 9);
      if (Math.floor(time * 1.2) % 2 === 0) { ctx.fillStyle = "#ef5f55"; ctx.beginPath(); ctx.arc(W - 12, 22, 2, 0, 7); ctx.fill(); }
      ctx.restore();
      return { veh: vc, ped: pc, crowd, queue };
    },
  };
}

const KINDS: SceneKind[] = ["intersection", "street", "plaza", "highway", "checkpoint", "intersection"];
export const sceneKindFor = (camId: string): SceneKind => KINDS[hashStr(camId) % KINDS.length];
