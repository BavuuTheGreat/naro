"use client";

import { useEffect, useMemo, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Eye, EyeOff, Lock, ShieldCheck } from "lucide-react";
import { Panel } from "@/components/app/Panel";
import { CASES, findCase } from "@/data/surveillance/cases";
import { buildGraph, isSensitive, maskLabel, maskProps, neighbours, revealKey } from "@/data/surveillance/graph";
import { useSt } from "@/data/surveillance/i18n";
import { MIN_PURPOSE } from "@/data/surveillance/sim";
import type { CaseFile, Entity } from "@/data/surveillance/types";
import { cn } from "@/lib/utils";
import { LinkGraph } from "./LinkGraph";
import { ReasonDialog } from "./ReasonDialog";
import { useSurv } from "./SurvProvider";
import { hhmm } from "./ui";

export function InvestigationView() {
  const ts = useSt();
  const { s, openCase } = useSurv();
  const [active, setActive] = useState<string | null>(null);
  const [gate, setGate] = useState<string | null>(null); // prefilled case id, "" = blank
  const c = active ? findCase(active) : undefined;
  const allowed = c && s.access[c.id];
  return (
    <>
      {c && allowed ? <Workspace c={c} purpose={allowed} onLeave={() => setActive(null)} /> : (
        <Panel title={ts("s.cases")} aside={<span className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-dim">Case-based access</span>} bodyClassName="p-4">
          <div className="mx-auto max-w-2xl py-6">
            <div className="flex items-center gap-2 text-accent"><Lock className="size-4" aria-hidden /><p className="label-mono text-accent">Restricted</p></div>
            <h2 className="mt-3 text-[22px] font-semibold tracking-[-0.025em]">Open a case to start.</h2>
            <p className="mt-2 max-w-prose text-[13.5px] leading-relaxed text-muted">Link analysis is available only inside a case. You need the case id and a stated purpose. Names and ids stay masked until you reveal them with a reason. Every step is written to the audit log.</p>
            <ul className="mt-6 divide-y divide-line border border-line">
              {CASES.map((k, i) => (
                <motion.li key={k.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2, delay: i * 0.05 }}>
                  <button type="button" onClick={() => setGate(k.id)} className="flex w-full items-center gap-4 px-3 py-3 text-left transition-colors duration-150 hover:bg-surface-2">
                    <span className="font-mono text-[12px] text-fg">{k.id}</span>
                    <span className="flex-1 font-mono text-[11px] uppercase tracking-[0.08em] text-dim">Assigned · {k.district} · opened {k.opened}</span>
                    <span className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-accent">Open</span>
                  </button>
                </motion.li>
              ))}
            </ul>
            <button type="button" onClick={() => setGate("")} className="mt-3 h-8 border border-line-strong px-3 font-mono text-[11px] uppercase tracking-[0.08em] text-muted transition-colors hover:text-fg">Enter a case id</button>
          </div>
        </Panel>
      )}
      <ReasonDialog open={gate !== null} title="Open case" confirm="Open case" label="Purpose" minLen={MIN_PURPOSE}
        lead="Enter the case id and why you need access. A wrong id is also logged."
        extra={{ label: "Case id", placeholder: "CASE-2041", defaultValue: gate ?? "" }}
        onConfirm={(purpose, id) => {
          const err = openCase(id, purpose);
          if (err) return err;
          const k = findCase(id);
          if (!k) return `No access to ${id.trim().toUpperCase()}. This attempt was logged.`;
          setActive(k.id);
          return null;
        }}
        onClose={() => setGate(null)} />
    </>
  );
}

function Workspace({ c, purpose, onLeave }: { c: CaseFile; purpose: string; onLeave: () => void }) {
  const ts = useSt();
  const reduce = useReducedMotion();
  const { s, paused, reduced, reveal, remask, leaveCase } = useSurv();
  // Revealed identities never outlive the workspace (switch case, route change, unmount).
  useEffect(() => () => leaveCase(c.id), [c.id, leaveCase]);
  const [sel, setSel] = useState<string | null>(null);
  const [hi, setHi] = useState<Set<string>>(new Set());
  const [rv, setRv] = useState<Entity | null>(null);
  const graph = useMemo(() => buildGraph(c, s.revealed), [c, s.revealed]);
  const ent = c.entities.find((e) => e.id === sel) ?? null;
  const node = graph.nodes.find((n) => n.id === sel) ?? null;
  const nb = sel ? neighbours(graph, sel) : [];
  const evs = sel ? c.events.filter((e) => e.entities.includes(sel)) : [];
  const open = ent && ent.secret !== undefined && s.revealed[revealKey(c.id, ent.id)];
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border border-line bg-surface px-3 py-2">
        <span className="flex items-center gap-2 font-mono text-[12px] text-fg"><ShieldCheck className="size-3.5 text-ok" aria-hidden />{c.id}</span>
        <span className="text-[13px] text-muted">{c.title}</span>
        <span className="min-w-0 flex-1 truncate font-mono text-[10.5px] uppercase tracking-[0.08em] text-dim">Purpose: <span className="normal-case tracking-normal text-muted">{purpose}</span></span>
        <button type="button" onClick={onLeave} className="h-6 border border-line-strong px-2 font-mono text-[10.5px] uppercase tracking-[0.08em] text-muted transition-colors hover:text-fg">Switch case</button>
      </div>
      <div className="grid gap-3 xl:grid-cols-12">
        <Panel title={`${ts("s.graph")} · ${c.id}`} className="h-[540px] xl:col-span-8" bodyClassName="relative overflow-hidden"
          aside={<span className="tnum font-mono text-[11px] text-dim">{graph.nodes.length} entities · {graph.links.length} links</span>}>
          <LinkGraph key={c.id} graph={graph} selectedId={sel} onSelect={setSel} highlight={hi} reduced={reduced} paused={paused} />
        </Panel>
        <Panel title={ts("s.props")} className="h-[540px] xl:col-span-4" bodyClassName="scroll-thin overflow-y-auto">
          {!ent || !node ? (
            <div className="p-4 text-[12.5px] leading-relaxed text-dim"><p>Select a node to see its properties and linked items.</p><p className="mt-3">Person and phone details are masked. Reveal needs a purpose and is audited.</p></div>
          ) : (
            <motion.div key={ent.id} initial={reduce ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.18 }} className="space-y-4 p-3">
              <div>
                <p className="label-mono">{ent.kind}</p>
                <p className="mt-1 break-words text-[16px] font-medium tracking-[-0.01em]">{node.label}</p>
                {isSensitive(ent) && (
                  open ? (
                    <button type="button" onClick={() => remask(c.id, ent.id)} className="mt-2 flex h-7 items-center gap-1.5 border border-line-strong px-2 font-mono text-[10.5px] uppercase tracking-[0.08em] text-muted transition-colors hover:text-fg"><EyeOff className="size-3" aria-hidden />Re-mask</button>
                  ) : (
                    <button type="button" onClick={() => setRv(ent)} className="mt-2 flex h-7 items-center gap-1.5 border border-accent/60 px-2 font-mono text-[10.5px] uppercase tracking-[0.08em] text-accent transition-colors duration-150 hover:bg-accent hover:text-accent-ink"><Eye className="size-3" aria-hidden />Reveal (audited)</button>
                  )
                )}
              </div>
              <dl className="divide-y divide-line border border-line text-[12px]">
                {Object.entries(open ? ent.props : maskProps(ent)).map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-3 px-2.5 py-1.5"><dt className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-dim">{k}</dt><dd className="text-right font-mono text-muted">{v}</dd></div>
                ))}
                <div className="flex justify-between gap-3 px-2.5 py-1.5"><dt className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-dim">Links</dt><dd className="font-mono text-muted">{node.degree}</dd></div>
              </dl>
              <section>
                <h3 className="label-mono mb-1.5">{ts("s.linked")}</h3>
                <ul className="divide-y divide-line border border-line">
                  {nb.map(({ rel, node: n }) => (
                    <li key={n.id + rel}><button type="button" onClick={() => setSel(n.id)} className="flex w-full items-center gap-2 px-2.5 py-1.5 text-left text-[12px] transition-colors hover:bg-surface-2">
                      <span className="w-[4.5rem] shrink-0 font-mono text-[10px] uppercase tracking-[0.06em] text-dim">{rel.replace("_", " ")}</span><span className="min-w-0 flex-1 truncate text-muted">{n.label}</span><span className="font-mono text-[9.5px] uppercase text-dim">{n.kind}</span>
                    </button></li>
                  ))}
                </ul>
              </section>
              {evs.length > 0 && (
                <section><h3 className="label-mono mb-1.5">{ts("s.timeline")}</h3>
                  {evs.map((e) => <p key={e.t} className="border-t border-line py-1.5 text-[12px] text-muted"><span className="tnum mr-2 font-mono text-[11px] text-dim">{day(e.t)}</span>{e.text}</p>)}
                </section>
              )}
            </motion.div>
          )}
        </Panel>
      </div>
      <TimelineStrip c={c} sel={sel} onHover={setHi} onPick={(ids) => setSel(ids[0] ?? null)} />
      <ReasonDialog open={!!rv} title={rv ? `Reveal ${maskLabel(rv, c.id)}` : "Reveal"} confirm="Reveal" label="Purpose" minLen={MIN_PURPOSE}
        lead="This shows the real name or number. State the legal basis or ticket. It is written to the audit log under the masked alias."
        onConfirm={(purpose) => (rv ? reveal(c.id, rv.id, purpose) : "Nothing selected.")} onClose={() => setRv(null)} />
    </div>
  );
}

const day = (t: number) => { const d = new Date(t + 8 * 3600_000); return `${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")} ${hhmm(t)}`; };

function TimelineStrip({ c, sel, onHover, onPick }: { c: CaseFile; sel: string | null; onHover: (s: Set<string>) => void; onPick: (ids: string[]) => void }) {
  const ts = useSt();
  const ev = [...c.events].sort((a, b) => a.t - b.t);
  const t0 = ev[0].t, t1 = ev[ev.length - 1].t;
  return (
    <Panel title={`${ts("s.timeline")} · ${c.id}`} aside={<span className="font-mono text-[10.5px] text-dim">{day(t0)} → {day(t1)}</span>}>
      <div className="relative mx-[88px] h-[96px]">
        <div className="absolute inset-x-0 top-1/2 h-px bg-line-strong" />
        {ev.map((e, i) => {
          const left = ev.length > 1 ? (i / (ev.length - 1)) * 100 : 50, up = i % 2 === 0, on = sel !== null && e.entities.includes(sel);
          return (
            <button key={e.t + e.text} type="button" onClick={() => onPick(e.entities)} onMouseEnter={() => onHover(new Set(e.entities))} onMouseLeave={() => onHover(new Set())} onFocus={() => onHover(new Set(e.entities))} onBlur={() => onHover(new Set())}
              className="group absolute top-1/2 -translate-x-1/2" style={{ left: `${left}%` }} aria-label={`${day(e.t)} ${e.text}`}>
              <i className={cn("block size-2.5 -translate-y-1/2 border bg-surface transition-colors duration-150", on ? "border-accent bg-accent" : "border-fg/60 group-hover:border-accent")} />
              <span className={cn("absolute left-1/2 block w-[148px] -translate-x-1/2 text-center text-[10.5px] leading-tight transition-colors", up ? "bottom-4" : "top-3", on ? "text-fg" : "text-dim group-hover:text-fg")}>
                <span className="tnum block font-mono text-[9.5px] text-accent/90">{day(e.t)}</span>{e.text}
              </span>
            </button>
          );
        })}
      </div>
    </Panel>
  );
}
