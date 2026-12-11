"use client";

import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Send, X } from "lucide-react";
import { Panel } from "@/components/app/Panel";
import { useSt } from "@/data/surveillance/i18n";
import { INCIDENT_TEXT, districtName } from "@/data/surveillance/seed";
import { nearestUnits } from "@/data/surveillance/sim";
import type { Incident } from "@/data/surveillance/types";
import { cn } from "@/lib/utils";
import { CameraFeed } from "./CameraFeed";
import { ReasonDialog } from "./ReasonDialog";
import { useSurv } from "./SurvProvider";
import { SEV_LABEL, SEV_TEXT, StatusChip, hhmm } from "./ui";
import { sceneKindFor } from "./scene";

const UNIT_NAME = { patrol: "Patrol", ambulance: "Ambulance", fire: "Fire engine", rescue: "Rescue" } as const;

export function IncidentDetail({ incident: i, onClose, compact, className }: { incident: Incident; onClose?: () => void; compact?: boolean; className?: string }) {
  const ts = useSt();
  const reduce = useReducedMotion();
  const { s, dispatchUnit, paused } = useSurv();
  const [pick, setPick] = useState<string | null>(null);
  const near = nearestUnits(s, i, 4);
  const open = i.status !== "resolved";
  return (
    <Panel title={`${ts("s.detail")} · ${i.id}`} className={className} bodyClassName="scroll-thin overflow-y-auto"
      aside={onClose && <button type="button" onClick={onClose} aria-label="Close" className="text-dim transition-colors hover:text-fg"><X className="size-4" /></button>}>
      <div className="space-y-4 p-3">
        <div>
          <p className="flex items-center gap-2"><span className="text-[15px] font-medium tracking-[-0.01em]">{INCIDENT_TEXT[i.type]}</span><StatusChip status={i.status} /></p>
          <p className="mt-1 font-mono text-[11px] text-dim">{i.place} · {districtName(i.district)} · <span className={SEV_TEXT[i.severity]}>{SEV_LABEL[i.severity]}</span> · {hhmm(i.createdAt)}</p>
          <p className="mt-2 font-mono text-[10.5px] uppercase tracking-[0.08em] text-dim">Detected near scene: {i.detect.vehicles} veh · crowd ~{i.detect.crowd}</p>
        </div>

        <section aria-label={ts("s.timeline")}>
          <h3 className="label-mono mb-2">{ts("s.timeline")}</h3>
          <ol className="relative space-y-2.5 border-l border-line-strong pl-4">
            <AnimatePresence initial={false}>
              {i.timeline.map((e, k) => (
                <motion.li key={`${e.kind}-${k}`} initial={reduce ? false : { opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.2 }} className="relative text-[12.5px]">
                  <i className={cn("absolute -left-[21px] top-1.5 size-2 border border-line-strong bg-surface", e.kind === "dispatched" && "border-accent bg-accent", e.kind === "arrived" && "border-ok bg-ok", e.kind === "resolved" && "border-dim bg-dim", e.kind === "created" && "border-crit bg-crit")} />
                  <span className="tnum mr-2 font-mono text-[11px] text-dim">{hhmm(e.t)}</span><span className="text-muted">{e.text}</span>
                </motion.li>
              ))}
            </AnimatePresence>
          </ol>
        </section>

        {open && (
          <section aria-label={ts("s.nearest")}>
            <h3 className="label-mono mb-2">{ts("s.nearest")}</h3>
            {near.length === 0 ? <p className="text-[12px] text-dim">No unit available.</p> : (
              <ul className="divide-y divide-line border border-line">
                {near.map(({ unit, km, etaMin }) => (
                  <li key={unit.id} className="flex items-center gap-3 px-2.5 py-1.5">
                    <span className="w-9 font-mono text-[12px] text-fg">{unit.id}</span>
                    <span className="flex-1 text-[12px] text-muted">{UNIT_NAME[unit.kind]}<span className="tnum ml-2 font-mono text-[11px] text-dim">{km.toFixed(1)} km · ETA {etaMin}m</span></span>
                    <button type="button" onClick={() => setPick(unit.id)} className="flex h-6 items-center gap-1 border border-accent/60 px-2 font-mono text-[10px] uppercase tracking-[0.08em] text-accent transition-colors duration-150 hover:bg-accent hover:text-accent-ink">
                      <Send className="size-3" aria-hidden />{ts("s.dispatch")}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {i.units.length > 0 && <p className="mt-1.5 font-mono text-[10.5px] text-dim">Assigned: {i.units.join(", ")}</p>}
          </section>
        )}

        {!compact || i.cameras.length > 0 ? (
          <section aria-label={ts("s.clips")}>
            <h3 className="label-mono mb-2">{ts("s.clips")}</h3>
            <ul className="grid grid-cols-2 gap-2">
              {i.cameras.slice(0, 2).map((c, k) => (
                <li key={c} className="border border-line">
                  <CameraFeed camId={c} scale={0.75} frozen={paused} kind={sceneKindFor(c)} rec={false} />
                  <p className="flex justify-between px-2 py-1 font-mono text-[10px] text-dim"><span>{c}</span><span>clip −00:{String(18 + k * 14).padStart(2, "0")}</span></p>
                </li>
              ))}
              {i.cameras.length === 0 && <li className="col-span-2 text-[12px] text-dim">No camera in range.</li>}
            </ul>
          </section>
        ) : null}
      </div>
      <ReasonDialog open={!!pick} title={`${ts("s.dispatch")} ${pick ?? ""} → ${i.id}`} confirm={ts("s.dispatch")} lead="Dispatch needs a stated reason. It is recorded in the audit log with your name and the time." label="Reason"
        onConfirm={(reason) => (pick ? dispatchUnit(i.id, pick, reason) : "No unit.")} onClose={() => setPick(null)} />
    </Panel>
  );
}
