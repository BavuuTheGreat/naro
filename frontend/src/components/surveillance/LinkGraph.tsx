"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { forceCollide, forceLink, forceManyBody, forceSimulation, forceX, forceY, type Simulation, type SimulationLinkDatum, type SimulationNodeDatum } from "d3-force";
import { select } from "d3-selection";
import { zoom, zoomIdentity, type ZoomBehavior, type ZoomTransform } from "d3-zoom";
import type { Graph, GNode } from "@/data/surveillance/graph";
import type { EntityKind } from "@/data/surveillance/types";
import { cn } from "@/lib/utils";

interface SN extends SimulationNodeDatum { id: string }
type SL = SimulationLinkDatum<SN> & { rel: string };

const R = (n: GNode) => 9 + Math.min(10, n.degree * 1.4);
function Shape({ kind, r, className }: { kind: EntityKind; r: number; className: string }) {
  switch (kind) {
    case "person": return <circle r={r} className={className} />;
    case "vehicle": return <rect x={-r} y={-r * 0.7} width={r * 2} height={r * 1.4} className={className} />;
    case "phone": return <rect x={-r * 0.55} y={-r} width={r * 1.1} height={r * 2} className={className} />;
    case "location": return <rect x={-r * 0.85} y={-r * 0.85} width={r * 1.7} height={r * 1.7} transform="rotate(45)" className={className} />;
    case "event": return <polygon points={`0,${-r * 1.1} ${r * 1.05},${r * 0.8} ${-r * 1.05},${r * 0.8}`} className={className} />;
  }
}

export function LinkGraph({ graph, selectedId, onSelect, highlight, reduced, paused }: { graph: Graph; selectedId: string | null; onSelect: (id: string | null) => void; highlight: Set<string>; reduced: boolean; paused: boolean }) {
  const wrap = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const sim = useRef<Simulation<SN, SL> | null>(null);
  const nodes = useRef<SN[]>([]);
  const [pts, setPts] = useState<Record<string, { x: number; y: number }>>({});
  const [tf, setTf] = useState<ZoomTransform>(zoomIdentity);
  const [hoverLink, setHoverLink] = useState<string | null>(null);
  const [size, setSize] = useState({ w: 800, h: 520 });
  const raf = useRef(0);
  const zref = useRef<ZoomBehavior<SVGSVGElement, unknown> | null>(null);
  const sizeRef = useRef(size);
  const tfRef = useRef(tf);
  const anim = useRef(0);
  useEffect(() => { sizeRef.current = size; tfRef.current = tf; });
  const topology = graph.nodes.map((n) => n.id).join() + graph.links.length;

  useEffect(() => {
    const el = wrap.current; if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // build the simulation once per case topology (labels may change on reveal without a reset)
  useEffect(() => {
    const ns: SN[] = graph.nodes.map((n, i) => ({ id: n.id, x: Math.cos(i) * 12, y: Math.sin(i) * 12 }));
    const ls: SL[] = graph.links.map((l) => ({ source: l.source, target: l.target, rel: l.rel }));
    nodes.current = ns;
    const s = forceSimulation<SN>(ns)
      .force("link", forceLink<SN, SL>(ls).id((d) => d.id).distance(96).strength(0.6))
      .force("charge", forceManyBody().strength(-640))
      .force("x", forceX(0).strength(0.045)).force("y", forceY(0).strength(0.06))
      .force("collide", forceCollide(30));
    sim.current = s;
    const snap = () => setPts(Object.fromEntries(ns.map((n) => [n.id, { x: n.x ?? 0, y: n.y ?? 0 }])));
    const render = () => { cancelAnimationFrame(raf.current); raf.current = requestAnimationFrame(snap); };
    if (reduced) { s.stop(); s.tick(300); raf.current = requestAnimationFrame(snap); } else s.on("tick", render);
    return () => { s.stop(); cancelAnimationFrame(raf.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [topology, reduced]);

  const fit = (instant = false) => {
    const el = svg.current, z = zref.current;
    if (!el || !z || nodes.current.length === 0) return;
    const xs = nodes.current.map((n) => n.x ?? 0), ys = nodes.current.map((n) => n.y ?? 0);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const { w, h } = sizeRef.current;
    const k = Math.max(0.35, Math.min(1.5, (w - 150) / Math.max(1, x1 - x0), (h - 110) / Math.max(1, y1 - y0)));
    const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
    const to = zoomIdentity.translate(w / 2 - (w / 2 + mx) * k, h / 2 - (h / 2 + my) * k).scale(k);
    const from = tfRef.current;
    cancelAnimationFrame(anim.current);
    const t0 = performance.now(), dur = instant || reduced ? 0 : 500;
    const step = (now: number) => {
      const u = dur ? Math.min(1, (now - t0) / dur) : 1, e = 1 - Math.pow(1 - u, 3);
      select(el).call(z.transform, zoomIdentity.translate(from.x + (to.x - from.x) * e, from.y + (to.y - from.y) * e).scale(from.k + (to.k - from.k) * e));
      if (u < 1) anim.current = requestAnimationFrame(step);
    };
    anim.current = requestAnimationFrame(step);
  };
  useEffect(() => {
    const id = setTimeout(() => fit(), reduced ? 80 : 1500);
    return () => { clearTimeout(id); cancelAnimationFrame(anim.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [topology, reduced]);

  useEffect(() => { if (paused) sim.current?.stop(); else if (!reduced) sim.current?.alphaTarget(0).restart(); }, [paused, reduced]);

  useEffect(() => {
    const el = svg.current; if (!el) return;
    const z = zoom<SVGSVGElement, unknown>().scaleExtent([0.35, 3]).filter((e) => e.type === "wheel" || (!(e.target as Element).closest("[data-node]") && !e.ctrlKey && !e.button)).on("zoom", (e) => setTf(e.transform));
    zref.current = z;
    select(el).call(z).on("dblclick.zoom", null);
    return () => { select(el).on(".zoom", null); };
  }, []);

  const pos = (id: string) => pts[id];
  const simNode = (id: string) => nodes.current.find((n) => n.id === id);
  const cx = size.w / 2, cy = size.h / 2;
  const toGraph = (clientX: number, clientY: number) => { const b = svg.current!.getBoundingClientRect(); return [(clientX - b.left - tf.x) / tf.k - cx, (clientY - b.top - tf.y) / tf.k - cy] as const; };
  const nbr = useMemo(() => {
    if (!selectedId) return null;
    const s = new Set([selectedId]);
    graph.links.forEach((l) => { if (l.source === selectedId) s.add(l.target); if (l.target === selectedId) s.add(l.source); });
    return s;
  }, [graph, selectedId]);

  const drag = useRef<{ id: string; moved: boolean } | null>(null);
  return (
    <div ref={wrap} className="absolute inset-0">
      <svg ref={svg} className="h-full w-full cursor-grab touch-none select-none active:cursor-grabbing" role="application" aria-label="Link graph. Drag to pan, scroll to zoom, select a node for details."
        onClick={(e) => { if (e.target === e.currentTarget) onSelect(null); }}>
        <defs>
          <pattern id="gdots" width="24" height="24" patternUnits="userSpaceOnUse" patternTransform={`translate(${tf.x} ${tf.y}) scale(${tf.k})`}><circle cx="1" cy="1" r="0.8" fill="rgba(255,255,255,0.09)" /></pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#gdots)" pointerEvents="none" />
        <g transform={`translate(${tf.x + cx * tf.k} ${tf.y + cy * tf.k}) scale(${tf.k})`}>
          {graph.links.map((l) => {
            const a = pos(l.source), b = pos(l.target); if (!a || !b) return null;
            const on = selectedId !== null && (l.source === selectedId || l.target === selectedId);
            const dim = nbr && !on;
            return (
              <g key={l.id} onPointerEnter={() => setHoverLink(l.id)} onPointerLeave={() => setHoverLink(null)}>
                <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={on ? "#d9822b" : "#ededed"} strokeOpacity={on ? 0.9 : dim ? 0.07 : 0.24} strokeWidth={(on ? 1.4 : 1) / Math.sqrt(tf.k)} strokeDasharray={l.rel === "called" ? "3 3" : undefined} />
                <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="transparent" strokeWidth={9} />
                {(on || hoverLink === l.id) && <text x={(a.x + b.x) / 2} y={(a.y + b.y) / 2 - 3} textAnchor="middle" className="pointer-events-none fill-muted font-mono text-[8px] uppercase tracking-wider [paint-order:stroke]" stroke="#0a0a0b" strokeWidth={3}>{l.rel.replace("_", " ")}</text>}
              </g>
            );
          })}
          {graph.nodes.map((n, i) => {
            const p = pos(n.id); if (!p) return null;
            const sel = n.id === selectedId, hi = highlight.has(n.id), dim = nbr && !nbr.has(n.id) && !hi;
            const r = R(n);
            return (
              <g key={n.id} data-node transform={`translate(${p.x} ${p.y})`} opacity={dim ? 0.28 : 1} className="cursor-pointer outline-none" style={{ transition: "opacity 180ms" }}
                tabIndex={0} role="button" aria-label={`${n.kind} ${n.label}`} aria-pressed={sel}
                onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelect(n.id); } }}
                onPointerDown={(e) => { (e.target as Element).setPointerCapture(e.pointerId); drag.current = { id: n.id, moved: false }; const [gx, gy] = toGraph(e.clientX, e.clientY); const sn = simNode(n.id); if (sn) { sn.fx = gx; sn.fy = gy; } sim.current?.alphaTarget(0.25).restart(); }}
                onPointerMove={(e) => { if (drag.current?.id !== n.id) return; drag.current.moved = true; const [gx, gy] = toGraph(e.clientX, e.clientY); const sn = simNode(n.id); if (sn) { sn.fx = gx; sn.fy = gy; if (reduced) { sn.x = gx; sn.y = gy; setPts((q) => ({ ...q, [n.id]: { x: gx, y: gy } })); } } }}
                onPointerUp={() => { const d = drag.current; drag.current = null; const sn = simNode(n.id); if (sn) { sn.fx = null; sn.fy = null; } sim.current?.alphaTarget(0); if (d && !d.moved) onSelect(n.id); }}>
                <g className="graph-in" style={{ animationDelay: `${i * 28}ms` }}>
                  {(sel || hi) && <circle r={r + 7} fill="none" stroke="#d9822b" strokeOpacity={sel ? 0.9 : 0.55} strokeWidth="1" strokeDasharray={sel ? undefined : "2 2"} />}
                  <Shape kind={n.kind} r={r} className={cn("transition-colors duration-150", sel ? "fill-accent stroke-accent" : n.kind === "event" ? "fill-crit/25 stroke-crit" : n.revealed ? "fill-accent/20 stroke-accent" : "fill-surface-2 stroke-fg/70")} />
                  <text y={r + 11} textAnchor="middle" className="pointer-events-none fill-muted font-mono text-[8.5px] [paint-order:stroke]" stroke="#0a0a0b" strokeWidth={3}>{n.label}</text>
                </g>
              </g>
            );
          })}
        </g>
      </svg>
      <div className="pointer-events-none absolute bottom-2 left-3 flex flex-wrap gap-x-4 gap-y-1 border border-line bg-bg/80 px-2.5 py-1.5 font-mono text-[9.5px] uppercase tracking-[0.08em] text-muted">
        {(["person", "vehicle", "phone", "location", "event"] as const).map((k) => (
          <span key={k} className="flex items-center gap-1.5"><svg width="12" height="12" viewBox="-7 -7 14 14"><Shape kind={k} r={5} className={k === "event" ? "fill-crit/25 stroke-crit" : "fill-surface-2 stroke-fg/70"} /></svg>{k}</span>
        ))}
      </div>
      <div className="absolute bottom-2 right-3 flex gap-1">
        {[["+", 1.3], ["−", 1 / 1.3], ["fit", 0]].map(([l, f]) => (
          <button key={String(l)} type="button" aria-label={l === "fit" ? "Reset view" : l === "+" ? "Zoom in" : "Zoom out"}
            onClick={() => { const el = svg.current, z = zref.current; if (!el || !z) return; if (f === 0) fit(); else select(el).call(z.scaleBy, f as number); }}
            className="h-6 min-w-6 border border-line-strong bg-surface px-1.5 font-mono text-[10px] uppercase text-muted transition-colors hover:text-fg">{l}</button>
        ))}
      </div>
    </div>
  );
}
