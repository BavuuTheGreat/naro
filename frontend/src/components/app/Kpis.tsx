"use client";

import { motion, useReducedMotion } from "framer-motion";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import type { Sim } from "@/data/sim";
import { useI18n, type Key } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export function Sparkline({ values, tone = "muted" }: { values: number[]; tone?: "muted" | "accent" | "crit" }) {
  const w = 120, h = 32;
  const min = Math.min(...values), max = Math.max(...values), span = max - min || 1;
  const pts = values.map((v, i) => [(i / (values.length - 1)) * w, h - 3 - ((v - min) / span) * (h - 8)] as const);
  const line = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
  const color = tone === "accent" ? "var(--accent)" : tone === "crit" ? "var(--crit)" : "#a1a1aa";
  const [lx, ly] = pts[pts.length - 1];
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-8 w-full" preserveAspectRatio="none" aria-hidden>
      <path d={`${line} L${w} ${h} L0 ${h} Z`} fill={color} fillOpacity="0.08" />
      <path d={line} fill="none" stroke={color} strokeWidth="1.25" vectorEffect="non-scaling-stroke" />
      <circle cx={lx} cy={ly} r="1.8" fill={color} />
    </svg>
  );
}

interface Tile { k: Key; value: string; unit?: string; series: number[]; tone: "muted" | "accent" | "crit"; goodWhenUp: boolean }

export function Kpis({ sim }: { sim: Sim }) {
  const { t } = useI18n();
  const reduce = useReducedMotion();
  const { series: s } = sim;
  const last = <T,>(a: T[]) => a[a.length - 1];
  const tiles: Tile[] = [
    { k: "kpi.active", value: String(last(s.active)), series: s.active, tone: "muted", goodWhenUp: true },
    { k: "kpi.open", value: String(last(s.mismatches)), series: s.mismatches, tone: "crit", goodWhenUp: false },
    { k: "kpi.tonnes", value: Math.round(last(s.tonnes) * 2.2).toLocaleString("en-US"), unit: "t", series: s.tonnes, tone: "muted", goodWhenUp: true },
    { k: "kpi.exposure", value: `$${Math.round(last(s.exposure))}k`, series: s.exposure, tone: "accent", goodWhenUp: false },
    { k: "kpi.avail", value: last(s.avail).toFixed(1), unit: "%", series: s.avail, tone: "muted", goodWhenUp: true },
    { k: "kpi.fuel", value: last(s.fuel).toFixed(2), series: s.fuel, tone: "muted", goodWhenUp: false },
  ];
  return (
    <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
      {tiles.map((tile, i) => {
        const delta = last(tile.series) - tile.series[tile.series.length - 7];
        const up = delta >= 0;
        const good = up === tile.goodWhenUp;
        return (
          <motion.li
            key={tile.k}
            initial={reduce ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, ease: "easeOut", delay: i * 0.04 }}
            className="ticks border border-line bg-surface p-3 transition-colors duration-150 hover:border-line-strong"
          >
            <p className="label-mono truncate">{t(tile.k)}</p>
            <p className="mt-2 flex items-baseline gap-1.5">
              <span className="tnum text-[26px] font-semibold leading-none tracking-[-0.03em]">{tile.value}</span>
              {tile.unit && <span className="font-mono text-xs text-dim">{tile.unit}</span>}
              <span className={cn("tnum ml-auto flex items-center font-mono text-[11px]", good ? "text-ok" : "text-warn")} aria-label={`${up ? "up" : "down"} ${Math.abs(delta).toFixed(1)} over last 7 samples`}>
                {up ? <ArrowUpRight className="size-3" aria-hidden /> : <ArrowDownRight className="size-3" aria-hidden />}
                {Math.abs(delta) < 10 ? Math.abs(delta).toFixed(1) : Math.round(Math.abs(delta))}
              </span>
            </p>
            <div className="mt-2"><Sparkline values={tile.series} tone={tile.tone} /></div>
          </motion.li>
        );
      })}
    </ul>
  );
}
