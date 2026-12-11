"use client";

import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { Panel } from "@/components/app/Panel";
import { Sparkline } from "@/components/app/Kpis";
import { useSt, type SKey } from "@/data/surveillance/i18n";
import { activeSos, avgResponse, incidentActive } from "@/data/surveillance/sim";
import { cn } from "@/lib/utils";
import { OpsMap } from "./OpsMap";
import { useSurv } from "./SurvProvider";
import { IncidentRow } from "./ui";
import { IncidentDetail } from "./IncidentDetail";

export function OverviewView() {
  const ts = useSt();
  const reduce = useReducedMotion();
  const { s } = useSurv();
  const [sel, setSel] = useState<string | null>(null);
  const last = (a: number[]) => a[a.length - 1];
  const online = s.cameras.filter((c) => c.online).length;
  const tiles: { k: SKey; value: string; unit?: string; series: number[]; tone: "muted" | "accent" | "crit"; goodWhenUp: boolean }[] = [
    { k: "s.k.active", value: String(s.incidents.filter(incidentActive).length), series: s.series.incidents, tone: "accent", goodWhenUp: false },
    { k: "s.k.resp", value: avgResponse(s).toFixed(1), unit: "min", series: s.series.response, tone: "muted", goodWhenUp: false },
    { k: "s.k.cams", value: ((online / s.cameras.length) * 100).toFixed(1), unit: "%", series: s.series.cameras, tone: "muted", goodWhenUp: true },
    { k: "s.k.cases", value: String(last(s.series.cases)), series: s.series.cases, tone: "muted", goodWhenUp: false },
    { k: "s.k.sos", value: String(activeSos(s).length), series: s.series.sos, tone: "crit", goodWhenUp: false },
  ];
  const feed = [...s.incidents].sort((a, b) => (a.status === "resolved" ? 1 : 0) - (b.status === "resolved" ? 1 : 0) || b.severity - a.severity || b.createdAt - a.createdAt);
  const inc = s.incidents.find((i) => i.id === sel) ?? null;
  return (
    <div className="space-y-3">
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        {tiles.map((tile, i) => {
          const delta = last(tile.series) - tile.series[tile.series.length - 7];
          const up = delta >= 0, good = up === tile.goodWhenUp;
          return (
            <motion.li key={tile.k} initial={reduce ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2, ease: "easeOut", delay: i * 0.04 }}
              className="ticks border border-line bg-surface p-3 transition-colors duration-150 hover:border-line-strong">
              <p className="label-mono truncate">{ts(tile.k)}</p>
              <p className="mt-2 flex items-baseline gap-1.5">
                <span className="tnum text-[26px] font-semibold leading-none tracking-[-0.03em]">{tile.value}</span>
                {tile.unit && <span className="font-mono text-xs text-dim">{tile.unit}</span>}
                <span className={cn("tnum ml-auto flex items-center font-mono text-[11px]", Math.abs(delta) < 0.05 ? "text-dim" : good ? "text-ok" : "text-warn")}>
                  {up ? <ArrowUpRight className="size-3" aria-hidden /> : <ArrowDownRight className="size-3" aria-hidden />}{Math.abs(delta).toFixed(Math.abs(delta) < 10 ? 1 : 0)}
                </span>
              </p>
              <div className="mt-2"><Sparkline values={tile.series} tone={tile.tone} /></div>
            </motion.li>
          );
        })}
      </ul>
      <div className="grid gap-3 xl:grid-cols-12">
        <OpsMap className="h-[calc(100vh-17rem)] min-h-[520px] xl:col-span-8" selectedId={sel} onSelect={setSel} />
        <div className="flex h-[calc(100vh-17rem)] min-h-[520px] flex-col gap-3 xl:col-span-4">
          {inc ? (
            <IncidentDetail incident={inc} compact onClose={() => setSel(null)} className="min-h-0 flex-1" />
          ) : (
            <Panel title={ts("s.feed")} className="min-h-0 flex-1" bodyClassName="flex min-h-0 flex-col" aside={<span className="tnum font-mono text-[11px] text-dim">{s.incidents.filter(incidentActive).length}</span>}>
              <ul className="scroll-thin min-h-0 flex-1 overflow-y-auto">
                {feed.map((i) => (
                  <motion.li key={i.id} layout={!reduce} initial={reduce ? false : { opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.2, ease: "easeOut" }}>
                    <IncidentRow i={i} clock={s.clock} selected={false} onClick={() => setSel(i.id)} />
                  </motion.li>
                ))}
              </ul>
            </Panel>
          )}
          {!inc && <UnitsPanel />}
        </div>
      </div>
    </div>
  );
}

const KINDS = [["patrol", "Patrol"], ["ambulance", "Ambulance"], ["fire", "Fire"]] as const;
function UnitsPanel() {
  const ts = useSt();
  const { s } = useSurv();
  return (
    <Panel title={ts("s.units")} className="shrink-0" bodyClassName="divide-y divide-line">
      {KINDS.map(([k, label]) => {
        const us = s.units.filter((u) => u.kind === k);
        const n = (st: string) => us.filter((u) => u.status === st).length;
        const busy = n("enroute") + n("onscene");
        return (
          <div key={k} className="flex items-center gap-3 px-3 py-2">
            <span className="w-20 text-[12.5px] text-muted">{label}</span>
            <div className="flex h-1.5 flex-1 gap-px" aria-hidden>
              {us.map((u) => <i key={u.id} className={cn("flex-1 transition-colors duration-300", u.status === "available" ? "bg-fg/25" : u.status === "returning" ? "bg-fg/50" : "bg-accent")} />)}
            </div>
            <span className="tnum w-32 whitespace-nowrap text-right font-mono text-[10.5px] text-dim"><b className="font-medium text-fg">{busy}</b> busy · {n("available") + n("returning")} free</span>
          </div>
        );
      })}
    </Panel>
  );
}
