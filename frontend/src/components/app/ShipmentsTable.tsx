"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react";
import { detectMismatches } from "@/data/detect";
import { MINES } from "@/data/geo";
import { sortBy, type SortDir } from "@/data/sort";
import type { Shipment, ShipmentStatus } from "@/data/types";
import { fmtT } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { Panel } from "./Panel";

interface Col { key: string; label: string; num?: boolean; get: (r: Row) => string | number | null }
interface Row { s: Shipment; flags: ReturnType<typeof detectMismatches>; drift: number | null }

const shortCo = (id: string) => (MINES.find((m) => m.id === id)?.company ?? "").replace(/ LLC$/, "");

const STATUS: Record<ShipmentStatus, { label: string; cls: string }> = {
  loading: { label: "Loading", cls: "bg-dim" },
  in_transit: { label: "In transit", cls: "bg-fg" },
  queued: { label: "At border", cls: "bg-accent" },
  crossed: { label: "Crossed", cls: "bg-ok" },
};

const COLS: Col[] = [
  { key: "id", label: "Shipment", get: (r) => r.s.id },
  { key: "mine", label: "Mine", get: (r) => shortCo(r.s.mineId) },
  { key: "truck", label: "Truck", get: (r) => r.s.truckPlate },
  { key: "ticket", label: "Ticket t", num: true, get: (r) => r.s.ticketTonnes },
  { key: "customs", label: "Customs t", num: true, get: (r) => (r.s.status === "queued" || r.s.status === "crossed" ? r.s.declaredTonnes : null) },
  { key: "drift", label: "Drift", num: true, get: (r) => r.drift },
  { key: "status", label: "Status", get: (r) => r.s.progress },
  { key: "flags", label: "Flags", num: true, get: (r) => r.flags.length },
];

export function ShipmentsTable({ shipments, selectedId, onSelect, className }: { shipments: Shipment[]; selectedId: string | null; onSelect: (id: string) => void; className?: string }) {
  const { t } = useI18n();
  const [sort, setSort] = useState<{ key: string; dir: SortDir }>({ key: "flags", dir: "desc" });
  const rows = useMemo<Row[]>(
    () => shipments.map((s) => ({ s, flags: detectMismatches(s), drift: s.status === "queued" || s.status === "crossed" ? ((s.declaredTonnes ?? s.ticketTonnes) - s.ticketTonnes) / s.ticketTonnes : null })),
    [shipments],
  );
  const col = COLS.find((c) => c.key === sort.key)!;
  const sorted = useMemo(() => sortBy(rows, col.get, sort.dir), [rows, col, sort.dir]);
  const selRef = useRef<HTMLTableRowElement | null>(null);
  useEffect(() => { selRef.current?.scrollIntoView({ block: "nearest" }); }, [selectedId]);

  const toggle = (key: string) => setSort((p) => (p.key === key ? { key, dir: p.dir === "asc" ? "desc" : "asc" } : { key, dir: key === "id" || key === "mine" || key === "truck" ? "asc" : "desc" }));

  return (
    <Panel id="shipments" title={t("app.shipments")} className={className} bodyClassName="flex flex-col"
      aside={<span className="tnum font-mono text-[11px] text-dim">{rows.length} rows</span>}>
      <div className="scroll-thin min-h-0 flex-1 overflow-auto">
        <table className="w-full min-w-[680px] border-collapse text-left text-[12.5px]">
          <thead className="sticky top-0 z-10 bg-surface">
            <tr className="border-b border-line">
              {COLS.map((c) => {
                const active = sort.key === c.key;
                const Icon = !active ? ChevronsUpDown : sort.dir === "asc" ? ArrowUp : ArrowDown;
                return (
                  <th key={c.key} scope="col" aria-sort={active ? (sort.dir === "asc" ? "ascending" : "descending") : "none"} className={cn("p-0 font-normal", c.num && "text-right")}>
                    <button type="button" onClick={() => toggle(c.key)}
                      className={cn("label-mono flex h-8 w-full items-center gap-1 px-2.5 transition-colors duration-150 hover:text-fg focus-visible:outline-offset-[-2px]", c.num && "justify-end", active && "text-fg")}>
                      {c.label}<Icon className={cn("size-3", !active && "opacity-50")} aria-hidden />
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {sorted.map(({ s, flags, drift }) => {
              const sel = s.id === selectedId;
              const crit = flags.some((f) => f.severity === "critical");
              return (
                <tr key={s.id} ref={sel ? selRef : undefined} tabIndex={0} aria-selected={sel}
                  onClick={() => onSelect(s.id)}
                  onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelect(s.id); } }}
                  className={cn("cursor-pointer border-b border-line transition-colors duration-150 hover:bg-surface-2 focus-visible:outline-offset-[-2px]", sel && "bg-surface-2 shadow-[inset_2px_0_0_var(--accent)]")}>
                  <td className="tnum whitespace-nowrap px-2.5 py-2 font-mono text-fg">{s.id}</td>
                  <td className="whitespace-nowrap px-2.5 py-2 text-muted">{shortCo(s.mineId)}</td>
                  <td className="tnum whitespace-nowrap px-2.5 py-2 font-mono text-muted">{s.truckPlate}</td>
                  <td className="tnum px-2.5 py-2 text-right font-mono">{fmtT(s.ticketTonnes)}</td>
                  <td className="tnum px-2.5 py-2 text-right font-mono">{s.status === "queued" || s.status === "crossed" ? fmtT(s.declaredTonnes ?? 0) : <span className="text-dim">n/a</span>}</td>
                  <td className={cn("tnum px-2.5 py-2 text-right font-mono", drift !== null && Math.abs(drift) > 0.02 ? "text-crit" : "text-muted")}>
                    {drift === null ? <span className="text-dim">n/a</span> : `${drift > 0 ? "+" : ""}${(drift * 100).toFixed(1)}%`}
                  </td>
                  <td className="whitespace-nowrap px-2.5 py-2">
                    <span className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.06em] text-muted"><i className={cn("size-1.5", STATUS[s.status].cls)} aria-hidden />{STATUS[s.status].label}
                      {s.status === "in_transit" && <span className="tnum text-dim">{Math.round(s.progress * 100)}%</span>}</span>
                  </td>
                  <td className="px-2.5 py-2 text-right">
                    {flags.length ? (
                      <span title={flags.map((f) => f.type.replace("_", " ")).join(", ")} className={cn("tnum inline-block min-w-6 border px-1.5 font-mono text-[11px]", crit ? "border-crit/60 text-crit" : "border-warn/60 text-warn")}>{flags.length}</span>
                    ) : <span className="font-mono text-dim" aria-label="no flags">0</span>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}
