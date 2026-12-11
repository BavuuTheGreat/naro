"use client";

import { useFocusTrap } from "@/components/common/useFocusTrap";
import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Expand, X } from "lucide-react";
import { Panel } from "@/components/app/Panel";
import { useSt } from "@/data/surveillance/i18n";
import { INCIDENT_TEXT } from "@/data/surveillance/seed";
import { CameraFeed } from "./CameraFeed";
import { useSurv } from "./SurvProvider";
import type { Counts, SceneKind } from "./scene";

const FEEDS: { id: string; name: string; kind: SceneKind }[] = [
  { id: "CAM-UB-012", name: "Peace Ave / Narnii rd", kind: "intersection" },
  { id: "CAM-UB-014", name: "Central square", kind: "plaza" },
  { id: "CAM-UB-019", name: "Bus terminal frontage", kind: "street" },
  { id: "CAM-UB-023", name: "East market gate", kind: "plaza" },
  { id: "CAM-UB-027", name: "Ring road north", kind: "highway" },
  { id: "CAM-UB-031", name: "Zaisan junction", kind: "intersection" },
  { id: "CAM-GSH-02", name: "Gashuunsukhait border gate", kind: "checkpoint" },
  { id: "CAM-UB-036", name: "Airport road", kind: "highway" },
  { id: "CAM-UB-041", name: "Khan-Uul school zone", kind: "street" },
];
const ZERO: Counts = { veh: 0, ped: 0, crowd: 0, queue: 0 };

export function CamerasView() {
  const ts = useSt();
  const reduce = useReducedMotion();
  const { paused, s } = useSurv();
  const [open, setOpen] = useState<string | null>(null);
  const counts = useRef<Record<string, Counts>>({});
  const [totals, setTotals] = useState(ZERO);
  const report = useCallback((id: string) => (c: Counts) => { counts.current[id] = c; }, []);
  useEffect(() => {
    const id = setInterval(() => setTotals(Object.values(counts.current).reduce((a, c) => ({ veh: a.veh + c.veh, ped: a.ped + c.ped, crowd: a.crowd + c.crowd, queue: a.queue + c.queue }), ZERO)), 800);
    return () => clearInterval(id);
  }, []);
  const feed = FEEDS.find((f) => f.id === open);
  return (
    <div className="space-y-3">
      <Panel title={ts("s.cameras")} aside={
        <span className="tnum flex gap-4 font-mono text-[11px] text-dim">
          <span>VEH <b className="font-medium text-fg">{totals.veh}</b></span><span>PED <b className="font-medium text-fg">{totals.ped}</b></span><span>CROWD <b className="font-medium text-accent">{totals.crowd}</b></span>
        </span>}>
        <ul className="grid gap-px bg-line sm:grid-cols-2 xl:grid-cols-3">
          {FEEDS.map((f, i) => (
            <motion.li key={f.id} initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.25, delay: i * 0.04 }} className="group relative bg-surface">
              <button type="button" onClick={() => setOpen(f.id)} aria-label={`Expand ${f.id}, ${f.name}`} className="block w-full text-left">
                <CameraFeed camId={f.id} name={f.name} kind={f.kind} frozen={paused} onCounts={report(f.id)} />
                <span className="absolute bottom-6 right-2 flex size-6 items-center justify-center border border-line-strong bg-bg/80 text-muted opacity-0 transition-opacity duration-150 group-hover:opacity-100"><Expand className="size-3" aria-hidden /></span>
              </button>
            </motion.li>
          ))}
        </ul>
      </Panel>
      <p className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-dim">Synthetic scenes. Detection reports vehicle, pedestrian and crowd counts only. No face or identity recognition.</p>
      <AnimatePresence>
        {feed && (
          <motion.div key="exp" role="dialog" aria-modal="true" aria-label={`${feed.id} expanded`} className="fixed inset-0 z-50 flex items-center justify-center bg-bg/85 p-4 backdrop-blur-sm"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} onClick={() => setOpen(null)}>
            <Expanded id={feed.id} name={feed.name} kind={feed.kind} paused={paused} clock={s.clock} onClose={() => setOpen(null)} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Expanded({ id, name, kind, paused, onClose }: { id: string; name: string; kind: SceneKind; paused: boolean; clock: number; onClose: () => void }) {
  const [c, setC] = useState(ZERO);
  const closeRef = useRef<HTMLButtonElement>(null);
  const { s } = useSurv();
  const box = useRef<HTMLDivElement>(null);
  useFocusTrap(box, onClose); // keeps onClose in a ref, so the inline callback no longer re-runs effects each tick
  useEffect(() => { closeRef.current?.focus(); }, []);
  const near = s.incidents.filter((i) => i.cameras.includes(id));
  return (
    <motion.div ref={box} initial={{ scale: 0.98, y: 6 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.98 }} transition={{ duration: 0.2, ease: "easeOut" }}
      onClick={(e) => e.stopPropagation()} className="ticks grid w-full max-w-6xl border border-line-strong bg-surface lg:grid-cols-[1fr_260px]">
      <CameraFeed camId={id} name={name} kind={kind} scale={2} fps={30} frozen={paused} onCounts={setC} />
      <div className="flex flex-col border-l border-line">
        <div className="flex h-9 items-center justify-between border-b border-line px-3">
          <span className="label-mono text-fg">{id}</span>
          <button ref={closeRef} type="button" onClick={onClose} aria-label="Close" className="text-dim transition-colors hover:text-fg"><X className="size-4" /></button>
        </div>
        <div className="space-y-4 p-3">
          <p className="text-[13px] text-muted">{name}</p>
          <dl className="grid grid-cols-2 gap-px bg-line font-mono text-[10.5px] uppercase tracking-[0.08em] text-dim">
            {([["Vehicles", c.veh], ["Pedestrians", c.ped], ["Crowd", c.crowd], ["Queue", c.queue]] as const).map(([k, v]) => (
              <div key={k} className="bg-surface p-2"><dt>{k}</dt><dd className="tnum mt-1 text-[22px] font-semibold normal-case tracking-[-0.03em] text-fg">{v}</dd></div>
            ))}
          </dl>
          <div>
            <p className="label-mono mb-1.5">Linked incidents</p>
            {near.length === 0 ? <p className="text-[12px] text-dim">None in range.</p> : near.map((i) => <p key={i.id} className="border-t border-line py-1.5 font-mono text-[11px] text-muted">{i.id} · {INCIDENT_TEXT[i.type]}</p>)}
          </div>
          <p className="text-[11px] leading-snug text-dim">Counts only. The model has no face or identity recognition.</p>
        </div>
      </div>
    </motion.div>
  );
}
