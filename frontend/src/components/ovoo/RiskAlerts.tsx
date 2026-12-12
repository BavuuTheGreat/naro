"use client";

import { Loader2 } from "lucide-react";
import { Panel } from "@/components/app/Panel";
import type { Risk, Severity } from "@/data/ovoo/adapters";
import type { Res } from "@/data/ovoo/api";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { Body } from "./Body";

const SEV: Record<Severity, { label: string; dot: string; text: string }> = {
  critical: { label: "CRIT", dot: "bg-crit", text: "text-crit" },
  warning: { label: "WARN", dot: "bg-warn", text: "text-warn" },
  info: { label: "INFO", dot: "bg-muted", text: "text-muted" },
};

export function RiskAlerts({ res, activeId, busyId, onExplain, className }: {
  res: Res<Risk[]> | undefined; activeId: string | null; busyId: string | null; onExplain: (r: Risk) => void; className?: string;
}) {
  const { t } = useI18n();
  return (
    <Panel id="alerts" title={t("ovd.risks")} className={className} bodyClassName="flex flex-col"
      aside={<span className="tnum font-mono text-[11px] text-dim">{res && "data" in res ? res.data.length : ""}</span>}>
      <p className="border-b border-line px-3 py-1.5 text-[12px] text-dim">{t("ovd.risk.for")}</p>
      <Body res={res}>{(risks) => (
        <ul className="scroll-thin max-h-[360px] min-h-0 flex-1 divide-y divide-line overflow-y-auto">
          {risks.map((r) => (
            <li key={r.riskId} className={cn("px-3 py-2.5", activeId === r.riskId && "bg-surface-2")}>
              <div className="flex items-baseline justify-between gap-2">
                <span className="flex min-w-0 items-center gap-2 text-[13px] text-fg">
                  <i className={cn("size-1.5 shrink-0", SEV[r.severity].dot)} aria-hidden />
                  <span className="sr-only">{r.severity}: </span>
                  <span className="truncate">{r.rule.replaceAll("_", " ").toLowerCase()}</span>
                </span>
                <span className={cn("tnum shrink-0 font-mono text-[12px]", SEV[r.severity].text)} title={t("ovd.risk.score")}>{r.score.toFixed(2)}</span>
              </div>
              <p className="tnum mt-0.5 font-mono text-[11px] text-dim">{r.scopeType} {r.scopeId} · {r.sources.length} {t("ovd.risk.sources")}</p>
              {r.factors.length > 0 && <p className="mt-1 text-[12px] leading-snug text-muted">{r.factors.join("; ")}</p>}
              <button type="button" disabled={busyId !== null} onClick={() => onExplain(r)} aria-label={`${t("ovd.explain")}: ${r.rule.replaceAll("_", " ").toLowerCase()} ${r.scopeId}`}
                className="mt-2 flex h-7 items-center gap-1.5 border border-line-strong px-2.5 text-[12px] text-fg transition-colors duration-150 enabled:hover:border-accent enabled:hover:text-accent disabled:text-dim">
                {busyId === r.riskId && <Loader2 className="size-3.5 animate-spin" aria-hidden />}
                {busyId === r.riskId ? t("ovd.explaining") : t("ovd.explain")}
              </button>
            </li>
          ))}
          {risks.length === 0 && <li className="p-3 text-[13px] text-dim">{t("ovd.empty")}</li>}
        </ul>
      )}</Body>
    </Panel>
  );
}
