"use client";

import { Car, Flame, HeartPulse, Hammer, ShieldAlert, Users, type LucideIcon } from "lucide-react";
import { INCIDENT_TEXT } from "@/data/surveillance/seed";
import type { Incident, IncidentStatus, IncidentType } from "@/data/surveillance/types";
import { cn } from "@/lib/utils";

export const TYPE_ICON: Record<IncidentType, LucideIcon> = { collision: Car, theft: ShieldAlert, disturbance: Users, fire: Flame, medical: HeartPulse, vandalism: Hammer };
export const SEV_LABEL = { 1: "LOW", 2: "MED", 3: "HIGH", 4: "CRIT" } as const;
export const SEV_TEXT = { 1: "text-dim", 2: "text-fg", 3: "text-accent", 4: "text-crit" } as const;
export const SEV_BG = { 1: "bg-dim", 2: "bg-fg", 3: "bg-accent", 4: "bg-crit" } as const;
const STATUS_STYLE: Record<IncidentStatus, string> = { new: "border-crit/50 text-crit", dispatched: "border-accent/50 text-accent", onscene: "border-ok/50 text-ok", resolved: "border-line text-dim" };

export const ageMin = (clock: number, t: number) => Math.max(0, Math.round((clock - t) / 60000));
export const hhmm = (t: number) => { const d = new Date(t + 8 * 3600_000); return `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`; };

export function StatusChip({ status }: { status: IncidentStatus }) {
  return <span className={cn("inline-block border px-1.5 py-px font-mono text-[9.5px] uppercase tracking-[0.08em]", STATUS_STYLE[status])}>{status === "onscene" ? "on scene" : status}</span>;
}

export function IncidentRow({ i, clock, selected, onClick }: { i: Incident; clock: number; selected: boolean; onClick: () => void }) {
  const Icon = TYPE_ICON[i.type];
  return (
    <button type="button" onClick={onClick} aria-pressed={selected}
      className={cn("group relative flex w-full items-center gap-3 border-b border-line px-3 py-2 text-left transition-colors duration-150 hover:bg-surface-2", selected && "bg-surface-2", i.status === "resolved" && "opacity-55")}>
      <span className={cn("absolute inset-y-0 left-0 w-0.5 transition-opacity", SEV_BG[i.severity], selected ? "opacity-100" : "opacity-60")} />
      <Icon className={cn("size-4 shrink-0", SEV_TEXT[i.severity])} aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2"><span className="truncate text-[13px] text-fg">{INCIDENT_TEXT[i.type]}</span><StatusChip status={i.status} /></span>
        <span className="mt-0.5 block truncate font-mono text-[10.5px] text-dim">{i.id} · {i.place}</span>
      </span>
      <span className="text-right font-mono text-[10.5px]">
        <span className={cn("block", SEV_TEXT[i.severity])}>{SEV_LABEL[i.severity]}</span>
        <span className="tnum block text-dim">{ageMin(clock, i.createdAt)}m</span>
      </span>
    </button>
  );
}
