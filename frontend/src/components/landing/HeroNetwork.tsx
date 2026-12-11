"use client";

import { useEffect } from "react";
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from "framer-motion";
import { AIMAGS, MONGOLIA_BBOX, MONGOLIA_OUTLINE } from "@/data/geo/mongolia";
import { LINKS, NODES, FREIGHT, type NetNode } from "@/data/geo/network";
import { makeProjection, ringToPath, scatterInRing, snapToRing, type Pt } from "@/lib/geo";
import { useI18n } from "@/lib/i18n";

const W = 1000;
const PAD = 40;
const proj = makeProjection(MONGOLIA_BBOX, W - PAD * 2);
const toXY = (p: Pt): Pt => { const [x, y] = proj.project(p[0], p[1]); return [x + PAD, y + PAD]; };
const H = proj.height + PAD * 2;

const outlineXY = MONGOLIA_OUTLINE.map(toXY);
const OUTLINE_D = ringToPath(outlineXY);
const AIMAG_D = AIMAGS.map((a) => ringToPath(a.ring.map(toXY)));
const GRATICULE: string[] = [];
for (let lng = 85; lng <= 125; lng += 5) { const a = toXY([lng, 53]), b = toXY([lng, 40]); GRATICULE.push(`M${a[0].toFixed(0)} ${a[1].toFixed(0)}L${b[0].toFixed(0)} ${b[1].toFixed(0)}`); }
for (let lat = 40; lat <= 53; lat += 2) { const a = toXY([84, lat]), b = toXY([126, lat]); GRATICULE.push(`M${a[0].toFixed(0)} ${a[1].toFixed(0)}L${b[0].toFixed(0)} ${b[1].toFixed(0)}`); }

const NODE_XY = new Map<string, Pt>(
  NODES.map((n) => [n.id, n.kind === "border" ? snapToRing(toXY(n.at), outlineXY) : toXY(n.at)]),
);
// Rural sum centres: seeded scatter so SSR and client render identically.
const SUMS = scatterInRing(outlineXY, 90, 20260, 24);

function curve(a: Pt, b: Pt, bend = 0.1): string {
  const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
  const dx = b[0] - a[0], dy = b[1] - a[1];
  return `M${a[0].toFixed(1)} ${a[1].toFixed(1)}Q${(mx - dy * bend).toFixed(1)} ${(my + dx * bend).toFixed(1)} ${b[0].toFixed(1)} ${b[1].toFixed(1)}`;
}
const EDGES = LINKS.map(([a, b], i) => ({
  key: `${a}|${b}`,
  d: curve(NODE_XY.get(a)!, NODE_XY.get(b)!, i % 2 ? 0.09 : -0.09),
  freight: FREIGHT.has(`${a}|${b}`),
}));

function Marker({ n, xy, i, reduce }: { n: NetNode; xy: Pt; i: number; reduce: boolean | null }) {
  const [x, y] = xy;
  const delay = reduce ? 0 : 1.2 + i * 0.045;
  const common = { initial: reduce ? false : { opacity: 0, scale: 0.2 }, animate: { opacity: 1, scale: 1 }, transition: { duration: 0.35, ease: "easeOut" as const, delay } };
  return (
    <motion.g {...common} style={{ transformBox: "fill-box", transformOrigin: "center" }}>
      {n.kind === "hub" && (<>
        <circle cx={x} cy={y} r="7" fill="none" stroke="var(--accent)" strokeWidth="0.8" className={reduce ? "" : "sv-ping"} />
        <circle cx={x} cy={y} r="14" fill="none" stroke="var(--accent)" strokeWidth="0.5" strokeOpacity="0.5" />
        <circle cx={x} cy={y} r="3.6" fill="var(--accent)" />
      </>)}
      {n.kind === "city" && <circle cx={x} cy={y} r="3" fill="var(--bg)" stroke="#ededed" strokeWidth="1.2" />}
      {n.kind === "mine" && <rect x={x - 3} y={y - 3} width="6" height="6" transform={`rotate(45 ${x} ${y})`} fill="var(--accent)" />}
      {n.kind === "border" && (<>
        <rect x={x - 3.2} y={y - 3.2} width="6.4" height="6.4" fill="var(--bg)" stroke="var(--accent)" strokeWidth="1.1" />
        <rect x={x - 1} y={y - 1} width="2" height="2" fill="var(--accent)" />
      </>)}
    </motion.g>
  );
}

export function HeroNetwork() {
  const { t } = useI18n();
  const reduce = useReducedMotion();
  const mx = useMotionValue(0), my = useMotionValue(0);
  const sx = useSpring(mx, { stiffness: 40, damping: 18 }), sy = useSpring(my, { stiffness: 40, damping: 18 });
  // parallax: background layer drifts opposite to, and slower than, the map layer
  const bgS = { x: useTransform(sx, (n) => n * -5), y: useTransform(sy, (n) => n * -3) };
  const fgS = { x: useTransform(sx, (n) => n * 10), y: useTransform(sy, (n) => n * 6) };

  useEffect(() => {
    if (reduce || !window.matchMedia("(pointer: fine)").matches) return;
    const on = (e: PointerEvent) => { mx.set((e.clientX / window.innerWidth - 0.5) * 2); my.set((e.clientY / window.innerHeight - 0.5) * 2); };
    window.addEventListener("pointermove", on, { passive: true });
    return () => window.removeEventListener("pointermove", on);
  }, [reduce, mx, my]);

  const draw = (delay: number, dur = 1.6) => (reduce ? {} : { initial: { pathLength: 0 }, animate: { pathLength: 1 }, transition: { duration: dur, ease: "easeInOut" as const, delay } });
  const fade = (delay: number) => (reduce ? {} : { initial: { opacity: 0 }, animate: { opacity: 1 }, transition: { duration: 0.8, delay } });
  const counts = { nodes: NODES.length + SUMS.length, links: LINKS.length };

  return (
    <div className="relative w-full select-none" style={{ aspectRatio: `${W} / ${H}` }}>
      <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 size-full overflow-visible" role="img" aria-label="Map of Mongolia with a network linking cities, mines, border posts and rural sum centres">
        <defs>
          <pattern id="dots" width="9" height="9" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="0.7" fill="#fff" fillOpacity="0.24" /></pattern>
          <radialGradient id="grat-fade"><stop offset="0.35" stopColor="#fff" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></radialGradient>
          <mask id="grat-mask" maskUnits="userSpaceOnUse" x="-200" y="-200" width={W + 400} height={H + 400}><ellipse cx={W / 2} cy={H / 2} rx={W * 0.62} ry={H * 0.8} fill="url(#grat-fade)" /></mask>
          <clipPath id="mn-clip"><path d={OUTLINE_D} /></clipPath>
          <filter id="glow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3.2" /></filter>
          <radialGradient id="ub-halo"><stop offset="0" stopColor="var(--accent)" stopOpacity="0.28" /><stop offset="1" stopColor="var(--accent)" stopOpacity="0" /></radialGradient>
        </defs>

        {/* layer 1: graticule, slowest parallax */}
        <motion.g style={reduce ? undefined : bgS}>
          <motion.path d={GRATICULE.join("")} mask="url(#grat-mask)" fill="none" stroke="#fff" strokeOpacity="0.09" strokeWidth="0.6" {...fade(0.2)} />
        </motion.g>

        {/* layer 2: land, boundaries, network */}
        <motion.g style={reduce ? undefined : fgS}>
          <g clipPath="url(#mn-clip)">
            <motion.rect x="0" y="0" width={W} height={H} fill="url(#dots)" {...fade(0.4)} />
            <rect x="0" y="0" width={W} height={H} fill="#fff" fillOpacity="0.018" />
            {AIMAG_D.map((d, i) => (
              <motion.path key={i} d={d} fill="none" stroke="#fff" strokeOpacity="0.16" strokeWidth="0.6" strokeLinejoin="round" {...fade(0.6 + (i % 8) * 0.08)} />
            ))}
            <circle cx={NODE_XY.get("ub")![0]} cy={NODE_XY.get("ub")![1]} r="90" fill="url(#ub-halo)" />
          </g>
          <motion.path d={OUTLINE_D} fill="none" stroke="#ededed" strokeOpacity="0.75" strokeWidth="1.1" strokeLinejoin="round" {...draw(0, 2.4)} />

          {/* glow copy of freight lanes */}
          <g filter="url(#glow)" opacity="0.7">
            {EDGES.filter((e) => e.freight).map((e) => <path key={e.key} d={e.d} fill="none" stroke="var(--accent)" strokeWidth="2" />)}
          </g>
          {EDGES.map((e, i) => (
            <motion.path key={e.key} d={e.d} fill="none" stroke={e.freight ? "var(--accent)" : "#ededed"} strokeOpacity={e.freight ? 1 : 0.4} strokeWidth={e.freight ? 1.1 : 0.7} strokeDasharray={e.freight ? undefined : "2 3"} {...draw(1 + i * 0.05, 1.2)} />
          ))}

          {SUMS.map((p, i) => (
            <motion.circle key={i} cx={p[0]} cy={p[1]} r="1.5" fill="#ededed" fillOpacity="0.6" {...fade(1.6 + (i % 20) * 0.04)} />
          ))}

          {/* travelling data pulses (SMIL; skipped for reduced motion) */}
          {!reduce && EDGES.map((e, i) => (
            <circle key={e.key} r={e.freight ? 2.2 : 1.5} fill={e.freight ? "var(--accent)" : "#fff"} opacity="0">
              <animateMotion dur={`${5 + (i % 7)}s`} begin={`${3 + (i % 9) * 0.7}s`} repeatCount="indefinite" path={e.d} />
              <animate attributeName="opacity" values="0;1;1;0" keyTimes="0;0.1;0.9;1" dur={`${5 + (i % 7)}s`} begin={`${3 + (i % 9) * 0.7}s`} repeatCount="indefinite" />
            </circle>
          ))}

          {NODES.map((n, i) => <Marker key={n.id} n={n} xy={NODE_XY.get(n.id)!} i={i} reduce={reduce} />)}

          {/* labels */}
          {NODES.filter((n) => n.label).map((n, i) => {
            const [x, y] = NODE_XY.get(n.id)!;
            const [dx, dy] = n.off ?? [20, -16];
            const left = dx < 0;
            return (
              <motion.g key={n.id} {...fade(2.4 + i * 0.1)}>
                <line x1={x} y1={y} x2={x + dx * 0.8} y2={y + dy * 0.9} stroke="#fff" strokeOpacity="0.35" strokeWidth="0.6" />
                <text x={x + dx} y={y + dy + (dy > 0 ? 6 : 0)} textAnchor={left ? "end" : "start"} fontSize="10" letterSpacing="0.9" fill={n.kind === "hub" ? "#ededed" : "#a1a1aa"} fontFamily="var(--font-jbmono), monospace">{n.name.toUpperCase()}</text>
              </motion.g>
            );
          })}
        </motion.g>
      </svg>

      {/* readout + legend */}
      <div className="pointer-events-none absolute -bottom-2 left-0 right-0 flex flex-wrap items-end justify-between gap-x-6 gap-y-2 font-mono text-[10px] uppercase tracking-[0.08em] text-dim">
        <ul className="flex flex-wrap gap-x-5 gap-y-1">
          <li className="flex items-center gap-2"><i className="inline-block size-2 rounded-full border border-fg/80" />{t("map.city")}</li>
          <li className="flex items-center gap-2"><i className="inline-block size-1.5 rotate-45 bg-accent" />{t("map.mine")}</li>
          <li className="flex items-center gap-2"><i className="inline-block size-2 border border-accent" />{t("map.border")}</li>
          <li className="flex items-center gap-2"><i className="inline-block size-1 rounded-full bg-fg/60" />{t("map.sum")}</li>
        </ul>
        <p className="tnum hidden sm:block">{counts.nodes} NODES / {counts.links} LINKS / 22 ADMIN-1</p>
      </div>
    </div>
  );
}
