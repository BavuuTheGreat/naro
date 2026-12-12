"use client";

import { useState } from "react";
import { Panel } from "@/components/app/Panel";
import type { Equipment } from "@/data/ovoo/adapters";
import type { Res } from "@/data/ovoo/api";
import { useI18n, type Key } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { Body, chip } from "./Body";

const STATUSES = ["active", "idle", "maintenance"] as const;
const DOT: Record<string, string> = { active: "bg-ok", idle: "bg-warn", maintenance: "bg-crit" };

export function EquipmentTable({ res, className }: { res: Res<Equipment[]> | undefined; className?: string }) {
  const { t } = useI18n();
  const [filter, setFilter] = useState<string>("all");
  return (
    <Panel id="equipment" title={t("ovd.equipment")} className={className} bodyClassName="flex flex-col"
      aside={<span className="tnum font-mono text-[11px] text-dim">{res && "data" in res ? res.data.length : ""}</span>}>
      <Body res={res}>{(rows) => {
        const shown = rows.filter((e) => filter === "all" || e.status === filter);
        const n = (s: string) => rows.filter((e) => e.status === s).length;
        return (
          <>
            <div role="group" aria-label={t("ovd.eq.status")} className="flex flex-wrap gap-1 border-b border-line p-2">
              {["all", ...STATUSES].map((s) => (
                <button key={s} type="button" aria-pressed={filter === s} onClick={() => setFilter(s)} className={chip(filter === s)}>
                  {s === "all" ? "All" : t(`ovd.status.${s}` as Key)} <span className="tnum">{s === "all" ? rows.length : n(s)}</span>
                </button>
              ))}
            </div>
            <div className="scroll-thin min-h-0 flex-1 overflow-auto">
              <table className="w-full min-w-[420px] text-left text-[12.5px]">
                <thead className="sticky top-0 bg-surface"><tr className="label-mono border-b border-line">
                  {(["ovd.eq.id", "ovd.eq.kind", "ovd.eq.model", "ovd.eq.zone", "ovd.eq.status"] as Key[]).map((k) => <th key={k} scope="col" className="px-3 py-1.5 font-normal">{t(k)}</th>)}
                </tr></thead>
                <tbody className="divide-y divide-line">
                  {shown.map((e) => (
                    <tr key={e.equipmentId} className="hover:bg-surface-2">
                      <td className="tnum px-3 py-1.5 font-mono text-fg">{e.equipmentId}</td>
                      <td className="px-3 py-1.5 text-muted">{e.kind.replaceAll("_", " ")}</td>
                      <td className="px-3 py-1.5 text-muted">{e.model}</td>
                      <td className="tnum px-3 py-1.5 font-mono text-muted">{e.zoneId ?? "—"}</td>
                      <td className="px-3 py-1.5"><span className="flex items-center gap-2"><i className={cn("size-1.5", DOT[e.status] ?? "bg-muted")} aria-hidden />{STATUSES.includes(e.status as never) ? t(`ovd.status.${e.status}` as Key) : e.status}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {shown.length === 0 && <p className="p-3 text-[13px] text-dim">{t("ovd.empty")}</p>}
            </div>
          </>
        );
      }}</Body>
    </Panel>
  );
}
