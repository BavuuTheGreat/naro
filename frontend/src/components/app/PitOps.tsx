"use client";

import { useMemo } from "react";
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { detectMismatches } from "@/data/detect";
import type { Fleet } from "@/data/sim";
import type { MismatchType, Shipment } from "@/data/types";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { Panel } from "./Panel";

const STATE_CLS: Record<Fleet["state"], string> = { hauling: "bg-ok", loading: "bg-fg", idle: "bg-warn", down: "bg-crit" };
const STATE_LABEL: Record<Fleet["state"], string> = { hauling: "Hauling", loading: "Loading", idle: "Idle", down: "Down" };

const DOWNTIME = [
  { cause: "Hydraulics", h: 6.5 }, { cause: "Tyres", h: 3.2 }, { cause: "Engine", h: 2.4 }, { cause: "Fuel wait", h: 1.6 }, { cause: "Weather", h: 0.9 },
];
const TYPE_LABEL: Record<MismatchType, string> = {
  weight_drift: "Weight drift", wrong_goods: "Wrong goods", no_lot: "No lot", agv_skipped: "AGV skipped", payment_missing: "Pay missing", payment_underpaid: "Underpaid",
};

const axis = { fontSize: 10, fill: "#a1a1aa", fontFamily: "var(--font-jbmono), monospace" };
const tip = { contentStyle: { background: "#17171a", border: "1px solid rgba(255,255,255,.16)", borderRadius: 2, fontSize: 12, color: "#ededed" }, cursor: { fill: "rgba(255,255,255,.04)" }, itemStyle: { color: "#ededed" }, labelStyle: { color: "#a1a1aa" } };

export function PitOpsPanel({ fleet, className }: { fleet: Fleet[]; className?: string }) {
  const { t } = useI18n();
  const counts = (["hauling", "loading", "idle", "down"] as const).map((s) => ({ s, n: fleet.filter((f) => f.state === s).length }));
  return (
    <Panel id="pit" title={t("app.pit")} className={className}
      aside={<span className="font-mono text-[11px] text-dim">Tavan Tolgoi East · 12 haul trucks</span>}>
      <div className="grid gap-px bg-line md:grid-cols-5">
        <div className="bg-surface p-3 md:col-span-3">
          <ul className="grid grid-cols-6 gap-1.5">
            {fleet.map((f) => (
              <li key={f.id} className="border border-line p-1.5">
                <p className="flex items-center justify-between font-mono text-[10.5px] text-muted"><span>{f.id}</span><i className={cn("size-1.5", STATE_CLS[f.state])} aria-hidden /><span className="sr-only">{STATE_LABEL[f.state]}</span></p>
                <div className="mt-1.5 h-1 bg-line" role="img" aria-label={`Fuel ${f.fuelPct}%`}><div className={cn("h-full", f.fuelPct < 20 ? "bg-crit" : "bg-muted")} style={{ width: `${f.fuelPct}%` }} /></div>
                <p className="tnum mt-1 font-mono text-[10px] text-dim">{f.state === "hauling" ? `${f.payloadT} t` : STATE_LABEL[f.state]}</p>
              </li>
            ))}
          </ul>
          <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 font-mono text-[10.5px] uppercase tracking-[0.08em] text-muted">
            {counts.map(({ s, n }) => <li key={s} className="flex items-center gap-1.5"><i className={cn("size-1.5", STATE_CLS[s])} aria-hidden />{STATE_LABEL[s]} <span className="tnum text-fg">{n}</span></li>)}
          </ul>
        </div>
        <div className="bg-surface p-3 md:col-span-2">
          <p className="label-mono mb-2">Downtime by cause, h / 24h</p>
          <div className="h-[132px]">
            <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 300, height: 132 }}>
              <BarChart data={DOWNTIME} layout="vertical" margin={{ left: 0, right: 8, top: 0, bottom: 0 }}>
                <XAxis type="number" hide />
                <YAxis type="category" dataKey="cause" width={76} tick={axis} axisLine={false} tickLine={false} />
                <Tooltip {...tip} />
                <Bar dataKey="h" fill="#a1a1aa" barSize={9} radius={0} isAnimationActive={false}>
                  <Cell fill="#d9822b" />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </Panel>
  );
}

export function MismatchChart({ shipments, className }: { shipments: Shipment[]; className?: string }) {
  const { t } = useI18n();
  const data = useMemo(() => {
    const c = new Map<MismatchType, number>();
    shipments.forEach((s) => detectMismatches(s).forEach((m) => c.set(m.type, (c.get(m.type) ?? 0) + 1)));
    return (Object.keys(TYPE_LABEL) as MismatchType[]).map((k) => ({ type: TYPE_LABEL[k], n: c.get(k) ?? 0 }));
  }, [shipments]);
  return (
    <Panel id="mismatches" title={t("app.mismatches")} className={className} aside={<span className="font-mono text-[11px] text-dim">tolerance 2.0%</span>}>
      <div className="h-[196px] p-3">
        <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 300, height: 170 }}>
          <BarChart data={data} layout="vertical" margin={{ left: 0, right: 12, top: 0, bottom: 0 }}>
            <XAxis type="number" hide allowDecimals={false} />
            <YAxis type="category" dataKey="type" width={92} tick={axis} axisLine={false} tickLine={false} />
            <Tooltip {...tip} />
            <Bar dataKey="n" fill="#ef5f55" barSize={9} radius={0} isAnimationActive={false} label={{ position: "right", fill: "#ededed", fontSize: 10, fontFamily: "var(--font-jbmono), monospace" }} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Panel>
  );
}
