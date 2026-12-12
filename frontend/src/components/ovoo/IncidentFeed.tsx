"use client";

import { Panel } from "@/components/app/Panel";
import type { IncidentRow } from "@/data/ovoo/adapters";
import type { Res } from "@/data/ovoo/api";
import { useI18n, type Key } from "@/lib/i18n";
import { Body } from "./Body";

const when = (iso: string) => iso.slice(0, 16).replace("T", " ");

/** Incident and near-miss register. Rows are anchors (#rec-<id>) so risk citations can link to them. */
export function IncidentFeed({ res, className }: { res: Res<IncidentRow[]> | undefined; className?: string }) {
  const { t } = useI18n();
  return (
    <Panel id="incidents" title={t("ovd.incidents")} className={className} bodyClassName="flex flex-col"
      aside={<span className="tnum font-mono text-[11px] text-dim">{res && "data" in res ? res.data.length : ""}</span>}>
      <Body res={res}>{(rows) => {
        const people = rows.some((r) => r.people.length > 0);
        const heads: Key[] = ["ovd.inc.when", "ovd.inc.type", "ovd.inc.kind", "ovd.inc.zone", "ovd.inc.contractor", ...(people ? (["ovd.inc.people"] as Key[]) : [])];
        return (
          <div className="scroll-thin min-h-0 flex-1 overflow-auto">
            <table className="w-full min-w-[560px] text-left text-[12.5px]">
              <thead className="sticky top-0 bg-surface"><tr className="label-mono border-b border-line">
                {heads.map((k) => <th key={k} scope="col" className="px-3 py-1.5 font-normal">{t(k)}</th>)}
              </tr></thead>
              <tbody className="divide-y divide-line">
                {rows.map((r) => (
                  <tr key={r.id} id={`rec-${r.id}`} className="scroll-mt-24 target:bg-surface-2 target:outline target:outline-1 target:outline-accent hover:bg-surface-2">
                    <td className="tnum whitespace-nowrap px-3 py-1.5 font-mono text-dim">{when(r.at)}</td>
                    <td className="whitespace-nowrap px-3 py-1.5 text-muted">{t(`ovd.inc.${r.type}` as Key)}{r.severity && <span className="label-mono ml-2">{r.severity}</span>}</td>
                    <td className="px-3 py-1.5 text-fg">{r.kind.replaceAll("_", " ")}
                      {r.narrative && <span className="block max-w-[28ch] truncate text-[11.5px] text-dim" title={r.narrative}>{r.narrative}</span>}</td>
                    <td className="tnum px-3 py-1.5 font-mono text-muted">{r.zoneId ?? "—"}</td>
                    <td className="px-3 py-1.5 text-muted">{r.confidential ? <span className="label-mono text-accent">{t("ovd.inc.confidential")}</span> : r.contractor ?? "—"}</td>
                    {people && <td className="tnum px-3 py-1.5 font-mono text-[11.5px] text-muted">{r.people.join(", ") || "—"}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
            {rows.length === 0 && <p className="p-3 text-[13px] text-dim">{t("ovd.empty")}</p>}
          </div>
        );
      }}</Body>
    </Panel>
  );
}
