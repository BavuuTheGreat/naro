"use client";

import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Panel } from "@/components/app/Panel";
import { useSt } from "@/data/surveillance/i18n";
import { incidentActive } from "@/data/surveillance/sim";
import type { IncidentStatus } from "@/data/surveillance/types";
import { cn } from "@/lib/utils";
import { IncidentDetail } from "./IncidentDetail";
import { useSurv } from "./SurvProvider";
import { IncidentRow } from "./ui";

const FILTERS: (IncidentStatus | "all")[] = ["all", "new", "dispatched", "onscene", "resolved"];

export function IncidentsView() {
  const ts = useSt();
  const reduce = useReducedMotion();
  const { s } = useSurv();
  const [f, setF] = useState<IncidentStatus | "all">("all");
  // Pinned to the newest row on mount so a spawn cannot swap the detail (and close its dialogs).
  const [sel, setSel] = useState<string | null>(() => [...s.incidents].sort((a, b) => b.createdAt - a.createdAt)[0]?.id ?? null);
  const list = s.incidents.filter((i) => f === "all" || i.status === f).sort((a, b) => b.createdAt - a.createdAt);
  const cur = s.incidents.find((i) => i.id === sel) ?? null;
  return (
    <div className="grid gap-3 xl:grid-cols-12">
      <Panel title={ts("s.feed")} className="h-[calc(100vh-6.5rem)] min-h-[520px] xl:col-span-5" bodyClassName="flex min-h-0 flex-col" aside={<span className="tnum font-mono text-[11px] text-dim">{s.incidents.filter(incidentActive).length} open</span>}>
        <div role="group" aria-label="Filter by status" className="flex flex-wrap gap-1 border-b border-line p-2">
          {FILTERS.map((x) => (
            <button key={x} type="button" aria-pressed={f === x} onClick={() => setF(x)}
              className={cn("h-6 border px-2 font-mono text-[10.5px] uppercase tracking-[0.08em] transition-colors duration-150", f === x ? "border-fg/60 bg-surface-2 text-fg" : "border-line text-dim hover:border-line-strong hover:text-fg")}>
              {x === "onscene" ? "on scene" : x} <span className="tnum ml-1 text-dim">{x === "all" ? s.incidents.length : s.incidents.filter((i) => i.status === x).length}</span>
            </button>
          ))}
        </div>
        <ul className="scroll-thin min-h-0 flex-1 overflow-y-auto">
          {list.map((i) => (
            <motion.li key={i.id} layout={!reduce} initial={reduce ? false : { opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.2, ease: "easeOut" }}>
              <IncidentRow i={i} clock={s.clock} selected={cur?.id === i.id} onClick={() => setSel(i.id)} />
            </motion.li>
          ))}
          {list.length === 0 && <li className="p-6 text-center text-[12px] text-dim">No incidents with this status.</li>}
        </ul>
      </Panel>
      <div className="xl:col-span-7">
        {cur ? <IncidentDetail key={cur.id} incident={cur} className="xl:h-[calc(100vh-6.5rem)] xl:min-h-[520px]" /> : <Panel title={ts("s.detail")} className="h-60"><p className="p-6 text-[12px] text-dim">Select an incident.</p></Panel>}
      </div>
    </div>
  );
}
