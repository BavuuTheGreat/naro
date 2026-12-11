"use client";

import { useState } from "react";
import { Panel } from "@/components/app/Panel";
import { useSt } from "@/data/surveillance/i18n";
import type { AuditAction } from "@/data/surveillance/types";
import { cn } from "@/lib/utils";
import { useSurv } from "./SurvProvider";
import { hhmm } from "./ui";

const LABEL: Record<AuditAction, string> = { "case.open": "Case opened", "case.denied": "Case denied", "identity.reveal": "Identity revealed", "identity.remask": "Identity re-masked", "incident.dispatch": "Dispatch", "rescue.assign": "Rescue assigned" };
const TONE: Record<AuditAction, string> = { "case.open": "text-fg", "case.denied": "text-crit", "identity.reveal": "text-accent", "identity.remask": "text-muted", "incident.dispatch": "text-fg", "rescue.assign": "text-fg" };
const dateOf = (t: number) => { const d = new Date(t + 8 * 3600_000); return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`; };

export function AuditView() {
  const ts = useSt();
  const { s } = useSurv();
  const [f, setF] = useState<AuditAction | "all">("all");
  const [q, setQ] = useState("");
  const fresh = (t: number) => t === s.clock; // written this tick: the row flashes once on mount
  const rows = s.audit.filter((a) => (f === "all" || a.action === f) && `${a.target} ${a.purpose} ${a.user}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <Panel title={ts("s.audit")} aside={<span className="tnum font-mono text-[11px] text-dim">{rows.length} / {s.audit.length}</span>} bodyClassName="flex flex-col">
      <div className="flex flex-wrap items-center gap-2 border-b border-line p-2">
        <p className="mr-2 hidden text-[12px] text-dim md:block">{ts("s.audit.sub")}. Entries cannot be edited.</p>
        <div role="group" aria-label="Filter by action" className="flex flex-wrap gap-1">
          {(["all", ...Object.keys(LABEL)] as (AuditAction | "all")[]).map((x) => (
            <button key={x} type="button" aria-pressed={f === x} onClick={() => setF(x)} className={cn("h-6 border px-2 font-mono text-[10.5px] uppercase tracking-[0.08em] transition-colors duration-150", f === x ? "border-fg/60 bg-surface-2 text-fg" : "border-line text-dim hover:border-line-strong hover:text-fg")}>{x === "all" ? "all" : LABEL[x]}</button>
          ))}
        </div>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search target, purpose, user" aria-label="Search audit log" className="ml-auto h-6 w-60 border border-line-strong bg-bg px-2 font-mono text-[11px] text-fg outline-none placeholder:text-dim focus:border-accent" />
      </div>
      <div className="scroll-thin overflow-x-auto">
        <table className="w-full min-w-[760px] text-left text-[12.5px]">
          <thead><tr className="border-b border-line">{["Time", "Entry", "User", "Action", "Target", "Purpose / reason"].map((h) => <th key={h} className="label-mono h-8 px-3 font-normal">{h}</th>)}</tr></thead>
          <tbody>
            {rows.map((a) => (
              <tr key={a.id} className={cn("border-b border-line align-top transition-colors hover:bg-surface-2", fresh(a.t) && "row-flash")}>
                <td className="tnum whitespace-nowrap px-3 py-2 font-mono text-[11.5px] text-muted">{dateOf(a.t)} {hhmm(a.t)}</td>
                <td className="px-3 py-2 font-mono text-[11.5px] text-dim">{a.id}</td>
                <td className="px-3 py-2 text-muted">{a.user}</td>
                <td className={cn("whitespace-nowrap px-3 py-2 font-mono text-[11px] uppercase tracking-[0.06em]", TONE[a.action])}>{LABEL[a.action]}</td>
                <td className="px-3 py-2 font-mono text-[11.5px] text-fg">{a.target}</td>
                <td className="px-3 py-2 text-muted">{a.purpose}</td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={6} className="p-8 text-center text-dim">No entries match.</td></tr>}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}
